import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabaseClient";
import { OrganizationPreferences } from "@/types/preferences";
import {
  OrgArea,
  OrgStructureData,
  OrgWorkCenter,
  OrgPosition,
  OrgUser,
} from "@/types/orgStructure";
import { PreventiveDoc } from "@/types/preventiveDocs";
import { DEFAULT_PREVENTIVE_DOCS } from "@/data/defaultPreventiveDocs";
import { getDefaultOrgStructure } from "@/hooks/useOrgStructure";
import { INITIAL_MATRICES } from "@/app/dashboard/components/IperMatrixView";
import { coalesceRequest } from "@/lib/supabase/coalesceRequest";

export interface SupabaseConnectionStatus {
  isConfigured: boolean;
  connected: boolean;
  latencyMs?: number;
  message?: string;
  error?: string;
}

/**
 * Prueba la conexión en vivo con Supabase calculando la latencia en milisegundos.
 */
export async function testSupabaseConnection(): Promise<SupabaseConnectionStatus> {
  if (!isSupabaseConfigured()) {
    return {
      isConfigured: false,
      connected: false,
      message: "Variables NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY no configuradas. La plataforma opera en modo local (localStorage).",
    };
  }

  const client = getSupabaseClient();
  if (!client) {
    return {
      isConfigured: false,
      connected: false,
      error: "No se pudo instanciar el cliente de Supabase.",
    };
  }

  const start = performance.now();
  try {
    const { data, error } = await client
      .from("organization_preferences")
      .select("id")
      .limit(1);

    const latencyMs = Math.round(performance.now() - start);

    if (error) {
      // Si la tabla aún no existe, nos conectamos a Postgres pero falta correr el schema
      if (error.code === "42P01") {
        return {
          isConfigured: true,
          connected: true,
          latencyMs,
          message: "Conexión a Supabase exitosa, pero las tablas aún no han sido creadas. Ejecuta el script schema.sql en el SQL Editor.",
        };
      }
      return {
        isConfigured: true,
        connected: false,
        latencyMs,
        error: `Error de Supabase: ${error.message} (${error.code || "unknown"})`,
      };
    }

    return {
      isConfigured: true,
      connected: true,
      latencyMs,
      message: `Conexión exitosa a Supabase (${latencyMs}ms de latencia).`,
    };
  } catch (err: any) {
    return {
      isConfigured: true,
      connected: false,
      error: err?.message || "Fallo inesperado al conectar con Supabase.",
    };
  }
}

// ============================================================================
// SERVICIOS DE PREFERENCIAS
// ============================================================================
export async function savePreferencesToSupabase(prefs: OrganizationPreferences, orgId?: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  const targetId = (!orgId || orgId === "org_demo") ? "default_org" : orgId;

  try {
    const { error } = await client
      .from("organization_preferences")
      .upsert({ id: targetId, preferences: prefs });

    if (error) throw error;
    return true;
  } catch (e) {
    console.warn("Error al guardar preferencias en Supabase:", e);
    return false;
  }
}

export async function fetchPreferencesFromSupabase(orgId?: string): Promise<OrganizationPreferences | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const targetId = (!orgId || orgId === "org_demo") ? "default_org" : orgId;

  try {
    const { data, error } = await client
      .from("organization_preferences")
      .select("preferences")
      .eq("id", targetId)
      .maybeSingle();

    if (error || !data) return null;
    return data.preferences as OrganizationPreferences;
  } catch (e) {
    console.warn("Error al obtener preferencias de Supabase:", e);
    return null;
  }
}

