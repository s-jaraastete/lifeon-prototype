-- Documentación técnica: flujo de firmas Elaborado → Revisado → Aprobado con firma electrónica simple.
--
-- Estados: Borrador | Observado → (firma Elaborador) En Revisión → (firma Revisor) Revisado
--          → (firma Aprobador) Vigente. Revisor o Aprobador pueden "Observar": vuelve a Observado y
--          las firmas quedan anuladas (se conservan como historial).
-- Quién firma: Administrador puede todo; el resto según organization_members.permissions
--   -> 'documentacionTecnica' -> elaborar | revisar | aprobar.
-- Cómo firma: con su PIN de firma (guardado como hash bcrypt) o con la contraseña de su cuenta.
-- Requiere 20261014_technical_documents_v2.sql (columna revision). Aditiva.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

ALTER TABLE technical_documents
  ADD COLUMN IF NOT EXISTS observation TEXT,
  ADD COLUMN IF NOT EXISTS observed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS observed_by UUID;

-- ---------------------------------------------------------------------------
-- Credenciales de firma (PIN e intentos fallidos). Sin políticas: solo vía funciones.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS signature_credentials (
  auth_user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  pin_hash TEXT,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE signature_credentials ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON signature_credentials FROM anon, authenticated;

-- ---------------------------------------------------------------------------
-- Firmas. Lectura para miembros de la organización; escritura solo vía funciones.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS technical_document_signatures (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  document_id TEXT NOT NULL REFERENCES technical_documents(id) ON DELETE CASCADE,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('elaborado', 'revisado', 'aprobado')),
  auth_user_id UUID NOT NULL,
  member_id TEXT,
  signer_name TEXT NOT NULL,
  signer_position TEXT NOT NULL DEFAULT '',
  method TEXT NOT NULL CHECK (method IN ('pin', 'password')),
  content_hash TEXT NOT NULL,
  code TEXT NOT NULL,
  signed_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
  voided_at TIMESTAMPTZ,
  void_reason TEXT
);
CREATE INDEX IF NOT EXISTS idx_td_signatures_document ON technical_document_signatures(document_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_td_signatures_active_role
  ON technical_document_signatures(document_id, role) WHERE voided_at IS NULL;

ALTER TABLE technical_document_signatures ENABLE ROW LEVEL SECURITY;
REVOKE INSERT, UPDATE, DELETE ON technical_document_signatures FROM anon, authenticated;
DROP POLICY IF EXISTS td_signatures_select ON technical_document_signatures;
CREATE POLICY td_signatures_select ON technical_document_signatures
  FOR SELECT USING (public.is_org_member(organization_id));

-- ---------------------------------------------------------------------------
-- Protección del contenido y de los estados firmados.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.protect_technical_document_signing()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER -- anula firmas al restaurar; los usuarios no escriben directo en esa tabla
SET search_path = public
AS $$
DECLARE
  v_signing BOOLEAN := coalesce(current_setting('lifeon.td_signing', true), '') = 'on';
BEGIN
  IF v_signing THEN
    RETURN NEW;
  END IF;
  -- Lo firmado o en revisión no se edita: se observa o se reabre.
  IF OLD.status IN ('En Revisión', 'Revisado', 'Vigente') AND NEW.content IS DISTINCT FROM OLD.content THEN
    RAISE EXCEPTION 'El documento está % y no se puede editar.', OLD.status USING ERRCODE = 'check_violation';
  END IF;
  -- A estos estados solo se llega firmando.
  IF NEW.status IS DISTINCT FROM OLD.status AND NEW.status IN ('En Revisión', 'Revisado', 'Vigente') THEN
    RAISE EXCEPTION 'El estado % solo se asigna firmando el documento.', NEW.status USING ERRCODE = 'check_violation';
  END IF;
  -- Salir del flujo firmado solo para archivar.
  IF NEW.status IS DISTINCT FROM OLD.status AND OLD.status IN ('En Revisión', 'Revisado') AND NEW.status <> 'Archivado' THEN
    RAISE EXCEPTION 'Para devolver el documento usa "Observar".' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.status IS DISTINCT FROM OLD.status AND OLD.status = 'Vigente' AND NEW.status <> 'Archivado' THEN
    RAISE EXCEPTION 'Para editar un documento vigente usa "Crear nueva edición".' USING ERRCODE = 'check_violation';
  END IF;
  -- Restaurar un archivado lo deja en borrador y sin firmas vigentes.
  IF NEW.status IS DISTINCT FROM OLD.status AND OLD.status = 'Archivado' AND NEW.status = 'Borrador' THEN
    UPDATE technical_document_signatures
      SET voided_at = clock_timestamp(), void_reason = 'Restaurado a borrador'
      WHERE document_id = OLD.id AND voided_at IS NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_technical_document_signing ON technical_documents;
CREATE TRIGGER trg_protect_technical_document_signing
  BEFORE UPDATE ON technical_documents
  FOR EACH ROW EXECUTE FUNCTION public.protect_technical_document_signing();

-- ---------------------------------------------------------------------------
-- Permisos de firma del usuario actual.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.technical_doc_signing_roles(p_org_id TEXT)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(
    (SELECT jsonb_build_object(
        'elaborar', m.role = 'Administrador' OR coalesce((m.permissions -> 'documentacionTecnica' ->> 'elaborar')::boolean, false),
        'revisar',  m.role = 'Administrador' OR coalesce((m.permissions -> 'documentacionTecnica' ->> 'revisar')::boolean, false),
        'aprobar',  m.role = 'Administrador' OR coalesce((m.permissions -> 'documentacionTecnica' ->> 'aprobar')::boolean, false)
      )
     FROM organization_members m
     WHERE m.organization_id = p_org_id AND m.auth_user_id = auth.uid() AND m.status = 'Activo'
     LIMIT 1),
    '{"elaborar": false, "revisar": false, "aprobar": false}'::jsonb
  );
$$;

CREATE OR REPLACE FUNCTION public.has_signature_pin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM signature_credentials WHERE auth_user_id = auth.uid() AND pin_hash IS NOT NULL);
$$;

