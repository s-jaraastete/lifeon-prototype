-- technical_documents: separar lectura de escritura.
-- La política FOR ALL usaba USING is_org_member, por lo que DELETE (que solo evalúa USING)
-- permitía eliminar documentos a cualquier miembro, incluidos Lector e Invitado.

DROP POLICY IF EXISTS "technical_documents_member" ON technical_documents;
DROP POLICY IF EXISTS "technical_documents_select" ON technical_documents;
DROP POLICY IF EXISTS "technical_documents_insert" ON technical_documents;
DROP POLICY IF EXISTS "technical_documents_update" ON technical_documents;
DROP POLICY IF EXISTS "technical_documents_delete" ON technical_documents;

CREATE POLICY "technical_documents_select" ON technical_documents FOR SELECT TO authenticated
  USING (is_org_member(organization_id));

CREATE POLICY "technical_documents_insert" ON technical_documents FOR INSERT TO authenticated
  WITH CHECK (is_org_editor(organization_id));

CREATE POLICY "technical_documents_update" ON technical_documents FOR UPDATE TO authenticated
  USING (is_org_editor(organization_id))
  WITH CHECK (is_org_editor(organization_id));

CREATE POLICY "technical_documents_delete" ON technical_documents FOR DELETE TO authenticated
  USING (is_org_editor(organization_id));