export async function savePreventiveActivitiesToSupabase(activities: any[], orgId?: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  try {
    const currentPrefs = (await fetchPreferencesFromSupabase(orgId)) || ({} as any);
    const updatedPrefs: OrganizationPreferences = {
      ...currentPrefs,
      preventiveActivities: activities,
      moduleConfigurations: {
        ...(currentPrefs.moduleConfigurations || {}),
        miper: currentPrefs.moduleConfigurations?.miper || {
          configured: false,
          methodology: "pending",
          confirmed: false,
        },
        preventivePlanning: {
          ...(currentPrefs.moduleConfigurations?.preventivePlanning || {}),
          configured: activities.length > 0,
          hasExistingProgram: activities.length > 0,
          configuredAt: currentPrefs.moduleConfigurations?.preventivePlanning?.configuredAt || new Date().toISOString(),
        },
      },
    };
    return await savePreferencesToSupabase(updatedPrefs, orgId);
  } catch (e) {
    console.warn("Error al guardar actividades preventivas en Supabase:", e);
    return false;
  }
}

export async function fetchPreventiveActivitiesFromSupabase(orgId?: string): Promise<any[] | null> {
  try {
    const prefs = await fetchPreferencesFromSupabase(orgId);
    if (prefs && Array.isArray(prefs.preventiveActivities)) {
      return prefs.preventiveActivities;
    }
    return null;
  } catch (e) {
    console.warn("Error al obtener actividades preventivas de Supabase:", e);
    return null;
  }
}

export async function uploadFileToSupabaseStorage(bucket: string, filePath: string, file: Blob | File): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const { error: uploadError } = await client.storage.from(bucket).upload(filePath, file, {
      upsert: true,
      contentType: file.type || "image/png",
    });

    if (uploadError) {
      console.warn(`Supabase Storage upload warning in bucket ${bucket}:`, uploadError);
      return null;
    }

    const { data: publicUrlData } = client.storage.from(bucket).getPublicUrl(filePath);
    return publicUrlData?.publicUrl || null;
  } catch (e) {
    console.warn(`Error al subir archivo a bucket ${bucket} en Supabase:`, e);
    return null;
  }
}

// ============================================================================
// SERVICIOS DE ESTRUCTURA ORGANIZACIONAL
// ============================================================================
export async function saveOrgStructureToSupabase(
  data: OrgStructureData | OrgArea[],
  orgId?: string
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  const currentOrg = orgId || "org_demo";
  const targetId = currentOrg === "org_demo" ? "default_structure" : `structure_${currentOrg}`;

  let payload: OrgStructureData;
  if (Array.isArray(data)) {
    payload = {
      workCenters: [],
      areas: data,
      positions: [],
      users: [],
      lastUpdated: new Date().toISOString(),
    };
  } else {
    payload = {
      workCenters: data.workCenters || [],
      areas: data.areas || [],
      positions: data.positions || [],
      users: data.users || [],
      lastUpdated: data.lastUpdated || new Date().toISOString(),
    };
  }

  try {
    const { error } = await client
      .from("org_structure")
      .upsert({ id: targetId, areas: payload });

    if (error) throw error;
    return true;
  } catch (e) {
    console.warn("Error al guardar estructura organizacional en Supabase:", e);
    return false;
  }
}