-- ---------------------------------------------------------------------------
-- Verificación de PIN o contraseña con bloqueo tras 5 intentos fallidos (15 minutos).
-- No lanza excepciones para que el intento fallido quede registrado.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.verify_signature_secret(p_method TEXT, p_secret TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_cred signature_credentials%ROWTYPE;
  v_hash TEXT;
  v_ok BOOLEAN := false;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'sin_sesion');
  END IF;
  INSERT INTO signature_credentials (auth_user_id) VALUES (v_uid) ON CONFLICT (auth_user_id) DO NOTHING;
  SELECT * INTO v_cred FROM signature_credentials WHERE auth_user_id = v_uid FOR UPDATE;
  IF v_cred.locked_until IS NOT NULL AND v_cred.locked_until > now() THEN
    RETURN jsonb_build_object('ok', false, 'error', 'bloqueado', 'locked_until', v_cred.locked_until);
  END IF;

  IF p_method = 'pin' THEN
    IF v_cred.pin_hash IS NULL THEN
      RETURN jsonb_build_object('ok', false, 'error', 'sin_pin');
    END IF;
    v_ok := extensions.crypt(coalesce(p_secret, ''), v_cred.pin_hash) = v_cred.pin_hash;
  ELSIF p_method = 'password' THEN
    SELECT encrypted_password INTO v_hash FROM auth.users WHERE id = v_uid;
    v_ok := v_hash IS NOT NULL AND v_hash <> '' AND extensions.crypt(coalesce(p_secret, ''), v_hash) = v_hash;
  ELSE
    RETURN jsonb_build_object('ok', false, 'error', 'metodo_invalido');
  END IF;

  IF v_ok THEN
    UPDATE signature_credentials SET failed_attempts = 0, locked_until = NULL WHERE auth_user_id = v_uid;
    RETURN jsonb_build_object('ok', true);
  END IF;

  UPDATE signature_credentials
    SET failed_attempts = failed_attempts + 1,
        locked_until = CASE WHEN failed_attempts + 1 >= 5 THEN now() + interval '15 minutes' ELSE NULL END
    WHERE auth_user_id = v_uid
    RETURNING * INTO v_cred;
  IF v_cred.locked_until IS NOT NULL THEN
    UPDATE signature_credentials SET failed_attempts = 0 WHERE auth_user_id = v_uid;
    RETURN jsonb_build_object('ok', false, 'error', 'bloqueado', 'locked_until', v_cred.locked_until);
  END IF;
  RETURN jsonb_build_object('ok', false, 'error', 'credencial_invalida', 'remaining', 5 - v_cred.failed_attempts);
