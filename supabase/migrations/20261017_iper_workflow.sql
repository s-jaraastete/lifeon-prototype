-- Matriz IPER: flujo de aprobación con trazabilidad.
-- * Versiones (V n.0 publicada / Rev n en curso), fecha de publicación y vencimiento.
-- * iper_matrix_events: historial de cada paso con comentario y evidencias (bucket iper-evidence).
-- * iper_matrix_transition(): único camino para cambiar el estado; valida rol y estado de origen.
-- * Roles por miembro en permissions.matrizIper.{elaborar,revisar,aprobar} (Administrador: todos).

-- Permite los UPDATE de normalización aunque el trigger de protección ya exista (re-ejecución).
SELECT set_config('lifeon.iper_transition', 'on', false);

-- ---------------------------------------------------------------------------
-- Columnas de versión y vigencia
-- ---------------------------------------------------------------------------
ALTER TABLE iper_matrices
  ADD COLUMN IF NOT EXISTS version_major INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS revision INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;

-- Estados heredados con nombres alternativos.
UPDATE iper_matrices SET status = 'Observada' WHERE status = 'Observado';
UPDATE iper_matrices SET status = 'En actualización' WHERE status = 'En modificación';
-- "Vencida" pasa a ser derivada: Vigente con expires_at en el pasado.
UPDATE iper_matrices
SET status = 'Vigente', expires_at = coalesce(expires_at, least(updated_at, now()) - interval '1 day')
WHERE status IN ('Vencida', 'Vencido');

UPDATE iper_matrices
SET version_major = 1,
    published_at = coalesce(published_at, updated_at, now()),
    expires_at = coalesce(expires_at, coalesce(updated_at, now()) + interval '1 year')
WHERE status IN ('Vigente', 'En actualización') AND version_major = 0;