export async function fetchOrgStructureFromSupabase(orgId?: string): Promise<OrgStructureData | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const currentOrg = orgId || "org_demo";
  const targetId = currentOrg === "org_demo" ? "default_structure" : `structure_${currentOrg}`;

  try {
    const possibleIds = currentOrg === "org_demo"
      ? ["default_structure"]
      : [`structure_${currentOrg}`, currentOrg];

    const { data, error } = await client
      .from("org_structure")
      .select("areas")
      .in("id", possibleIds)
      .limit(1)
      .maybeSingle();

    if (error || !data || !data.areas) return null;

    // Si data.areas es un array (formato legacy plano)
    if (Array.isArray(data.areas)) {
      const rawAreas = data.areas as OrgArea[];
      const reconstructedWcs: OrgWorkCenter[] = [];
      const seenWc = new Set<string>();
      rawAreas.forEach((a: any) => {
        const wcName = a.workCenterName || a.workCenter;
        if (wcName && !seenWc.has(wcName.toLowerCase())) {
          seenWc.add(wcName.toLowerCase());
          reconstructedWcs.push({
            id: a.workCenterId || `wc-recon-${Date.now()}-${reconstructedWcs.length}`,
            name: wcName,
            status: "Activo",
            createdAt: new Date().toISOString().split("T")[0],
          });
        }
      });

      return {
        workCenters: reconstructedWcs,
        areas: rawAreas,
        positions: [],
        users: [],
      };
    }

    // Si data.areas es un objeto (formato compuesto completo)
    const composite = data.areas as any;
    let wcs: OrgWorkCenter[] = Array.isArray(composite.workCenters) ? composite.workCenters : [];
    const ars: OrgArea[] = Array.isArray(composite.areas) ? composite.areas : [];
    const pos: OrgPosition[] = Array.isArray(composite.positions) ? composite.positions : [];
    const usrs: OrgUser[] = Array.isArray(composite.users) ? composite.users : [];

    // Si wcs está vacío pero ars tiene workCenterName / workCenterId, reconstruir
    if (wcs.length === 0 && ars.length > 0) {
      const seenWc = new Set<string>();
      ars.forEach((a: any) => {
        const wcName = a.workCenterName || a.workCenter;
        if (wcName && !seenWc.has(wcName.toLowerCase())) {
          seenWc.add(wcName.toLowerCase());
          wcs.push({
            id: a.workCenterId || `wc-recon-${Date.now()}-${wcs.length}`,
            name: wcName,
            status: "Activo",
            createdAt: new Date().toISOString().split("T")[0],
          });
        }
      });
    }

    return {
      workCenters: wcs,
      areas: ars,
      positions: pos,
      users: usrs,
      lastUpdated: composite.lastUpdated,
    };
  } catch (e) {
    console.warn("Error al obtener estructura organizacional de Supabase:", e);
    return null;
  }
}

// ============================================================================
// SERVICIOS DE DOCUMENTACIÓN PREVENTIVA (multi-tenant vía prefijo en id)
// ============================================================================

const KNOWN_ORG_IDS = [
  "org_demo",
  "org_luis",
  "org_sergio",
  "org_aldo",
  "org_gonzalo_c",
  "org_gonzalo_b",
  "org_rene",
  "org_alex",
  "org_carlos",
  "org_pablo",
];

export function scopePreventiveDocId(docId: string, orgId?: string): string {
  const currentOrg = orgId || "org_demo";
  if (docId.startsWith(`${currentOrg}_`)) return docId;
  for (const org of KNOWN_ORG_IDS) {
    if (org !== currentOrg && docId.startsWith(`${org}_`)) return docId;
  }
  if (currentOrg === "org_demo" && /^DOC-/i.test(docId)) return docId;
  return `${currentOrg}_${docId}`;
}

function mapPreventiveDocToRow(d: PreventiveDoc, orgId?: string) {
  return {
    id: scopePreventiveDocId(d.id, orgId),
    code: d.code,
    title: d.title,
    category: d.category,
    regulatory_basis: d.regulatoryBasis,
    version: d.version,
    status: d.status,
    author: d.author,
    approver: d.approver || null,
    issue_date: d.issueDate,
    expiry_date: d.expiryDate,
    days_remaining: d.daysRemaining,
    source: d.source,
    has_file: d.hasFile,
    file_name: d.fileName || null,
    file_size: d.fileSize || null,
    content_sections: d.contentSections || [],
    audit_checklist: d.auditChecklist || [],
    audit_score: d.auditScore,
    audit_status: d.auditStatus,
  };
}

function mapPreventiveDocRow(row: any): PreventiveDoc {
  return {
    id: row.id,
    code: row.code,
    title: row.title,
    category: row.category,
    version: row.version,
    regulatoryBasis: row.regulatory_basis || "Normativa Legal Vigente",
    status: row.status,
    author: row.author || "Depto. Prevención de Riesgos",
    approver: row.approver || undefined,
    issueDate: row.issue_date,
    expiryDate: row.expiry_date,
    daysRemaining: row.days_remaining,
    source: row.source || "Plantilla del Sistema",
    hasFile: Boolean(row.has_file),
    fileName: row.file_name || undefined,
    fileSize: row.file_size || undefined,
    contentSections: row.content_sections || [],
    auditChecklist: row.audit_checklist || [],
    auditScore: row.audit_score || 0,
    auditStatus: row.audit_status,
  };
}

