-- Documentación técnica v2: control de concurrencia, resumen para el listado y trazabilidad de plantilla.
-- Aditiva: no modifica ni elimina datos existentes. El contenido sigue en `content` (JSONB).

ALTER TABLE technical_documents
  ADD COLUMN IF NOT EXISTS revision INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS summary JSONB,
  ADD COLUMN IF NOT EXISTS template_id TEXT,
  ADD COLUMN IF NOT EXISTS template_version INTEGER;