END;
$$;
REVOKE ALL ON FUNCTION public.verify_signature_secret(TEXT, TEXT) FROM PUBLIC, anon, authenticated;

-- Crear o cambiar el PIN exige la contraseña de la cuenta.
CREATE OR REPLACE FUNCTION public.set_signature_pin(p_pin TEXT, p_password TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_check JSONB;
BEGIN
  IF p_pin IS NULL OR p_pin !~ '^[0-9]{4,6}$' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'pin_formato');
  END IF;
  v_check := public.verify_signature_secret('password', p_password);
  IF NOT (v_check ->> 'ok')::boolean THEN
    RETURN v_check;
  END IF;
  UPDATE signature_credentials
    SET pin_hash = extensions.crypt(p_pin, extensions.gen_salt('bf', 10)), updated_at = now()
    WHERE auth_user_id = auth.uid();
  RETURN jsonb_build_object('ok', true);
END;
$$;

-- ---------------------------------------------------------------------------
-- Firmar: valida estado, permiso y credencial; registra la firma y avanza el estado.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sign_technical_document(p_document_id TEXT, p_method TEXT, p_secret TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_doc technical_documents%ROWTYPE;
  v_member organization_members%ROWTYPE;
  v_roles JSONB;
  v_role TEXT;
  v_permission TEXT;
  v_next_status TEXT;
  v_hash TEXT;
  v_elaborated_hash TEXT;
  v_check JSONB;
  v_position TEXT;
  v_code TEXT;
  v_signature technical_document_signatures%ROWTYPE;
BEGIN
  SELECT * INTO v_doc FROM technical_documents WHERE id = p_document_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'no_encontrado');
  END IF;
  SELECT * INTO v_member FROM organization_members
    WHERE organization_id = v_doc.organization_id AND auth_user_id = auth.uid() AND status = 'Activo' LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'sin_permiso');
  END IF;

  CASE v_doc.status
    WHEN 'Borrador' THEN v_role := 'elaborado'; v_permission := 'elaborar'; v_next_status := 'En Revisión';
    WHEN 'Observado' THEN v_role := 'elaborado'; v_permission := 'elaborar'; v_next_status := 'En Revisión';
    WHEN 'En Revisión' THEN v_role := 'revisado'; v_permission := 'revisar'; v_next_status := 'Revisado';
    WHEN 'Revisado' THEN v_role := 'aprobado'; v_permission := 'aprobar'; v_next_status := 'Vigente';
    ELSE RETURN jsonb_build_object('ok', false, 'error', 'estado_invalido');
  END CASE;

  v_roles := public.technical_doc_signing_roles(v_doc.organization_id);
  IF NOT coalesce((v_roles ->> v_permission)::boolean, false) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'sin_permiso');
  END IF;

  v_hash := encode(extensions.digest(convert_to(v_doc.content::text, 'UTF8'), 'sha256'), 'hex');
  IF v_role <> 'elaborado' THEN
    SELECT content_hash INTO v_elaborated_hash FROM technical_document_signatures
      WHERE document_id = v_doc.id AND role = 'elaborado' AND voided_at IS NULL;
    IF v_elaborated_hash IS NULL THEN
      -- Documento puesto en revisión antes de existir el flujo de firmas.
      RETURN jsonb_build_object('ok', false, 'error', 'sin_firma_elaborador');
    END IF;
    IF v_elaborated_hash <> v_hash THEN
      RETURN jsonb_build_object('ok', false, 'error', 'contenido_modificado');
    END IF;
  END IF;

  v_check := public.verify_signature_secret(p_method, p_secret);
  IF NOT (v_check ->> 'ok')::boolean THEN
    RETURN v_check;
  END IF;

  SELECT p.name INTO v_position FROM positions p WHERE p.id = v_member.cargo_id;
  v_code := upper(substr(encode(extensions.digest(convert_to(
    v_doc.id || '|' || v_role || '|' || auth.uid()::text || '|' || v_hash || '|' || clock_timestamp()::text, 'UTF8'), 'sha256'), 'hex'), 1, 8));
  v_code := substr(v_code, 1, 4) || '-' || substr(v_code, 5, 4);

  INSERT INTO technical_document_signatures
    (document_id, organization_id, role, auth_user_id, member_id, signer_name, signer_position, method, content_hash, code)
  VALUES
    (v_doc.id, v_doc.organization_id, v_role, auth.uid(), v_member.id,
     coalesce(nullif(trim(v_member.name), ''), v_member.email, 'Sin nombre'), coalesce(v_position, ''), p_method, v_hash, v_code)
  RETURNING * INTO v_signature;

  PERFORM set_config('lifeon.td_signing', 'on', true);
  UPDATE technical_documents
    SET status = v_next_status,
        revision = revision + 1,
        observation = CASE WHEN v_role = 'elaborado' THEN NULL ELSE observation END,
        updated_at = now()
    WHERE id = v_doc.id;
  PERFORM set_config('lifeon.td_signing', 'off', true);

  RETURN jsonb_build_object(
    'ok', true,
    'status', v_next_status,
    'signature', jsonb_build_object(
      'role', v_signature.role, 'userId', v_signature.auth_user_id, 'name', v_signature.signer_name,
      'position', v_signature.signer_position, 'signedAt', v_signature.signed_at, 'code', v_signature.code
    )
  );