export async function savePreventiveDocsToSupabase(
  docs: PreventiveDoc[],
  orgId?: string
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  const currentOrg = orgId || "org_demo";

  try {
    const rows = docs.map((d) => mapPreventiveDocToRow(d, currentOrg));
    const scopedIds = new Set(rows.map((r) => r.id));

    if (rows.length > 0) {
      const { error } = await client.from("preventive_docs").upsert(rows);
      if (error) throw error;
    }

    let existingQuery = client.from("preventive_docs").select("id");
    if (currentOrg === "org_demo") {
      existingQuery = existingQuery.or("id.like.DOC-%,id.like.org_demo_%");
    } else {
      existingQuery = existingQuery.like("id", `${currentOrg}_%`);
    }

    const { data: existingRows, error: listError } = await existingQuery;
    if (listError) throw listError;

    const staleIds = (existingRows || [])
      .map((r: { id: string }) => r.id)
      .filter((id: string) => !scopedIds.has(id));

    if (staleIds.length > 0) {
      const { error: deleteError } = await client
        .from("preventive_docs")
        .delete()
        .in("id", staleIds);
      if (deleteError) throw deleteError;
    }

    return true;
  } catch (e) {
    console.warn("Error al guardar documentos preventivos en Supabase:", e);
    return false;
  }
}

export async function fetchPreventiveDocsFromSupabase(
  orgId?: string
): Promise<PreventiveDoc[] | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const currentOrg = orgId || "org_demo";

  try {
    let query = client.from("preventive_docs").select("*");

    if (currentOrg === "org_demo") {
      query = query.or("id.like.DOC-%,id.like.org_demo_%");
    } else {
      query = query.like("id", `${currentOrg}_%`);
    }

    const { data, error } = await query.order("code", { ascending: true });

    if (error) {
      console.warn("Error al recuperar documentos preventivos de Supabase:", error);
      return null;
    }

    if (!data || data.length === 0) return [];

    return data.map(mapPreventiveDocRow);
  } catch (e) {
    console.warn("Error al recuperar documentos preventivos de Supabase:", e);
    return null;
  }
}

// ============================================================================
// SERVICIOS DE MATRICES IPER
// ============================================================================

function mapIperMatrixToSupabaseRow(m: any, currentOrg: string) {
  const scopedId =
    m.id.startsWith("org_") || m.id.startsWith("m-") || m.id.startsWith("MA-")
      ? m.id.startsWith(`${currentOrg}_`)
        ? m.id
        : `${currentOrg}_${m.id}`
      : `${currentOrg}_${m.id}`;

  const finalTitle = (m.name || m.title || "").trim();
  const finalWorkCenter = (m.workCenterName || m.workCenter || "").trim();
  const finalArea = (m.areaName || m.area || "").trim();

  const organizationId = currentOrg === "org_demo" ? "org_demo" : currentOrg;

  return {
    id: scopedId,
    organization_id: organizationId,
    code: m.code || `MA-${Date.now().toString().slice(-4)}`,
    title: finalTitle,
    area: finalArea,
    work_center: finalWorkCenter,
    work_center_id: m.workCenterId || m.work_center_id || null,
    area_id: m.areaId || m.area_id || null,
    responsible: (m.responsible || "").trim(),
    status: m.status || "Borrador",
    progress: typeof m.progress === "number" ? m.progress : 0,
    total_risks:
      typeof m.totalRecords === "number" ? m.totalRecords : m.total_risks || 0,
    critical_risks:
      typeof m.intolerableRisks === "number"
        ? m.intolerableRisks
        : m.critical_risks || 0,
    last_review: m.lastReview || m.lastReviewDate || null,
    next_review: m.nextReview || m.expiryText || null,
    hazards: m.evaluations || m.hazards || [],
    acknowledgements: m.acknowledgements || [],
    updated_at: (m as { updatedAt?: string }).updatedAt || new Date().toISOString(),
  };
}