-- ---------------------------------------------------------------------------
-- Historial
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS iper_matrix_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  matrix_id TEXT NOT NULL REFERENCES iper_matrices(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  from_status TEXT,
  to_status TEXT NOT NULL,
  version_label TEXT NOT NULL,
  comment TEXT,
  -- [{ "name": "...", "path": "<org>/<matrix>/...", "size": 1234 }]
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  -- Copia de los registros (hazards) de la versión publicada, solo en 'aprobar'.
  snapshot JSONB,
  actor_user_id UUID,
  actor_name TEXT NOT NULL,
  actor_role TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_iper_matrix_events_matrix ON iper_matrix_events(matrix_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_iper_matrix_events_org ON iper_matrix_events(organization_id);

ALTER TABLE iper_matrix_events ENABLE ROW LEVEL SECURITY;
-- Solo lectura para miembros: las filas se escriben desde las funciones SECURITY DEFINER.
DROP POLICY IF EXISTS "iper_matrix_events_read" ON iper_matrix_events;
CREATE POLICY "iper_matrix_events_read" ON iper_matrix_events FOR SELECT TO authenticated
  USING (public.is_org_member(organization_id));

-- ---------------------------------------------------------------------------
-- Evidencias
-- ---------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('iper-evidence', 'iper-evidence', false, 31457280, NULL)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "iper_evidence_member" ON storage.objects;
CREATE POLICY "iper_evidence_member" ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'iper-evidence' AND public.is_org_member((storage.foldername(name))[1]))
  WITH CHECK (bucket_id = 'iper-evidence' AND public.is_org_editor((storage.foldername(name))[1]));

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.iper_workflow_roles(p_org_id TEXT)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(
    (SELECT jsonb_build_object(
        'elaborar', m.role = 'Administrador' OR coalesce((m.permissions -> 'matrizIper' ->> 'elaborar')::boolean, false),
        'revisar',  m.role = 'Administrador' OR coalesce((m.permissions -> 'matrizIper' ->> 'revisar')::boolean, false),
        'aprobar',  m.role = 'Administrador' OR coalesce((m.permissions -> 'matrizIper' ->> 'aprobar')::boolean, false)
      )
     FROM organization_members m
     WHERE m.organization_id = p_org_id AND m.auth_user_id = auth.uid() AND m.status = 'Activo'
     LIMIT 1),
    '{"elaborar": false, "revisar": false, "aprobar": false}'::jsonb
  );
$$;

CREATE OR REPLACE FUNCTION public.iper_version_label(p_status TEXT, p_major INTEGER, p_revision INTEGER)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE WHEN p_status IN ('Vigente', 'En actualización') THEN 'V ' || p_major || '.0' ELSE 'Rev ' || p_revision END;
$$;

CREATE OR REPLACE FUNCTION public.iper_actor_name(p_org_id TEXT)
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(
    (SELECT coalesce(nullif(trim(m.name), ''), m.email)
     FROM organization_members m
     WHERE m.organization_id = p_org_id AND m.auth_user_id = auth.uid()
     LIMIT 1),
    'Sistema'
  );
$$;

-- ---------------------------------------------------------------------------
-- Triggers: creación, ingreso de registros y protección del estado
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.iper_matrices_after_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.organization_id IS NOT NULL THEN
    INSERT INTO iper_matrix_events (organization_id, matrix_id, action, from_status, to_status, version_label, actor_user_id, actor_name)
    VALUES (NEW.organization_id, NEW.id, 'crear', NULL, NEW.status,
            public.iper_version_label(NEW.status, NEW.version_major, NEW.revision),
            auth.uid(), public.iper_actor_name(NEW.organization_id));
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.iper_matrices_before_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  -- Matrices locales anteriores al flujo que llegan ya publicadas.
  IF NEW.status IN ('Vigente', 'En actualización') AND NEW.version_major = 0 THEN
    NEW.version_major := 1;
    NEW.published_at := coalesce(NEW.published_at, now());
    NEW.expires_at := coalesce(NEW.expires_at, now() + interval '1 year');
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.iper_matrices_guard_workflow()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF coalesce(current_setting('lifeon.iper_transition', true), '') <> 'on' THEN
    -- Fuera de iper_matrix_transition() el estado y la versión no cambian
    -- (evita que un guardado con datos antiguos revierta un paso del flujo).
    NEW.status := OLD.status;
    NEW.version_major := OLD.version_major;
    NEW.revision := OLD.revision;
    NEW.published_at := OLD.published_at;
    NEW.expires_at := OLD.expires_at;

    -- Primer ingreso de registros: No iniciado -> Borrador.
    IF OLD.status = 'No iniciado'
       AND jsonb_array_length(coalesce(NEW.hazards, '[]'::jsonb)) > 0
       AND jsonb_array_length(coalesce(OLD.hazards, '[]'::jsonb)) = 0 THEN
      NEW.status := 'Borrador';
      INSERT INTO iper_matrix_events (organization_id, matrix_id, action, from_status, to_status, version_label, actor_user_id, actor_name)
      VALUES (NEW.organization_id, NEW.id, 'registros', OLD.status, 'Borrador',
              public.iper_version_label('Borrador', NEW.version_major, NEW.revision),
              auth.uid(), public.iper_actor_name(NEW.organization_id));
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_iper_matrices_before_insert ON iper_matrices;
CREATE TRIGGER trg_iper_matrices_before_insert
  BEFORE INSERT ON iper_matrices
  FOR EACH ROW EXECUTE FUNCTION public.iper_matrices_before_insert();

DROP TRIGGER IF EXISTS trg_iper_matrices_after_insert ON iper_matrices;
CREATE TRIGGER trg_iper_matrices_after_insert
  AFTER INSERT ON iper_matrices
  FOR EACH ROW EXECUTE FUNCTION public.iper_matrices_after_insert();

DROP TRIGGER IF EXISTS trg_iper_matrices_guard_workflow ON iper_matrices;
CREATE TRIGGER trg_iper_matrices_guard_workflow
  BEFORE UPDATE ON iper_matrices
  FOR EACH ROW EXECUTE FUNCTION public.iper_matrices_guard_workflow();

-- ---------------------------------------------------------------------------
-- Transiciones
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.iper_matrix_transition(
  p_matrix_id TEXT,
  p_action TEXT,
  p_comment TEXT DEFAULT NULL,
  p_attachments JSONB DEFAULT '[]'::jsonb
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_m iper_matrices%ROWTYPE;
  v_roles JSONB;
  v_current TEXT;
  v_from TEXT[];
  v_to TEXT;
  v_permission TEXT;
  v_role_label TEXT;
  v_major INTEGER;
  v_revision INTEGER;
  v_published TIMESTAMPTZ;
  v_expires TIMESTAMPTZ;
  v_comment TEXT := nullif(trim(coalesce(p_comment, '')), '');
  v_attachment JSONB;
  v_label TEXT;
BEGIN
  SELECT * INTO v_m FROM iper_matrices WHERE id = p_matrix_id FOR UPDATE;
  IF NOT FOUND OR v_m.organization_id IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'no_encontrada');
  END IF;
  IF NOT public.is_org_member(v_m.organization_id) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'sin_permiso');
  END IF;

  v_current := CASE WHEN v_m.status = 'Vigente' AND v_m.expires_at < now() THEN 'Vencida' ELSE v_m.status END;
  v_major := v_m.version_major;
  v_revision := v_m.revision;
  v_published := v_m.published_at;
  v_expires := v_m.expires_at;

  CASE p_action
    WHEN 'enviar_revision' THEN
      v_from := ARRAY['No iniciado', 'Borrador', 'Observada', 'Rechazada', 'En actualización'];
      v_to := 'En revisión'; v_permission := 'elaborar';
      IF v_current IN ('Observada', 'Rechazada') THEN v_revision := v_revision + 1;
      ELSIF v_current = 'En actualización' THEN v_revision := 1;
      END IF;
    WHEN 'observar' THEN
      v_from := ARRAY['En revisión']; v_to := 'Observada'; v_permission := 'revisar';
    WHEN 'revocar_observacion' THEN
      v_from := ARRAY['Observada']; v_to := 'En revisión'; v_permission := 'revisar';
    WHEN 'enviar_aprobacion' THEN
      v_from := ARRAY['En revisión']; v_to := 'En aprobación'; v_permission := 'revisar';
    WHEN 'revocar_envio_aprobacion' THEN
      v_from := ARRAY['En aprobación']; v_to := 'En revisión'; v_permission := 'revisar';
    WHEN 'aprobar' THEN
      v_from := ARRAY['En aprobación']; v_to := 'Vigente'; v_permission := 'aprobar';
      v_major := v_major + 1; v_revision := 0;
      v_published := now(); v_expires := now() + interval '1 year';
    WHEN 'rechazar' THEN
      v_from := ARRAY['En aprobación']; v_to := 'Rechazada'; v_permission := 'aprobar';
    WHEN 'revocar_rechazo' THEN
      v_from := ARRAY['Rechazada']; v_to := 'En aprobación'; v_permission := 'aprobar';
    WHEN 'solicitar_actualizacion' THEN
      v_from := ARRAY['Vigente', 'Vencida']; v_to := 'En actualización'; v_permission := 'cualquiera';
    WHEN 'revocar_actualizacion' THEN
      v_from := ARRAY['En actualización']; v_to := 'Vigente'; v_permission := 'cualquiera';
    ELSE
      RETURN jsonb_build_object('ok', false, 'error', 'accion_invalida');
  END CASE;

  IF NOT (v_current = ANY (v_from)) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'estado_invalido', 'status', v_current);
  END IF;

  v_roles := public.iper_workflow_roles(v_m.organization_id);
  IF v_permission = 'cualquiera' THEN
    v_permission := CASE
      WHEN (v_roles ->> 'revisar')::boolean THEN 'revisar'
      WHEN (v_roles ->> 'aprobar')::boolean THEN 'aprobar'
      WHEN (v_roles ->> 'elaborar')::boolean THEN 'elaborar'
    END;
  END IF;
  IF v_permission IS NULL OR NOT coalesce((v_roles ->> v_permission)::boolean, false) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'sin_permiso');
  END IF;
  v_role_label := CASE v_permission WHEN 'elaborar' THEN 'Elaborador' WHEN 'revisar' THEN 'Revisor' ELSE 'Aprobador' END;

  IF p_action IN ('observar', 'rechazar', 'solicitar_actualizacion') AND v_comment IS NULL THEN
    RETURN jsonb_build_object('ok', false, 'error', 'comentario_requerido');
  END IF;

  IF jsonb_typeof(coalesce(p_attachments, '[]'::jsonb)) <> 'array' THEN
    RETURN jsonb_build_object('ok', false, 'error', 'adjuntos_invalidos');
  END IF;
  FOR v_attachment IN SELECT * FROM jsonb_array_elements(coalesce(p_attachments, '[]'::jsonb)) LOOP
    IF coalesce(v_attachment ->> 'path', '') NOT LIKE v_m.organization_id || '/%' THEN
      RETURN jsonb_build_object('ok', false, 'error', 'adjuntos_invalidos');
    END IF;
  END LOOP;

  PERFORM set_config('lifeon.iper_transition', 'on', true);
  UPDATE iper_matrices
  SET status = v_to, version_major = v_major, revision = v_revision,
      published_at = v_published, expires_at = v_expires,
      last_review = CASE WHEN p_action = 'aprobar' THEN to_char(now(), 'YYYY-MM-DD') ELSE last_review END
  WHERE id = v_m.id;
  PERFORM set_config('lifeon.iper_transition', 'off', true);

  v_label := public.iper_version_label(v_to, v_major, v_revision);
  INSERT INTO iper_matrix_events
    (organization_id, matrix_id, action, from_status, to_status, version_label, comment, attachments, snapshot, actor_user_id, actor_name, actor_role)
  VALUES
    (v_m.organization_id, v_m.id, p_action, v_current, v_to, v_label, v_comment, coalesce(p_attachments, '[]'::jsonb),
     CASE WHEN p_action = 'aprobar' THEN v_m.hazards END,
     auth.uid(), public.iper_actor_name(v_m.organization_id), v_role_label);

  RETURN jsonb_build_object(
    'ok', true, 'status', v_to, 'versionMajor', v_major, 'revision', v_revision,
    'publishedAt', v_published, 'expiresAt', v_expires
  );
END;
$$;

SELECT set_config('lifeon.iper_transition', 'off', false);

REVOKE ALL ON FUNCTION public.iper_matrix_transition(TEXT, TEXT, TEXT, JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.iper_matrix_transition(TEXT, TEXT, TEXT, JSONB) TO authenticated;
GRANT EXECUTE ON FUNCTION public.iper_workflow_roles(TEXT) TO authenticated;
