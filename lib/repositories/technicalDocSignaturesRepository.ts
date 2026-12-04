import { getSupabaseClient } from "@/lib/supabaseClient";
import { logPersistenceError } from "@/lib/supabase/persistenceError";
import { NO_SIGNING_ROLES, type SigningRoles } from "@/lib/technicalDocs/workflow";
import type { DocumentSignature, DocumentStatus, SignatureRole } from "@/types/technicalDocs";

export type SignMethod = "pin" | "password";

/** Respuesta de las funciones de firma del servidor. */
export interface WorkflowResult {
  ok: boolean;
  status?: DocumentStatus;
  error?: string;
  remaining?: number;
  lockedUntil?: string;
}

export interface DocumentWorkflowData {
  signatures: DocumentSignature[];
  observation: string | null;
}

/** Tabla, columna o función que aún no existe en la base: la migración de firmas no está aplicada. */
function isNotMigrated(error: { code?: string; message?: string }): boolean {
  return ["42P01", "42703", "42883", "PGRST202", "PGRST204", "PGRST205"].includes(error.code ?? "") || /does not exist|schema cache/i.test(error.message ?? "");
}

function toResult(data: unknown): WorkflowResult {
  const raw = (data ?? {}) as Record<string, unknown>;
  return {
    ok: raw.ok === true,
    status: raw.status as DocumentStatus | undefined,
    error: typeof raw.error === "string" ? raw.error : undefined,
    remaining: typeof raw.remaining === "number" ? raw.remaining : undefined,
    lockedUntil: typeof raw.locked_until === "string" ? raw.locked_until : undefined,
  };
}

async function callWorkflow(fn: string, args: Record<string, unknown>): Promise<WorkflowResult> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: "no_migrado" };
  const { data, error } = await client.rpc(fn, args);
  if (error) {
    logPersistenceError(`technicalDocs.${fn}`, error);
    return { ok: false, error: isNotMigrated(error) ? "no_migrado" : undefined };
  }
  return toResult(data);
}

/** Firmas vigentes (no anuladas) y la última observación del documento. */
export async function fetchDocumentWorkflow(documentId: string): Promise<DocumentWorkflowData> {
  const client = getSupabaseClient();
  if (!client) return { signatures: [], observation: null };
  const [signatures, doc] = await Promise.all([
    client
      .from("technical_document_signatures")
      .select("role, auth_user_id, signer_name, signer_position, signed_at, code")
      .eq("document_id", documentId)
      .is("voided_at", null)
      .order("signed_at"),
    client.from("technical_documents").select("observation").eq("id", documentId).maybeSingle(),
  ]);
  if (signatures.error && !isNotMigrated(signatures.error)) logPersistenceError("technicalDocs.signatures", signatures.error);
  if (doc.error && !isNotMigrated(doc.error)) logPersistenceError("technicalDocs.observation", doc.error);
  return {
    signatures: (signatures.data ?? []).map((row: Record<string, unknown>) => ({
      role: row.role as SignatureRole,
      userId: String(row.auth_user_id),
      name: String(row.signer_name ?? ""),
      position: String(row.signer_position ?? ""),
      signedAt: String(row.signed_at ?? ""),
      code: String(row.code ?? ""),
    })),
    observation: ((doc.data as { observation?: string | null } | null)?.observation ?? null) || null,
  };
}

export async function fetchSigningRoles(orgId: string): Promise<SigningRoles> {
  const client = getSupabaseClient();
  if (!client) return NO_SIGNING_ROLES;
  const { data, error } = await client.rpc("technical_doc_signing_roles", { p_org_id: orgId });
  if (error) {
    if (!isNotMigrated(error)) logPersistenceError("technicalDocs.signingRoles", error);
    return NO_SIGNING_ROLES;
  }
  return { ...NO_SIGNING_ROLES, ...(data as Partial<SigningRoles>) };
}

export async function fetchHasSignaturePin(): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  const { data, error } = await client.rpc("has_signature_pin");
  if (error) {
    if (!isNotMigrated(error)) logPersistenceError("technicalDocs.hasPin", error);
    return false;
  }
  return data === true;
}

export function signTechnicalDocument(documentId: string, method: SignMethod, secret: string): Promise<WorkflowResult> {
  return callWorkflow("sign_technical_document", { p_document_id: documentId, p_method: method, p_secret: secret });
}

export function observeTechnicalDocument(documentId: string, observation: string): Promise<WorkflowResult> {
  return callWorkflow("observe_technical_document", { p_document_id: documentId, p_observation: observation });
}

export function reopenTechnicalDocument(documentId: string): Promise<WorkflowResult> {
  return callWorkflow("reopen_technical_document", { p_document_id: documentId });
}

export function setSignaturePin(pin: string, password: string): Promise<WorkflowResult> {
  return callWorkflow("set_signature_pin", { p_pin: pin, p_password: password });
}
