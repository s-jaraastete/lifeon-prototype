-- Planificación y Gestión Preventiva: historial de registros de avance.
--
-- Cada "Registrar avance" guarda un registro (de X% a Y%, comentario, autor) y sus archivos.
-- Los archivos siguen en preventive_evidence (bucket privado program-evidence) y ahora pueden
-- colgar de un registro mediante progress_record_id. Evidencias antiguas quedan con NULL.
-- También agrega al programa los datos de la pestaña "Información del programa".
-- Requiere 20260923_preventive_plan_tables.sql y 20260930_lock_public_rls.sql. Aditiva.

ALTER TABLE preventive_plans
  ADD COLUMN IF NOT EXISTS objective TEXT,
  ADD COLUMN IF NOT EXISTS scope TEXT,
  ADD COLUMN IF NOT EXISTS planner_name TEXT;

CREATE TABLE IF NOT EXISTS preventive_progress_records (
  id TEXT PRIMARY KEY,
  organization_id TEXT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  activity_id TEXT NOT NULL REFERENCES preventive_activities(id) ON DELETE CASCADE,
  from_progress SMALLINT NOT NULL CHECK (from_progress BETWEEN 0 AND 100),
  to_progress SMALLINT NOT NULL CHECK (to_progress BETWEEN 0 AND 100),
  comment TEXT NOT NULL DEFAULT '',
  author_user_id TEXT,
  author_name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_preventive_progress_records_activity
  ON preventive_progress_records(activity_id);
CREATE INDEX IF NOT EXISTS idx_preventive_progress_records_org
  ON preventive_progress_records(organization_id);

ALTER TABLE preventive_progress_records ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "preventive_progress_records_member" ON preventive_progress_records;
CREATE POLICY "preventive_progress_records_member" ON preventive_progress_records FOR ALL TO authenticated
  USING (is_org_member(organization_id))
  WITH CHECK (is_org_editor(organization_id));

ALTER TABLE preventive_evidence
  ADD COLUMN IF NOT EXISTS progress_record_id TEXT
    REFERENCES preventive_progress_records(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS idx_preventive_evidence_record
  ON preventive_evidence(progress_record_id);
