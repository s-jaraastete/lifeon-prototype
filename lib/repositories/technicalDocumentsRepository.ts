import { getSupabaseClient } from "@/lib/supabaseClient";
import { logPersistenceError } from "@/lib/supabase/persistenceError";
import { isStructuredV2Content, readTechnicalContent } from "@/lib/technicalDocs/documentModel";
import { summarize } from "@/lib/technicalDocs/progress";
import type { DocumentSummary, TechnicalDocument } from "@/types/technicalDocs";

const TECH_DOC_LIST_COLUMNS =
  "id, organization_id, document_type, name, status, content, created_by, created_at, updated_at";

function mapRow(row: Record<string, unknown>): TechnicalDocument {
  return {
    id: row.id as string,
    organizationId: row.organization_id as string,
    documentType: row.document_type as TechnicalDocument["documentType"],
    name: row.name as string,
    status: row.status as TechnicalDocument["status"],
    content: readTechnicalContent(row.content),
    ...(typeof row.revision === "number" ? { revision: row.revision } : {}),
    ...(row.summary ? { summary: row.summary as DocumentSummary } : {}),
    createdBy: (row.created_by as string | null) ?? undefined,
    createdAt: String(row.created_at ?? ""),
    updatedAt: String(row.updated_at ?? ""),
  };
}

export async function fetchTechnicalDocuments(orgId: string): Promise<TechnicalDocument[]> {
  const client = getSupabaseClient();
  if (!client) return [];
  const { data, error } = await client
    .from("technical_documents")
    .select(TECH_DOC_LIST_COLUMNS)
    .eq("organization_id", orgId)
    .order("updated_at", { ascending: false });
  if (error) {
    logPersistenceError("technicalDocs.fetch", error);
    return [];
  }
  return (data || []).map((row: Record<string, unknown>) => mapRow(row));
}

export async function fetchTechnicalDocumentById(
  orgId: string,
  docId: string
): Promise<TechnicalDocument | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client
    .from("technical_documents")
    .select("*")
    .eq("organization_id", orgId)
    .eq("id", docId)
    .maybeSingle();
  if (error) {
    logPersistenceError("technicalDocs.fetchOne", error);
    return null;
  }
  return data ? mapRow(data as Record<string, unknown>) : null;
}

export async function upsertTechnicalDocument(
  orgId: string,
  doc: TechnicalDocument,
  createdBy?: string | null
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  const { error } = await client.from("technical_documents").upsert({
    id: doc.id,
    organization_id: orgId,
    document_type: doc.documentType,
    name: doc.name,
    status: doc.status,
    content: doc.content,
    // Solo al crear: omitir la columna evita que un guardado posterior cambie al autor.
    ...(createdBy ? { created_by: createdBy } : {}),
    updated_at: new Date().toISOString(),
  });
  if (error) {
    logPersistenceError("technicalDocs.upsert", error);
    return false;
  }
  return true;
}

export type GuardedSaveOutcome =
  | { ok: true; revision: number; summary?: DocumentSummary }
  | { ok: false; conflict: boolean };

/** Columna inexistente: la migración v2 todavía no está aplicada en esa base. */
function isMissingColumn(error: { code?: string; message?: string }): boolean {
  return error.code === "42703" || error.code === "PGRST204" || /column .* does not exist|schema cache/i.test(error.message ?? "");
}

/**
 * Guarda con control de concurrencia: solo actualiza si la revisión del servidor es la que el
 * cliente leyó. Si otra persona guardó antes, devuelve `conflict` y no pisa nada.
 */
export async function saveTechnicalDocumentGuarded(
  orgId: string,
  doc: TechnicalDocument,
  expectedRevision: number
): Promise<GuardedSaveOutcome> {
  const client = getSupabaseClient();
  const nextRevision = expectedRevision + 1;
  const summary = isStructuredV2Content(doc.content) ? summarize(doc.content) : undefined;
  if (!client) return { ok: true, revision: nextRevision, summary };

  const base = {
    name: doc.name,
    status: doc.status,
    content: doc.content,
    updated_at: new Date().toISOString(),
  };
  const guarded = {
    ...base,
    revision: nextRevision,
    ...(summary ? { summary } : {}),
    ...(isStructuredV2Content(doc.content)
      ? { template_id: doc.content.templateId, template_version: doc.content.templateVersion }
      : {}),
  };

  const { data, error } = await client
    .from("technical_documents")
    .update(guarded)
    .eq("organization_id", orgId)
    .eq("id", doc.id)
    .eq("revision", expectedRevision)
    .select("id");

  if (error) {
    if (isMissingColumn(error)) {
      // Base sin migrar: se guarda sin control de revisión para no perder el trabajo.
      const fallback = await client.from("technical_documents").update(base).eq("organization_id", orgId).eq("id", doc.id);
      if (fallback.error) {
        logPersistenceError("technicalDocs.saveFallback", fallback.error);
        return { ok: false, conflict: false };
      }
      return { ok: true, revision: nextRevision, summary };
    }
    logPersistenceError("technicalDocs.save", error);
    return { ok: false, conflict: false };
  }
  if (data && data.length > 0) return { ok: true, revision: nextRevision, summary };

  // Ninguna fila coincidió: o el documento aún no existe en el servidor o alguien guardó antes.
  const current = await client
    .from("technical_documents")
    .select("id, revision")
    .eq("organization_id", orgId)
    .eq("id", doc.id)
    .maybeSingle();
  if (current.error) {
    logPersistenceError("technicalDocs.saveCheck", current.error);
    return { ok: false, conflict: false };
  }
  if (current.data) return { ok: false, conflict: true };
  const created = await upsertTechnicalDocument(orgId, doc, null);
  return created ? { ok: true, revision: 1, summary } : { ok: false, conflict: false };
}

export async function fetchTechnicalDocumentRevision(orgId: string, docId: string): Promise<number | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client
    .from("technical_documents")
    .select("revision")
    .eq("organization_id", orgId)
    .eq("id", docId)
    .maybeSingle();
  if (error || !data) return null;
  return typeof data.revision === "number" ? data.revision : 1;
}

export async function deleteTechnicalDocument(orgId: string, docId: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  const { error } = await client
    .from("technical_documents")
    .delete()
    .eq("organization_id", orgId)
    .eq("id", docId);
  if (error) {
    logPersistenceError("technicalDocs.delete", error);
    return false;
  }
  return true;
}
