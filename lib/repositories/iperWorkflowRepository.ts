import { getSupabaseClient } from "@/lib/supabaseClient";
import { logPersistenceError } from "@/lib/supabase/persistenceError";
import { removeStoragePaths, STORAGE_BUCKETS, uploadToStorage } from "@/lib/repositories/storageRepository";
import {
  NO_IPER_ROLES,
  type IperWorkflowAction,
  type IperWorkflowRoles,
  type IperWorkflowStatus,
} from "@/lib/iper/workflow";

export interface IperAttachment {
  name: string;
  /** Ruta en el bucket privado iper-evidence (vacía en modo local). */
  path: string;
  size: number;
}

export interface IperMatrixEvent {
  id: string;
  action: IperWorkflowAction | "crear" | "registros";
  fromStatus: IperWorkflowStatus | null;
  toStatus: IperWorkflowStatus;
  versionLabel: string;
  comment: string | null;
  attachments: IperAttachment[];
  actorName: string;
  actorRole: string | null;
  createdAt: string;
}

export interface IperTransitionResult {
  ok: boolean;
  error?: string;
  status?: IperWorkflowStatus;
  versionMajor?: number;
  revision?: number;
  publishedAt?: string | null;
  expiresAt?: string | null;
}

/** Tabla, columna o función inexistente: la migración del flujo IPER no está aplicada. */
export function isNotMigrated(error: { code?: string; message?: string }): boolean {
  return (
    ["42P01", "42703", "42883", "PGRST202", "PGRST204", "PGRST205"].includes(error.code ?? "") ||
    /does not exist|schema cache/i.test(error.message ?? "")
  );
}

export async function fetchIperWorkflowRoles(orgId: string): Promise<IperWorkflowRoles> {
  const client = getSupabaseClient();
  if (!client) return NO_IPER_ROLES;
  const { data, error } = await client.rpc("iper_workflow_roles", { p_org_id: orgId });
  if (error) {
    if (!isNotMigrated(error)) logPersistenceError("iper.workflowRoles", error);
    return NO_IPER_ROLES;
  }
  return { ...NO_IPER_ROLES, ...(data as Partial<IperWorkflowRoles>) };
}

interface EventRow {
  id: string;
  action: IperMatrixEvent["action"];
  from_status: IperWorkflowStatus | null;
  to_status: IperWorkflowStatus;
  version_label: string;
  comment: string | null;
  attachments: IperAttachment[] | null;
  actor_name: string;
  actor_role: string | null;
  created_at: string;
}

/** Historial de la matriz, del más reciente al más antiguo. */
export async function fetchIperMatrixEvents(matrixId: string): Promise<IperMatrixEvent[]> {
  const client = getSupabaseClient();
  if (!client) return [];
  const { data, error } = await client
    .from("iper_matrix_events")
    .select("id, action, from_status, to_status, version_label, comment, attachments, actor_name, actor_role, created_at")
    .eq("matrix_id", matrixId)
    .order("created_at", { ascending: false });
  if (error) {
    if (!isNotMigrated(error)) logPersistenceError("iper.events", error);
    return [];
  }
  return ((data ?? []) as EventRow[]).map((r) => ({
    id: r.id,
    action: r.action,
    fromStatus: r.from_status,
    toStatus: r.to_status,
    versionLabel: r.version_label,
    comment: r.comment,
    attachments: Array.isArray(r.attachments) ? r.attachments : [],
    actorName: r.actor_name,
    actorRole: r.actor_role,
    createdAt: r.created_at,
  }));
}

export async function transitionIperMatrix(
  matrixId: string,
  action: IperWorkflowAction,
  comment: string | null,
  attachments: IperAttachment[]
): Promise<IperTransitionResult> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: "no_migrado" };
  const { data, error } = await client.rpc("iper_matrix_transition", {
    p_matrix_id: matrixId,
    p_action: action,
    p_comment: comment,
    p_attachments: attachments,
  });
  if (error) {
    if (isNotMigrated(error)) return { ok: false, error: "no_migrado" };
    logPersistenceError("iper.transition", error);
    return { ok: false, error: error.message };
  }
  const raw = (data ?? {}) as Record<string, unknown>;
  return {
    ok: raw.ok === true,
    error: typeof raw.error === "string" ? raw.error : undefined,
    status: raw.status as IperWorkflowStatus | undefined,
    versionMajor: typeof raw.versionMajor === "number" ? raw.versionMajor : undefined,
    revision: typeof raw.revision === "number" ? raw.revision : undefined,
    publishedAt: (raw.publishedAt as string | null | undefined) ?? null,
    expiresAt: (raw.expiresAt as string | null | undefined) ?? null,
  };
}

/** Sube evidencias a iper-evidence/<org>/<matriz>/. Si una falla, borra las ya subidas. */
export async function uploadIperEvidence(
  orgId: string,
  matrixId: string,
  files: File[]
): Promise<{ attachments: IperAttachment[]; error?: string }> {
  const attachments: IperAttachment[] = [];
  for (const file of files) {
    const safeName = file.name.replace(/[^\w.\-]+/g, "_");
    const path = `${orgId}/${matrixId}/${Date.now()}_${safeName}`;
    const { error } = await uploadToStorage(STORAGE_BUCKETS.iperEvidence, path, file);
    if (error) {
      await removeStoragePaths(STORAGE_BUCKETS.iperEvidence, attachments.map((a) => a.path));
      return { attachments: [], error };
    }
    attachments.push({ name: file.name, path, size: file.size });
  }
  return { attachments };
}

export async function removeIperEvidence(paths: string[]): Promise<void> {
  await removeStoragePaths(STORAGE_BUCKETS.iperEvidence, paths);
}

export async function getIperEvidenceUrl(path: string): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client || !path) return null;
  const { data, error } = await client.storage.from(STORAGE_BUCKETS.iperEvidence).createSignedUrl(path, 60, { download: true });
  if (error) {
    logPersistenceError("iper.evidenceUrl", error);
    return null;
  }
  return data?.signedUrl ?? null;
}
