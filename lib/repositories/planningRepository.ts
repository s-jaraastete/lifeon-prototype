import { getSupabaseClient } from "@/lib/supabaseClient";
import { coalesceRequest } from "@/lib/supabase/coalesceRequest";
import { logPersistenceError } from "@/lib/supabase/persistenceError";
import { removeStoragePaths, STORAGE_BUCKETS, uploadToStorage } from "@/lib/repositories/storageRepository";
import type { ProgramActivity, ActivityEvidence, ProgressRecord } from "@/types/preventiveProgram";

const defaultPlanId = (orgId: string) => `plan_${orgId}`;

function rowToActivity(row: any): ProgramActivity {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description || "",
    objective: row.objective,
    category: row.category,
    areaId: row.area_id,
    areaName: row.area_name,
    responsibleUserId: row.responsible_user_id,
    responsibleUserName: row.responsible_user_name,
    responsiblePositionId: row.responsible_position_id,
    responsiblePositionName: row.responsible_position_name,
    startDate: row.start_date,
    endDate: row.end_date,
    periodicity: row.periodicity,
    applicability: row.applicability,
    status: row.status,
    progress: row.progress,
    weight: row.weight ? Number(row.weight) : 1,
    observations: row.observations,
    evidences: [],
  };
}

export async function fetchPreventiveActivities(orgId: string): Promise<ProgramActivity[]> {
  return coalesceRequest(`planning:${orgId}`, () => fetchPreventiveActivitiesUncached(orgId));
}

async function fetchPreventiveActivitiesUncached(orgId: string): Promise<ProgramActivity[]> {
  const client = getSupabaseClient();
  if (!client) return [];

  const planId = defaultPlanId(orgId);
  const { data: plan } = await client
    .from("preventive_plans")
    .select("id")
    .eq("organization_id", orgId)
    .eq("status", "Activo")
    .maybeSingle();

  const activePlanId = plan?.id ?? planId;

  const { data: acts, error } = await client
    .from("preventive_activities")
    .select("*")
    .eq("organization_id", orgId)
    .eq("plan_id", activePlanId)
    .order("start_date", { ascending: true });

  if (error) {
    logPersistenceError("planning.activities.fetch", error);
    return [];
  }

  const activities = (acts || []).map(rowToActivity);

  const { data: evidences } = await client
    .from("preventive_evidence")
    .select("*")
    .eq("organization_id", orgId);

  // Table may not exist until 20261016_preventive_progress_records.sql runs: then no history.
  const { data: records, error: recordsError } = await client
    .from("preventive_progress_records")
    .select("*")
    .eq("organization_id", orgId)
    .order("created_at", { ascending: false });
  if (recordsError) logPersistenceError("planning.progressRecords.fetch", recordsError);

  const evByAct = new Map<string, ActivityEvidence[]>();
  const evByRecord = new Map<string, ActivityEvidence[]>();
  for (const ev of evidences || []) {
    const item: ActivityEvidence = {
      id: ev.id,
      name: ev.name,
      type: ev.type,
      uploadedAt: ev.uploaded_at,
      fileSize: ev.file_size_bytes ? `${ev.file_size_bytes}` : undefined,
      url: ev.storage_path,
    };
    const map = ev.progress_record_id ? evByRecord : evByAct;
    const key = ev.progress_record_id || ev.activity_id;
    map.set(key, [...(map.get(key) || []), item]);
  }

  const recordsByAct = new Map<string, ProgressRecord[]>();
  for (const r of records || []) {
    const item: ProgressRecord = {
      id: r.id,
      fromProgress: r.from_progress,
      toProgress: r.to_progress,
      comment: r.comment || "",
      authorUserId: r.author_user_id ?? undefined,
      authorName: r.author_name || "Usuario",
      createdAt: r.created_at,
      updatedAt: r.updated_at ?? undefined,
      evidences: evByRecord.get(r.id) || [],
    };
    recordsByAct.set(r.activity_id, [...(recordsByAct.get(r.activity_id) || []), item]);
  }

  return activities.map((a) => ({
    ...a,
    evidences: evByAct.get(a.id) || [],
    progressRecords: recordsByAct.get(a.id) || [],
  }));
}