END;
$$;

-- ---------------------------------------------------------------------------
-- Observar: quien debe firmar la etapa actual devuelve el documento con un comentario.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.observe_technical_document(p_document_id TEXT, p_observation TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_doc technical_documents%ROWTYPE;
  v_roles JSONB;
  v_permission TEXT;
BEGIN
  IF p_observation IS NULL OR length(trim(p_observation)) < 3 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'observacion_vacia');
  END IF;
  SELECT * INTO v_doc FROM technical_documents WHERE id = p_document_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'no_encontrado');
  END IF;
  v_permission := CASE v_doc.status WHEN 'En Revisión' THEN 'revisar' WHEN 'Revisado' THEN 'aprobar' END;
  IF v_permission IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'estado_invalido');
  END IF;
  v_roles := public.technical_doc_signing_roles(v_doc.organization_id);
  IF NOT coalesce((v_roles ->> v_permission)::boolean, false) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'sin_permiso');
  END IF;

  UPDATE technical_document_signatures
    SET voided_at = clock_timestamp(), void_reason = 'Observado'
    WHERE document_id = v_doc.id AND voided_at IS NULL;

  PERFORM set_config('lifeon.td_signing', 'on', true);
  UPDATE technical_documents
    SET status = 'Observado', observation = trim(p_observation), observed_at = now(), observed_by = auth.uid(),
        revision = revision + 1, updated_at = now()
    WHERE id = v_doc.id;
  PERFORM set_config('lifeon.td_signing', 'off', true);
  RETURN jsonb_build_object('ok', true, 'status', 'Observado');
END;
$$;

-- ---------------------------------------------------------------------------
-- Nueva edición de un documento vigente: vuelve a borrador y anula sus firmas.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reopen_technical_document(p_document_id TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_doc technical_documents%ROWTYPE;
  v_roles JSONB;
BEGIN
  SELECT * INTO v_doc FROM technical_documents WHERE id = p_document_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'no_encontrado');
  END IF;
  IF v_doc.status <> 'Vigente' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'estado_invalido');
  END IF;
  v_roles := public.technical_doc_signing_roles(v_doc.organization_id);
  IF NOT coalesce((v_roles ->> 'elaborar')::boolean, false) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'sin_permiso');
  END IF;

  UPDATE technical_document_signatures
    SET voided_at = clock_timestamp(), void_reason = 'Nueva edición'
    WHERE document_id = v_doc.id AND voided_at IS NULL;

  PERFORM set_config('lifeon.td_signing', 'on', true);
  UPDATE technical_documents
    SET status = 'Borrador', observation = NULL, revision = revision + 1, updated_at = now()
    WHERE id = v_doc.id;
  PERFORM set_config('lifeon.td_signing', 'off', true);
  RETURN jsonb_build_object('ok', true, 'status', 'Borrador');
END;
$$;

REVOKE ALL ON FUNCTION public.sign_technical_document(TEXT, TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.observe_technical_document(TEXT, TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.reopen_technical_document(TEXT) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.set_signature_pin(TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sign_technical_document(TEXT, TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.observe_technical_document(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reopen_technical_document(TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.set_signature_pin(TEXT, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_signature_pin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.technical_doc_signing_roles(TEXT) TO authenticated;