async function upsertIperMatrixRows(
  client: NonNullable<ReturnType<typeof getSupabaseClient>>,
  rows: ReturnType<typeof mapIperMatrixToSupabaseRow>[]
): Promise<boolean> {
  if (rows.length === 0) return true;

  const { error } = await client.from("iper_matrices").upsert(rows);
  if (!error) return true;

  console.warn(
    "Upsert batch IPER falló, reintentando fila a fila:",
    error.message
  );

  let okCount = 0;
  for (const row of rows) {
    const { error: rowError } = await client.from("iper_matrices").upsert(row);
    if (rowError) {
      console.warn("Error guardando matriz IPER:", row.id, rowError.message);
    } else {
      okCount += 1;
    }
  }
  return okCount === rows.length;
}

export async function saveIperMatricesToSupabase(
  matrices: any[],
  orgId?: string
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  const currentOrg = orgId || "org_demo";

  try {
    const rows = matrices.map((m) => mapIperMatrixToSupabaseRow(m, currentOrg));
    return await upsertIperMatrixRows(client, rows);
  } catch (e) {
    const detail =
      e && typeof e === "object" && "message" in e
        ? String((e as { message?: string }).message)
        : String(e);
    console.warn("Error al guardar matrices IPER en Supabase:", detail, e);
    return false;
  }
}

/** Comprueba que una matriz exista en Supabase tras guardar (misma org y id). */
export async function iperMatrixExistsInSupabase(
  matrixId: string,
  orgId?: string
): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  const currentOrg = orgId || "org_demo";
  const scopedId = mapIperMatrixToSupabaseRow({ id: matrixId }, currentOrg).id;

  const { data, error } = await client
    .from("iper_matrices")
    .select("id")
    .eq("id", scopedId)
    .maybeSingle();

  if (error) {
    console.warn("Error verificando matriz IPER en Supabase:", error.message);
    return false;
  }
  return Boolean(data?.id);
}

/**
 * Guarda o actualiza una única Matriz IPER directamente en Supabase (mutación atómica).
 */
export async function saveIperMatrixToSupabase(matrix: any, orgId?: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  const currentOrg = orgId || "org_demo";
  const row = mapIperMatrixToSupabaseRow(matrix, currentOrg);

  try {
    return await upsertIperMatrixRows(client, [row]);
  } catch (e) {
    console.warn("Error al guardar matriz IPER individual en Supabase:", e);
    return false;
  }
}

const IPER_MATRIX_LIST_COLUMNS =
  "id, code, title, area, work_center, responsible, status, progress, total_risks, critical_risks, last_review, next_review, hazards, acknowledgements, organization_id, created_at";
const IPER_WORKFLOW_COLUMNS = "version_major, revision, published_at, expires_at, updated_at";

export async function fetchIperMatricesFromSupabase(orgId?: string): Promise<any[] | null> {
  if (!orgId?.trim()) return null;
  const currentOrg = orgId.trim();
  return coalesceRequest(`iper:${currentOrg}`, () => fetchIperMatricesUncached(currentOrg));
}