export interface PreventivePlanInfo {
  name: string;
  objective: string;
  scope: string;
  plannerName: string;
}

export async function fetchPreventivePlanInfo(orgId: string): Promise<PreventivePlanInfo | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client
    .from("preventive_plans")
    .select("*")
    .eq("organization_id", orgId)
    .eq("status", "Activo")
    .maybeSingle();
  if (error) {
    logPersistenceError("planning.plan.fetch", error);
    return null;
  }
  if (!data) return null;
  return {
    name: data.name || "",
    objective: data.objective || "",
    scope: data.scope || "",
    plannerName: data.planner_name || "",
  };
}

export async function savePreventivePlanInfo(orgId: string, info: PreventivePlanInfo): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  const planId = await ensurePreventivePlan(orgId);
  const { error } = await client
    .from("preventive_plans")
    .update({
      name: info.name,
      objective: info.objective,
      scope: info.scope,
      planner_name: info.plannerName,
    })
    .eq("id", planId);
  if (error) {
    logPersistenceError("planning.plan.update", error);
    return false;
  }
  return true;
}

/** Uploads one evidence file to the private bucket; returns its storage path. */
export async function uploadProgressEvidence(
  orgId: string,
  activityId: string,
  recordId: string,
  file: File
): Promise<{ path: string | null; error?: string }> {
  const safeName = file.name.replace(/[^\w.\-]+/g, "_");
  const path = `${orgId}/${activityId}/${recordId}/${Date.now()}_${safeName}`;
  const { error } = await uploadToStorage(STORAGE_BUCKETS.programEvidence, path, file);
  if (error) return { path: null, error };
  // No client configured (local demo): keep the file name without a stored copy.
  return { path: getSupabaseClient() ? path : null };
}

export async function getEvidenceDownloadUrl(path: string): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const { data, error } = await client.storage
    .from(STORAGE_BUCKETS.programEvidence)
    .createSignedUrl(path, 60, { download: true });
  if (error) {
    logPersistenceError("planning.evidence.signedUrl", error);
    return null;
  }
  return data.signedUrl;
}

export async function deletePreventiveProgressRecord(
  orgId: string,
  recordId: string,
  storagePaths: string[]
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return true;
  const { error } = await client
    .from("preventive_progress_records")
    .delete()
    .eq("organization_id", orgId)
    .eq("id", recordId);
  if (error) {
    logPersistenceError("planning.progressRecord.delete", error);
    return false;
  }
  await removeStoragePaths(STORAGE_BUCKETS.programEvidence, storagePaths);
  return true;
}

export async function deletePreventiveEvidence(
  orgId: string,
  evidenceIds: string[],
  storagePaths: string[]
): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  if (evidenceIds.length === 0) {
    await removeStoragePaths(STORAGE_BUCKETS.programEvidence, storagePaths);
    return;
  }
  const { error } = await client
    .from("preventive_evidence")
    .delete()
    .eq("organization_id", orgId)
    .in("id", evidenceIds);
  if (error) {
    logPersistenceError("planning.evidence.delete", error);
    return;
  }
  await removeStoragePaths(STORAGE_BUCKETS.programEvidence, storagePaths);
}

export async function ensurePreventivePlan(orgId: string): Promise<string> {
  const client = getSupabaseClient();
  const planId = defaultPlanId(orgId);
  if (!client) return planId;

  // Insert only: never overwrite a name/objective edited in "Información del programa".
  await client.from("preventive_plans").upsert(
    {
      id: planId,
      organization_id: orgId,
      name: "Programa Anual",
      status: "Activo",
    },
    { onConflict: "id", ignoreDuplicates: true }
  );
  return planId;
}

export async function savePreventiveActivities(
  orgId: string,
  activities: ProgramActivity[]
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  const planId = await ensurePreventivePlan(orgId);

  const activityRows = activities.map((act) => ({
    id: act.id,
    organization_id: orgId,
    plan_id: planId,
    code: act.code,
    name: act.name,
    description: act.description,
    objective: act.objective,
    category: act.category,
    area_id: act.areaId,
    area_name: act.areaName,
    responsible_user_id: act.responsibleUserId,
    responsible_user_name: act.responsibleUserName,
    responsible_position_id: act.responsiblePositionId,
    responsible_position_name: act.responsiblePositionName,
    start_date: act.startDate,
    end_date: act.endDate,
    periodicity: act.periodicity,
    applicability: act.applicability,
    status: act.status,
    progress: act.progress,
    weight: act.weight ?? 1,
    observations: act.observations,
  }));

  if (activityRows.length > 0) {
    const { error } = await client.from("preventive_activities").upsert(activityRows);
    if (error) {
      logPersistenceError("planning.activity.upsert", error);
      return false;
    }
  }

  const evidenceRows = activities.flatMap((act) =>
    (act.evidences || []).map((ev) => ({
      id: ev.id,
      organization_id: orgId,
      activity_id: act.id,
      name: ev.name,
      type: ev.type,
      storage_path: ev.url ?? null,
    }))
  );

  if (evidenceRows.length > 0) {
    const { error } = await client.from("preventive_evidence").upsert(evidenceRows);
    if (error) {
      logPersistenceError("planning.evidence.upsert", error);
      return false;
    }
  }

  await saveProgressRecords(client, orgId, activities);
  return true;
}

/** Progress history is saved apart so a missing migration never blocks saving activities. */
async function saveProgressRecords(
  client: NonNullable<ReturnType<typeof getSupabaseClient>>,
  orgId: string,
  activities: ProgramActivity[]
): Promise<void> {
  const records = activities.flatMap((act) =>
    (act.progressRecords || []).map((r) => ({ activityId: act.id, record: r }))
  );
  if (records.length === 0) return;

  const { error } = await client.from("preventive_progress_records").upsert(
    records.map(({ activityId, record }) => ({
      id: record.id,
      organization_id: orgId,
      activity_id: activityId,
      from_progress: record.fromProgress,
      to_progress: record.toProgress,
      comment: record.comment,
      author_user_id: record.authorUserId ?? null,
      author_name: record.authorName,
      created_at: record.createdAt,
      updated_at: record.updatedAt ?? null,
    }))
  );
  if (error) {
    logPersistenceError("planning.progressRecords.upsert", error);
    return;
  }

  const evidenceRows = records.flatMap(({ activityId, record }) =>
    record.evidences.map((ev) => ({
      id: ev.id,
      organization_id: orgId,
      activity_id: activityId,
      progress_record_id: record.id,
      name: ev.name,
      type: ev.type,
      storage_path: ev.url ?? null,
      file_size_bytes: ev.fileSize ? Number(ev.fileSize) : null,
    }))
  );
  if (evidenceRows.length === 0) return;
  const { error: evError } = await client.from("preventive_evidence").upsert(evidenceRows);
  if (evError) logPersistenceError("planning.progressEvidence.upsert", evError);
}

export async function deletePreventiveActivity(
  orgId: string,
  activityId: string,
  storagePaths: string[] = []
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  await removeStoragePaths(STORAGE_BUCKETS.programEvidence, storagePaths);
  await client.from("preventive_evidence").delete().eq("activity_id", activityId);
  const { error } = await client
    .from("preventive_activities")
    .delete()
    .eq("organization_id", orgId)
    .eq("id", activityId);
  if (error) {
    logPersistenceError("planning.activity.delete", error);
    return false;
  }
  return true;
}