async function fetchIperMatricesUncached(currentOrg: string): Promise<any[] | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  try {
    const runQuery = (columns: string) => {
      let query = client.from("iper_matrices").select(columns);
      // Aislamiento estricto por tenant
      if (currentOrg === "org_demo") {
        query = query.or("id.like.org_demo_%,id.like.MA-%,id.in.(1,2,3,4,5,6,7)");
      } else {
        query = query.or(`id.like.${currentOrg}_%,organization_id.eq.${currentOrg}`);
      }
      return query.order("created_at", { ascending: true });
    };

    let { data, error } = await runQuery(`${IPER_MATRIX_LIST_COLUMNS}, ${IPER_WORKFLOW_COLUMNS}`);
    // Sin la migración 20261017 las columnas de versión no existen.
    if (error?.code === "42703") ({ data, error } = await runQuery(IPER_MATRIX_LIST_COLUMNS));

    if (error) {
      console.warn("Error al recuperar matrices IPER de Supabase:", error);
      return null;
    }

    if (!data) return [];

    return data.map((row: any) => ({
      id: row.id,
      code: row.code,
      title: row.title,
      name: row.title,
      area: row.area,
      areaName: row.area,
      workCenter: row.work_center,
      workCenterName: row.work_center,
      responsible: row.responsible,
      status: row.status,
      progress: row.progress,
      totalRecords: row.total_risks,
      intolerableRisks: row.critical_risks,
      totalRisks: row.total_risks,
      criticalRisks: row.critical_risks,
      lastReview: row.last_review,
      lastReviewDate: row.last_review,
      nextReview: row.next_review,
      expiryText: row.next_review || "Vencimiento: 1 año",
      hazards: row.hazards,
      evaluations: row.hazards,
      acknowledgements: row.acknowledgements || [],
      // undefined sin la migración 20261017: el flujo no está en la base de datos.
      versionMajor: row.version_major ?? undefined,
      revision: row.revision ?? undefined,
      publishedAt: row.published_at ?? null,
      expiresAt: row.expires_at ?? null,
      updatedAt: row.updated_at ?? undefined,
    }));
  } catch (e) {
    console.warn("Error al recuperar matrices IPER de Supabase:", e);
    return null;
  }
}

export async function deleteIperMatrixFromSupabase(matrixId: string, orgId?: string): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;

  const currentOrg = orgId || "org_demo";
  const scopedId = matrixId.startsWith("org_") || matrixId.startsWith("m-") || matrixId.startsWith("MA-")
    ? (matrixId.startsWith(`${currentOrg}_`) ? matrixId : `${currentOrg}_${matrixId}`)
    : `${currentOrg}_${matrixId}`;

  try {
    const { error } = await client
      .from("iper_matrices")
      .delete()
      .or(`id.eq.${scopedId},id.eq.${matrixId}`);

    if (error) throw error;
    return true;
  } catch (e) {
    console.warn("Error al eliminar matriz de Supabase:", e);
    return false;
  }
}

/**
 * Restablece y elimina todos los datos de Supabase correspondientes a la cuenta de prueba luis.godoy@safetyclub.cl (org_luis).
 * Por seguridad estricta, NUNCA ejecuta eliminaciones sobre otras organizaciones.
 */
export async function resetSupabaseDataForOrg(orgId: string, userId?: string): Promise<boolean> {
  // Solo permitir organizaciones autorizadas de prueba
  const ALLOWED_ORGS = [
    "org_luis",
    "org_sergio",
    "org_aldo",
    "org_gonzalo_c",
    "org_gonzalo_b",
    "org_rene",
    "org_alex",
    "org_carlos",
    "org_pablo",
    "org_axa",
  ];
  if (!ALLOWED_ORGS.includes(orgId)) {
    console.error("Seguridad: Intento de reset no autorizado para la organización:", orgId);
    return false;
  }

  const client = getSupabaseClient();
  if (!client) return true;

  try {
    // 0. Entregas y evidencias de toma de conocimiento
    try {
      await client.from("document_deliveries").delete().eq("organization_id", orgId);
      const { data: ackFiles } = await client.storage
        .from("acknowledgement-evidence")
        .list(orgId, { limit: 1000 });
      if (ackFiles?.length) {
        const paths = ackFiles.flatMap((folder) => {
          if (folder.id) {
            return [`${orgId}/${folder.name}`];
          }
          return [];
        });
        if (paths.length) {
          await client.storage.from("acknowledgement-evidence").remove(paths);
        }
      }
    } catch (_) {}

    // 1. Limpiar archivos de Storage de esta organización (evidencias, logos, avatares)
    try {
      if (userId) {
        await client.storage.from("avatars").remove([
          `${userId}/avatar.png`,
          `${userId}/photo.png`,
          `${userId}/avatar.jpg`,
          `${userId}/avatar.jpeg`,
          `${userId}/avatar.webp`,
        ]);
      }
      await client.storage.from("organization-logos").remove([
        `${orgId}/logo.png`,
        `${orgId}/logo.jpg`,
        `${orgId}/logo.jpeg`,
        `${orgId}/logo.webp`,
      ]);
    } catch (_) {}

    // 2. Si existen tablas relacionales en Supabase, eliminar en orden estricto de dependencias:
    try {
      await client.from("organization_members").delete().eq("organization_id", orgId);
      await client.from("positions").delete().eq("organization_id", orgId);
      await client.from("subprocesses").delete().eq("organization_id", orgId);
      await client.from("processes").delete().eq("organization_id", orgId);
      await client.from("areas").delete().eq("organization_id", orgId);
      await client.from("work_centers").delete().eq("organization_id", orgId);
    } catch (_) {}

    try {
      await client.from("preventive_evidence").delete().eq("organization_id", orgId);
      await client.from("preventive_activities").delete().eq("organization_id", orgId);
      await client.from("preventive_plans").delete().eq("organization_id", orgId);
      await client.from("technical_documents").delete().eq("organization_id", orgId);
    } catch (_) {}

    // 3. Eliminar documentos preventivos asociados a la organización
    await client.from("preventive_docs").delete().like("id", `${orgId}_%`);

    // 4. Eliminar matrices IPER asociadas a la organización
    const artpTables = [
      "artp_acknowledgements",
      "artp_execution_checks",
      "artp_execution_changes",
      "artp_execution_participants",
      "artp_executions",
      "artp_iper_links",
      "artp_step_controls",
      "artp_step_risks",
      "artp_step_hazards",
      "artp_step_energies",
      "artp_steps",
      "artp_version_positions",
      "artp_versions",
      "artp_documents",
      "org_tasks",
    ];
    for (const table of artpTables) {
      try {
        await client.from(table).delete().eq("organization_id", orgId);
      } catch (_) {}
    }
    try {
      await client.from("energy_types").delete().eq("organization_id", orgId).eq("is_system", false);
    } catch (_) {}

    await client.from("iper_matrices").delete().or(`organization_id.eq.${orgId},id.like.${orgId}_%`);

    // 5. Eliminar estructura organizacional compuesta (legado)
    await client.from("org_structure").delete().in("id", [`structure_${orgId}`, orgId]);

    // 6. Eliminar preferencias organizacionales (onboarding, módulos)
    await client.from("organization_preferences").delete().or(`id.eq.${orgId},organization_id.eq.${orgId}`);

    return true;
  } catch (e) {
    console.warn(`Advertencia limpiando datos de Supabase para ${orgId}:`, e);
    return false;
  }
}

// ============================================================================
// SEMBRADOR INICIAL (SEEDER) CON 1-CLIC
// ============================================================================
export async function seedInitialDataToSupabase(): Promise<{ success: boolean; message: string }> {
  if (!isSupabaseConfigured()) {
    return {
      success: false,
      message: "Configura primero tu NEXT_PUBLIC_SUPABASE_URL y NEXT_PUBLIC_SUPABASE_ANON_KEY en .env.local",
    };
  }

  try {
    // 1. Estructura por defecto
    const defaultAreas = getDefaultOrgStructure("Construcción");
    await saveOrgStructureToSupabase(defaultAreas);

    // 2. Documentos preventivos por defecto
    await savePreventiveDocsToSupabase(DEFAULT_PREVENTIVE_DOCS, "org_demo");

    // 3. Matrices iniciales
    await saveIperMatricesToSupabase(INITIAL_MATRICES);

    return {
      success: true,
      message: "¡Datos iniciales sembrados con éxito en Supabase (Estructura, Documentación Preventiva y Matrices IPER)!",
    };
  } catch (err: any) {
    return {
      success: false,
      message: `Error durante la siembra de datos: ${err?.message || "desconocido"}`,
    };
  }
}
