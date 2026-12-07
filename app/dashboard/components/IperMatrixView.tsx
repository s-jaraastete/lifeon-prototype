"use client";

import { useState, useEffect, useMemo } from "react";
import Image from "next/image";
import clsx from "clsx";
import type { IconType } from "react-icons";
import {
  LuAlignLeft,
  LuCloudUpload,
  LuFileText,
  LuFlame,
  LuFolderTree,
  LuLayoutGrid,
  LuPlus,
  LuSearch,
  LuTriangleAlert,
  LuCheck,
  LuDownload,
  LuFileSpreadsheet,
  LuX,
  LuUpload,
  LuInfo,
  LuMapPin,
  LuCircleAlert,
  LuListChecks,
  LuActivity,
  LuTable,
  LuRotateCw,
} from "react-icons/lu";
import * as XLSX from "xlsx";
import {
  createThemedDataSheet,
  createThemedInstructionsSheet,
  parseIperWorkbookWithMetadata,
} from "@/lib/xlsx/lifeOnWorkbookTheme";
import { useLifeOnPreferences } from "@/hooks/useLifeOnPreferences";
import { usePendingArtpIperLinks } from "@/hooks/useArtp";
import { isIperWorkflowRemote, useIperMatrixEvents, useIperTransition, useIperWorkflowRoles } from "@/hooks/useIperWorkflow";
import IperMatrixDetailView, { IperEvaluationRow } from "./IperMatrixDetailView";
import IrlEntryModal from "./IrlEntryModal";
import IrlDocumentModal from "./IrlDocumentModal";
import OrgStructureModal from "./OrgStructureModal";
import IperModuleOnboardingModal from "./IperModuleOnboardingModal";
import { useOrgStructure } from "@/hooks/useOrgStructure";
import {
  saveIperMatricesToSupabase,
  saveIperMatrixToSupabase,
  fetchIperMatricesFromSupabase,
  deleteIperMatrixFromSupabase,
  iperMatrixExistsInSupabase,
} from "@/lib/services/supabaseService";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import {
  cloudPersistenceHint,
  mergeIperMatrixLists,
  scopedIperMatrixId,
} from "@/lib/utils/iperMatrixPersistence";
import { queryClient } from "@/providers/ReactQueryProvider";
import { dashboardQueryKeys } from "@/lib/dashboard/queryKeys";
import {
  ACTION_RULES,
  applyTransition,
  displayStatus,
  expiryInfo,
  headerActions,
  NO_IPER_ROLES,
  versionLabel,
  workflowErrorMessage,
  type ExpiryTone,
  type IperWorkflowAction,
  type IperWorkflowStatus,
} from "@/lib/iper/workflow";
import { downloadIperMatrixXlsx } from "@/lib/iper/exportMatrixXlsx";
import { getIperEvidenceUrl, type IperMatrixEvent } from "@/lib/repositories/iperWorkflowRepository";
import { buttonClass, ConfirmDialog, EmptyState, LinkButton, PlanningToast, StatCard, type ToastState } from "./shared/ui";
import EditMatrixModal, { type MatrixDataValues } from "./iper/EditMatrixModal";
import MatrixHistoryPage from "./iper/MatrixHistoryPage";
import { MatrixCardGrid, MatrixTable, type MatrixListRow } from "./iper/MatrixList";
import { buildMatrixMenu } from "./iper/matrixMenu";
import RiskHeatmap, { type HeatmapPoint } from "./iper/RiskHeatmap";
import StatusSelect from "./iper/StatusSelect";
import { WorkflowCommentModal, WorkflowConfirmDialog, WorkflowEventModal } from "./iper/WorkflowDialogs";
import { isCommentAction, SUCCESS_TOAST, VIEWABLE_COMMENT, type CommentAction } from "./iper/workflowCopy";

export type MatrixStatus =
  | "Vigente"
  | "En revisión"
  | "Borrador"
  | "Observada"
  | "En actualización"
  | "En aprobación"
  | "Vencida"
  | "Rechazada"
  | "Observado"
  | "En modificación"
  | "Vencido"
  | "No iniciado";

export interface IperMatrixItem {
  id: string;
  code: string;
  name: string;
  title?: string;
  workCenter: string;
  responsible: string;
  totalRecords: number | string;
  intolerableRisks: number | string;
  expiryText: string;
  lastReviewDate?: string;
  isExpired?: boolean;
  status: MatrixStatus;
  scope?: "work_center" | "area" | "process";
  workCenterId?: string;
  workCenterName?: string;
  areaId?: string;
  areaName?: string;
  processId?: string;
  processName?: string;
  description?: string;
  evaluations?: IperEvaluationRow[];
  acknowledgements?: import("@/types/irlAcknowledgements").IrlAcknowledgement[];
  /** Flujo de aprobación (migración 20261017). */
  versionMajor?: number;
  revision?: number;
  publishedAt?: string | null;
  expiresAt?: string | null;
  updatedAt?: string;
  /** Historial del flujo en modo local (sin base de datos). */
  localEvents?: IperMatrixEvent[];
}

export const INITIAL_MATRICES: IperMatrixItem[] = [
  {
    id: "1",
    code: "MA-001",
    name: "Operación de equipos pesados y movimiento de tierras",
    workCenter: "Planta Quilicura",
    responsible: "Ana Silva Catrileo",
    totalRecords: 85,
    intolerableRisks: 4,
    expiryText: "Vence en 150 días",
    status: "Vigente",
  },
  {
    id: "2",
    code: "MA-002",
    name: "Mina Roja - Sector Norte y Perforaciones",
    workCenter: "Mina Roja",
    responsible: "Carlos Mora Rocha",
    totalRecords: 142,
    intolerableRisks: 19,
    expiryText: "En evaluación",
    status: "En revisión",
  },
  {
    id: "3",
    code: "MA-003",
    name: "Mantenimiento e instalaciones eléctricas BT/MT",
    workCenter: "Taller central",
    responsible: "Ramiro Fuentes Rojas",
    totalRecords: 12,
    intolerableRisks: 0,
    expiryText: "Borrador preliminar",
    status: "Borrador",
  },
  {
    id: "4",
    code: "MA-004",
    name: "Bodega y manejo de sustancias químicas",
    workCenter: "Planta Quilicura",
    responsible: "Ramiro Fuentes Rojas",
    totalRecords: 28,
    intolerableRisks: 2,
    expiryText: "2 observaciones",
    status: "Observada",
  },
  {
    id: "5",
    code: "MA-005",
    name: "Trabajos en caliente, corte y soldadura estructural",
    workCenter: "Centro Lo Espejo",
    responsible: "Diego Morales Vera",
    totalRecords: 34,
    intolerableRisks: 3,
    expiryText: "Solicitud en curso",
    status: "En actualización",
  },
  {
    id: "6",
    code: "MA-006",
    name: "Excavaciones profundas, zanjas y entibaciones",
    workCenter: "Centro Lo Espejo",
    responsible: "Patricia Valenzuela",
    totalRecords: 45,
    intolerableRisks: 5,
    expiryText: "Pendiente de firma",
    status: "En aprobación",
  },
  {
    id: "7",
    code: "MA-007",
    name: "Operación de calderas y generación de vapor",
    workCenter: "Planta Renca",
    responsible: "Héctor Espinoza Soto",
    totalRecords: 22,
    intolerableRisks: 1,
    expiryText: "Vencida hace 5 días",
    isExpired: true,
    status: "Vencida",
  },
  {
    id: "8",
    code: "MA-008",
    name: "Transporte de personal y faenas nocturnas",
    workCenter: "Ruta Minera Central",
    responsible: "Camila Oyarzún",
    totalRecords: 18,
    intolerableRisks: 0,
    expiryText: "Rechazada por comité",
    isExpired: true,
    status: "Rechazada",
  },
];

/** Compara ids con y sin prefijo de organización. */
const sameMatrixId = (a: string, b: string) => a === b || (Boolean(a) && Boolean(b) && (a.endsWith(b) || b.endsWith(a)));

const ROLE_LABEL = { elaborar: "Elaborador", revisar: "Revisor", aprobar: "Aprobador" } as const;

type ViewMode = "grid" | "list" | "heatmap";
const VIEW_OPTIONS: { mode: ViewMode; label: string; Icon: IconType }[] = [
  { mode: "grid", label: "Vista de tarjetas", Icon: LuLayoutGrid },
  { mode: "list", label: "Vista de tabla", Icon: LuAlignLeft },
  { mode: "heatmap", label: "Mapa de calor", Icon: LuFlame },
];

const PUBLISHED: IperWorkflowStatus[] = ["Vigente", "Vencida", "En actualización"];

/** Matrices publicadas antes del flujo no tienen fecha de vencimiento: se usa su texto guardado. */
function matrixExpiry(m: IperMatrixItem, status: IperWorkflowStatus): { label: string; tone: ExpiryTone } {
  if (!m.expiresAt && PUBLISHED.includes(status) && m.expiryText) {
    return { label: m.expiryText, tone: status === "Vencida" ? "danger" : "neutral" };
  }
  return expiryInfo(status, m.expiresAt);
}

export default function IperMatrixView({
  onOpenAprVirtual,
  onNavigateToOrg,
  onNavigateToArtp,
}: {
  onOpenAprVirtual?: () => void;
  onNavigateToOrg?: () => void;
  onNavigateToArtp?: (taskName: string, matrixId: string) => void;
}) {
  const { preferences, configureMiperModule, currentUser } = useLifeOnPreferences();
  const { data: pendingArtpLinks = [] } = usePendingArtpIperLinks();

  const isMiperConfigured = preferences.moduleConfigurations?.miper?.configured ?? false;
  const currentMethodology = preferences.moduleConfigurations?.miper?.methodology || "dynamic5x5_vep";

  const orgId = currentUser?.orgId || "org_demo";
  const storageKey = `lifeon_iper_matrices_${orgId}`;

  const [viewMode, setViewMode] = useState<ViewMode>("grid");
  const [matrices, setMatrices] = useState<IperMatrixItem[]>(() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem(`lifeon_iper_matrices_${currentUser?.orgId || "org_demo"}`);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed) && parsed.length > 0) return parsed;
        }
      } catch (e) {}
    }
    return (!currentUser?.orgId || currentUser?.orgId === "org_demo") ? INITIAL_MATRICES : [];
  });

  /** Estado y copia local (localStorage) de las matrices, sin escribir en la nube. */
  const cacheMatrices = (newMatrices: IperMatrixItem[]) => {
    setMatrices(newMatrices);
    try {
      localStorage.setItem(storageKey, JSON.stringify(newMatrices));
      window.dispatchEvent(new CustomEvent("lifeon-iper-matrices-change", { detail: { orgId, matrices: newMatrices } }));
    } catch {}
  };

  const updateAndPersistMatrices = async (
    newMatrices: IperMatrixItem[],
    options?: { prioritizeMatrix?: IperMatrixItem; silentCloudError?: boolean }
  ): Promise<boolean> => {
    cacheMatrices(newMatrices);

    let cloudOk = false;
    if (options?.prioritizeMatrix) {
      cloudOk = await saveIperMatrixToSupabase(options.prioritizeMatrix, orgId);
    }
    if (!cloudOk) {
      cloudOk = await saveIperMatricesToSupabase(newMatrices, orgId);
    }

    if (!cloudOk && !options?.silentCloudError) {
      showToast(cloudPersistenceHint(isSupabaseConfigured()));
    } else if (cloudOk) {
      void queryClient.invalidateQueries({ queryKey: dashboardQueryKeys.iper(orgId) });
      void queryClient.invalidateQueries({ queryKey: dashboardQueryKeys.dashboardKpis(orgId) });
    }

    return cloudOk;
  };

  const [selectedMatrix, setSelectedMatrix] = useState<IperMatrixItem | null>(null);
  const [openWizardOnSelect, setOpenWizardOnSelect] = useState(false);

  const isDemo = !currentUser?.orgId || currentUser?.orgId === "org_demo";
  // Sincronizar al cambiar de usuario o montar
  useEffect(() => {
    let localData: IperMatrixItem[] | null = null;
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem(storageKey);
        if (saved) {
          const parsed = JSON.parse(saved);
          if (Array.isArray(parsed)) localData = parsed;
        }
      } catch (e) {}
    }

    const isOrgDemo = !orgId || orgId === "org_demo";

    if (localData && localData.length > 0) {
      setMatrices(localData);
    } else if (!isOrgDemo) {
      setMatrices([]);
    } else {
      setMatrices(INITIAL_MATRICES);
    }

    // Sincronizar con Supabase (fusionar; no borrar datos locales con remoto vacío)
    fetchIperMatricesFromSupabase(orgId).then((remote) => {
      if (remote === null) return;
      setMatrices((prev) => {
        const merged = mergeIperMatrixLists(prev, remote, orgId);
        if (typeof window !== "undefined") {
          try {
            localStorage.setItem(storageKey, JSON.stringify(merged));
          } catch (e) {}
        }
        return merged;
      });
    });
  }, [orgId, storageKey]);

  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<IperWorkflowStatus | "Todos">("Todos");

  // Modals and Active Dropdown State
  const { areas, workCenters } = useOrgStructure();
  const [isOrgStructureOpen, setIsOrgStructureOpen] = useState(false);
  const [isNewMatrixOpen, setIsNewMatrixOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);

  // Estados de Metodología y Bloqueo (Reqs 10-11)
  const [isMethodologyModalDismissed, setIsMethodologyModalDismissed] = useState(false);
  const [isMethodologyModalExplicitOpen, setIsMethodologyModalExplicitOpen] = useState(false);
  const [methodologyPromptMessage, setMethodologyPromptMessage] = useState<string | undefined>(undefined);

  const [isIrlEntryOpen, setIsIrlEntryOpen] = useState(false);
  const [irlDocumentState, setIrlDocumentState] = useState<{
    matrix: IperMatrixItem;
    initialPosition: string;
  } | null>(null);

  // Matrices en estado Vigente (Fuente exclusiva para IRL según Reqs 3-7)
  const vigentesMatrices = useMemo(
    () => matrices.filter((m) => m.status === "Vigente"),
    [matrices]
  );

  // Consolidación de IRL por Cargo EXCLUSIVAMENTE a partir de Matrices Vigentes y sus Evaluaciones Reales
  const irlCargosData = useMemo(() => {
    if (vigentesMatrices.length === 0) return [];

    const cargoMap = new Map<
      string,
      {
        cargo: string;
        area: string;
        matrices: IperMatrixItem[];
        lastUpdate: string;
        status: "Actualizado" | "Pendiente";
        risks: {
          task: string;
          hazard: string;
          riskEvent: string;
          controls: string;
          matrixCode: string;
          matrixName: string;
          area: string;
        }[];
      }
    >();

    vigentesMatrices.forEach((mat) => {
      const evals = mat.evaluations || (mat as any).hazards || [];
      evals.forEach((ev: IperEvaluationRow) => {
        const rawCargo = ev.cargo;
        if (!rawCargo || typeof rawCargo !== "string" || !rawCargo.trim()) return;

        // Si vienen múltiples cargos asociados (separados por coma, punto y coma o barra)
        const cargosList = rawCargo
          .split(/[,/;•]/)
          .map((c) => c.trim())
          .filter(Boolean);

        cargosList.forEach((cargoName) => {
          const key = cargoName.toLowerCase();
          const existing = cargoMap.get(key);

          const riskItem = {
            task: ev.task || "Tarea no especificada",
            hazard: ev.hazard || "Peligro no especificado",
            riskEvent: ev.riskEvent || "Riesgo no especificado",
            controls: ev.controls || "Medidas de control según procedimiento",
            matrixCode: mat.code,
            matrixName: mat.name || mat.title || "Matriz IPER",
            area: ev.area || mat.areaName || (mat as any).area || "Operaciones",
          };

          if (!existing) {
            cargoMap.set(key, {
              cargo: cargoName,
              area: ev.area || mat.areaName || (mat as any).area || "Operaciones",
              matrices: [mat],
              lastUpdate: mat.lastReviewDate || (mat as any).lastReview || "Reciente",
              status: "Actualizado",
              risks: [riskItem],
            });
          } else {
            if (!existing.matrices.some((m) => m.id === mat.id)) {
              existing.matrices.push(mat);
            }
            // Consolidar riesgos evitando duplicados exactos (mismo peligro + evento + tarea)
            const isDuplicate = existing.risks.some(
              (r) =>
                r.hazard.toLowerCase() === riskItem.hazard.toLowerCase() &&
                r.riskEvent.toLowerCase() === riskItem.riskEvent.toLowerCase() &&
                r.task.toLowerCase() === riskItem.task.toLowerCase()
            );
            if (!isDuplicate) {
              existing.risks.push(riskItem);
            }
          }
        });
      });
    });

    return Array.from(cargoMap.values()).sort((a, b) => a.cargo.localeCompare(b.cargo));
  }, [vigentesMatrices]);

  const irlMetrics = useMemo(() => {
    const total = irlCargosData.length;
    const updated = irlCargosData.filter((i) => i.status === "Actualizado").length;
    const pending = total - updated;
    const latestDate = vigentesMatrices.length > 0 ? (vigentesMatrices[0].lastReviewDate || "Hoy") : "Sin matrices vigentes";

    return { total, updated, pending, latestDate };
  }, [irlCargosData, vigentesMatrices]);

  // Apertura controlada de creación de matrices (Req 11)
  const handleOpenNewMatrix = () => {
    if (!isMiperConfigured) {
      setMethodologyPromptMessage(
        "Antes de crear tu primera Matriz IPER debes definir cómo evaluará los riesgos tu organización."
      );
      setIsMethodologyModalExplicitOpen(true);
      return;
    }
    if (areas.length === 0) {
      if (onNavigateToOrg) onNavigateToOrg();
      return;
    }
    setIsNewMatrixOpen(true);
  };

  // New Matrix Form State (Jerárquica según Reqs 9-14)
  const [matrixScope, setMatrixScope] = useState<"work_center" | "area" | "process">("work_center");
  const [selectedWorkCenterId, setSelectedWorkCenterId] = useState("");
  const [selectedAreaId, setSelectedAreaId] = useState("");
  const [selectedProcessId, setSelectedProcessId] = useState("");
  const [newCode, setNewCode] = useState("");
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newResponsible, setNewResponsible] = useState(currentUser?.name || "Prevencionista de Riesgos");
  const [isCustomName, setIsCustomName] = useState(false);

  // Import State (Req 8)
  const [importFile, setImportFile] = useState<File | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importErrorsList, setImportErrorsList] = useState<string[]>([]);
  const [isProcessingImport, setIsProcessingImport] = useState(false);

  // Auto-selección y dependencias de selectores para nueva matriz
  useEffect(() => {
    if (workCenters.length > 0 && !selectedWorkCenterId) {
      setSelectedWorkCenterId(workCenters[0].id);
    }
  }, [workCenters, selectedWorkCenterId]);

  useEffect(() => {
    const availableAreas = areas.filter(
      (a) => !a.workCenterId || a.workCenterId === selectedWorkCenterId
    );
    if (availableAreas.length > 0) {
      if (!availableAreas.some((a) => a.id === selectedAreaId)) {
        setSelectedAreaId(availableAreas[0].id);
      }
    } else if (areas.length > 0) {
      setSelectedAreaId(areas[0].id);
    } else {
      setSelectedAreaId("");
    }
  }, [selectedWorkCenterId, areas, selectedAreaId]);

  useEffect(() => {
    const currentArea = areas.find((a) => a.id === selectedAreaId);
    const availableProcs = (currentArea?.processes || []).filter((p) => p.status !== "Inactivo");
    if (availableProcs.length > 0) {
      if (!availableProcs.some((p) => p.id === selectedProcessId)) {
        setSelectedProcessId("");
      }
    } else {
      setSelectedProcessId("");
    }
  }, [selectedAreaId, areas, selectedProcessId]);

  const currentWcObj = workCenters.find((w) => w.id === selectedWorkCenterId) || (workCenters.length > 0 ? workCenters[0] : null);
  const currentAreaObj = areas.find((a) => a.id === selectedAreaId) || (areas.length > 0 ? areas[0] : null);
  const currentProcObj = currentAreaObj?.processes?.find((p) => p.id === selectedProcessId) || (currentAreaObj?.processes && currentAreaObj.processes.length > 0 ? currentAreaObj.processes[0] : null);

  const currentWcName = currentWcObj?.name || preferences.organizationName || "Centro de Trabajo Principal";
  const currentAreaName = currentAreaObj?.name || "Área Operativa";
  const currentProcName = currentProcObj?.name || "Proceso Operativo";

  // Nombres sugeridos que SIEMPRE comienzan con "Matriz de..."
  const suggestedNames = useMemo(() => {
    if (matrixScope === "work_center") {
      return [
        `Matriz de Riesgos ${currentWcName}`,
        `Matriz de Gestión de Riesgos ${currentWcName}`,
        `Matriz de ${currentWcName}`,
      ];
    }
    if (matrixScope === "area") {
      return [
        `Matriz de Riesgos Área ${currentAreaName}`,
        `Matriz de ${currentAreaName} - ${currentWcName}`,
        `Matriz de Gestión de Riesgos Área ${currentAreaName}`,
      ];
    }
    return [
      `Matriz de Riesgos ${currentProcName}`,
      `Matriz de ${currentProcName} - ${currentAreaName}`,
      `Matriz de Gestión de Riesgos Proceso ${currentProcName}`,
    ];
  }, [matrixScope, currentWcName, currentAreaName, currentProcName]);

  const [toast, setToast] = useState<ToastState>(null);
  const showToast = (message: string, tone: "success" | "error" = "success") => setToast({ tone, message });

  // Flujo de aprobación: la base de datos es la autoridad salvo en modo local/demo.
  const workflowRemote = isIperWorkflowRemote(orgId);
  const roles = useIperWorkflowRoles(orgId) ?? NO_IPER_ROLES;
  const runTransition = useIperTransition(orgId);
  const [pending, setPending] = useState<{ id: string; action: IperWorkflowAction } | null>(null);
  const [busy, setBusy] = useState(false);
  const [commentView, setCommentView] = useState<{ id: string; action: CommentAction } | null>(null);
  const [historyId, setHistoryId] = useState<string | null>(null);
  const [editing, setEditing] = useState<IperMatrixItem | null>(null);
  const [toDelete, setToDelete] = useState<IperMatrixItem | null>(null);

  const statusOf = (m: IperMatrixItem) => displayStatus(m.status, m.expiresAt);
  const findMatrix = (id: string | undefined) => (id ? matrices.find((m) => m.id === id) : undefined);

  const commentMatrix = findMatrix(commentView?.id);
  const commentEvents = useIperMatrixEvents(
    workflowRemote && commentMatrix ? scopedIperMatrixId(commentMatrix.id, orgId) : null
  );
  const commentReady = commentView && commentMatrix && (!workflowRemote || !commentEvents.isLoading);
  const shownComment: IperMatrixEvent | null = commentReady
    ? ((workflowRemote ? commentEvents.data : commentMatrix.localEvents)?.find((e) => e.action === commentView.action) ?? {
        id: "sin-registro",
        action: commentView.action,
        fromStatus: null,
        toStatus: statusOf(commentMatrix),
        versionLabel: "",
        comment: "No hay un comentario registrado para este estado.",
        attachments: [],
        actorName: "—",
        actorRole: null,
        createdAt: "",
      })
    : null;

  const runWorkflow = async (id: string, action: IperWorkflowAction, comment: string | null, files: File[]): Promise<boolean> => {
    const m = findMatrix(id);
    if (!m) return false;
    const status = statusOf(m);
    let patch: Partial<IperMatrixItem>;
    if (workflowRemote) {
      const res = await runTransition(scopedIperMatrixId(m.id, orgId), action, comment, files);
      if (!res.ok) {
        showToast(workflowErrorMessage(res.error), "error");
        return false;
      }
      patch = {
        status: res.status,
        versionMajor: res.versionMajor,
        revision: res.revision,
        publishedAt: res.publishedAt,
        expiresAt: res.expiresAt,
      };
    } else {
      const now = new Date();
      const next = applyTransition(
        { status, versionMajor: m.versionMajor ?? 0, revision: m.revision ?? 0, publishedAt: m.publishedAt, expiresAt: m.expiresAt },
        action,
        now
      );
      if (!next) {
        showToast(workflowErrorMessage("estado_invalido"), "error");
        return false;
      }
      const permission = ACTION_RULES[action].permission;
      const event: IperMatrixEvent = {
        id: `ev-${now.getTime()}`,
        action,
        fromStatus: status,
        toStatus: next.status,
        versionLabel: versionLabel(next.status, next.versionMajor, next.revision),
        comment,
        // shortcut: en modo local los adjuntos quedan solo como nombre (no hay almacenamiento).
        attachments: files.map((f) => ({ name: f.name, path: "", size: f.size })),
        actorName: currentUser?.name || "Usuario",
        actorRole: permission === "cualquiera" ? null : ROLE_LABEL[permission],
        createdAt: now.toISOString(),
      };
      patch = { ...next, localEvents: [event, ...(m.localEvents ?? [])] };
    }
    if (action === "aprobar") patch.lastReviewDate = new Date().toISOString().slice(0, 10);

    const updated = matrices.map((x) => (x.id === m.id ? { ...x, ...patch } : x));
    if (workflowRemote) {
      cacheMatrices(updated);
      void queryClient.invalidateQueries({ queryKey: dashboardQueryKeys.iper(orgId) });
      void queryClient.invalidateQueries({ queryKey: dashboardQueryKeys.dashboardKpis(orgId) });
    } else {
      await updateAndPersistMatrices(updated, { silentCloudError: true });
    }
    showToast(SUCCESS_TOAST[action]);
    return true;
  };

  const confirmPending = async () => {
    if (!pending) return;
    setBusy(true);
    await runWorkflow(pending.id, pending.action, null, []);
    setBusy(false);
    setPending(null);
  };

  const handleCopyLink = (mat: IperMatrixItem) => {
    const url = `${window.location.origin}/dashboard?matrix=${encodeURIComponent(mat.code)}`;
    navigator.clipboard
      .writeText(url)
      .then(() => showToast(`Enlace de ${mat.code} copiado al portapapeles`))
      .catch(() => showToast("No pudimos copiar el enlace. Por favor vuelve a intentarlo", "error"));
  };

  const handleSaveEditData = (values: MatrixDataValues) => {
    if (!editing) return;
    const updated = matrices.map((m) =>
      sameMatrixId(m.id, editing.id)
        ? {
            ...m,
            code: values.code,
            name: values.name,
            title: values.name,
            workCenter: values.workCenter,
            workCenterName: values.workCenter,
            responsible: values.responsible,
            updatedAt: new Date().toISOString(),
          }
        : m
    );
    void updateAndPersistMatrices(updated);
    setEditing(null);
    showToast(`Datos de la matriz ${values.code} actualizados`);
  };

  const handleConfirmDelete = () => {
    if (!toDelete) return;
    void updateAndPersistMatrices(matrices.filter((m) => !sameMatrixId(m.id, toDelete.id)));
    void deleteIperMatrixFromSupabase(toDelete.id, orgId);
    showToast(`Matriz ${toDelete.code} eliminada`);
    if (selectedMatrix && sameMatrixId(selectedMatrix.id, toDelete.id)) setSelectedMatrix(null);
    if (historyId && sameMatrixId(historyId, toDelete.id)) setHistoryId(null);
    setToDelete(null);
  };

  const openMatrix = (m: IperMatrixItem) => {
    setSelectedMatrix(m);
    setOpenWizardOnSelect(false);
  };

  const menuFor = (m: IperMatrixItem, status: IperWorkflowStatus) =>
    buildMatrixMenu(status, roles, {
      open: () => openMatrix(m),
      edit: () => setEditing(m),
      exportXlsx: () => downloadIperMatrixXlsx(m, status, versionLabel(status, m.versionMajor ?? 0, m.revision ?? 0)),
      history: () => setHistoryId(m.id),
      copyLink: () => handleCopyLink(m),
      remove: () => setToDelete(m),
      run: (action) => setPending({ id: m.id, action }),
      viewComment: () => {
        const viewable = VIEWABLE_COMMENT[status];
        if (viewable) setCommentView({ id: m.id, action: viewable.action });
      },
    });

  const handleCreateMatrix = (e?: React.FormEvent, compileImmediately = false) => {
    if (e) e.preventDefault();
    const finalName = newName.trim() || suggestedNames[0] || "Matriz de Riesgos";

    const newItem: IperMatrixItem = {
      id: `m-${Date.now()}`,
      code: newCode.trim() || `MA-00${matrices.length + 1}`,
      name: finalName,
      scope: matrixScope,
      workCenterId: selectedWorkCenterId || undefined,
      workCenter: currentWcName,
      workCenterName: currentWcName,
      areaId: matrixScope !== "work_center" ? (selectedAreaId || undefined) : undefined,
      areaName: matrixScope !== "work_center" ? currentAreaName : undefined,
      processId: matrixScope === "process" ? (selectedProcessId || undefined) : undefined,
      processName: matrixScope === "process" ? currentProcName : undefined,
      description: newDescription.trim() || undefined,
      responsible: newResponsible || "Prevencionista de Riesgos",
      totalRecords: 0,
      intolerableRisks: 0,
      expiryText: "Vencimiento: -",
      status: "Borrador",
    };

    updateAndPersistMatrices([newItem, ...matrices]);
    setIsNewMatrixOpen(false);
    setNewName("");
    setNewCode("");
    setNewDescription("");
    setIsCustomName(false);
    showToast(`Matriz ${newItem.code} creada como Borrador.`);

    if (compileImmediately) {
      setSelectedMatrix(newItem);
      setOpenWizardOnSelect(true);
    }
  };

  // Descarga de Plantilla Oficial de Matriz IPER (2 hojas: INSTRUCCIONES y MATRIZ con branding LifeOn)
  // Descarga de Plantilla Oficial de Matriz IPER (2 hojas: INSTRUCCIONES y MATRIZ con branding LifeOn)
  const downloadIperTemplateXlsx = () => {
    const wb = XLSX.utils.book_new();

    // HOJA 1: INSTRUCCIONES
    const wsInstructions = createThemedInstructionsSheet({
      title: "PLANTILLA OFICIAL DE MATRIZ IPER (DS 44 / GESTIÓN DE RIESGOS)",
      subtitle: "Estructura formal para la identificación de peligros, evaluación de riesgos iniciales/residuales y medidas de control.",
      legendNotes: [
        "La hoja 'INSTRUCCIONES' es solo informativa y no es leída durante la importación.",
        "La hoja 'MATRIZ' es la ÚNICA hoja procesada para cargar los riesgos.",
        "Zona Superior de Metadatos: Es OBLIGATORIO indicar el 'Nombre de la Matriz' en la zona superior de la hoja 'MATRIZ'.",
        "Los valores de Probabilidad y Consecuencia deben ser números entre 1 y 5 (o 1 y 3 según metodología VEP).",
      ],
      sections: [
        {
          title: "1. METADATOS PRINCIPALES DE LA MATRIZ",
          items: [
            "Nombre de la Matriz: Campo OBLIGATORIO en la zona superior de la hoja 'MATRIZ'. Define el nombre formal con el que se registrará la matriz.",
            "Tipo de Matriz, Centro de Trabajo, Área, Proceso y Código: Campos opcionales para caracterizar el alcance organizacional.",
          ],
        },
        {
          title: "2. RELACIÓN CON ESTRUCTURA ORGANIZACIONAL",
          items: [
            "Centro de Trabajo: Debe corresponder a una sede u obra registrada en tu organización.",
            "Área: Área operativa donde se ejecuta la labor evaluada.",
            "Proceso: Proceso de trabajo al que pertenece la tarea.",
            "Cargo: Cargo ocupacional expuesto al peligro identificado (indispensable para generación automática de IRL).",
          ],
        },
        {
          title: "3. EVALUACIÓN DE RIESGOS",
          items: [
            "Probabilidad Inicial: Estimación de ocurrencia antes de controles (1 a 5).",
            "Consecuencia Inicial: Severidad de las posibles lesiones o pérdidas (1 a 5).",
            "Medidas de Control Existentes: Controles de ingeniería, administrativos o EPP en terreno.",
            "Probabilidad y Consecuencia Residual: Reevaluación tras la aplicación de controles adicionales.",
          ],
        },
        {
          title: "4. RECOMENDACIONES DE LLENADO",
          items: [
            "No modifique los nombres ni el orden de las columnas de la tabla.",
            "Puede completar tantas filas como tareas y riesgos tenga su proceso.",
          ],
        },
      ],
    });

    // HOJA 2: MATRIZ
    const wsMatriz = createThemedDataSheet({
      sheetTitle: "MATRIZ IPER",
      metadata: [
        { label: "Nombre de la Matriz", value: "Matriz de Identificación de Peligros y Evaluación de Riesgos - Operaciones", mandatory: true },
        { label: "Tipo de Matriz", value: "Por Proceso", mandatory: false },
        { label: "Centro de Trabajo", value: "Obra Hospital Talca", mandatory: false },
        { label: "Área", value: "Construcción", mandatory: false },
        { label: "Proceso", value: "Montaje estructural", mandatory: false },
        { label: "Código", value: "MA-IMP-01", mandatory: false },
        { label: "Descripción", value: "Evaluación integral de tareas críticas de montaje", mandatory: false },
      ],
      columns: [
        { header: "Centro de Trabajo", key: "workCenter", mandatory: true, width: 26 },
        { header: "Área", key: "area", mandatory: true, width: 22 },
        { header: "Proceso", key: "process", mandatory: true, width: 26 },
        { header: "Subproceso", key: "subprocess", mandatory: false, width: 20 },
        { header: "Tarea", key: "task", mandatory: true, width: 38 },
        { header: "Cargo", key: "cargo", mandatory: true, width: 24 },
        { header: "Rutinaria", key: "routine", mandatory: false, width: 14 },
        { header: "Peligro / Factor de Riesgo", key: "hazard", mandatory: true, width: 38 },
        { header: "Riesgo / Evento No Deseado", key: "risk", mandatory: true, width: 38 },
        { header: "Medidas de Control Existentes", key: "controls", mandatory: true, width: 45 },
        { header: "Probabilidad Inicial", key: "initProb", mandatory: true, width: 20 },
        { header: "Consecuencia Inicial", key: "initCons", mandatory: true, width: 20 },
        { header: "Medidas de Control Adicionales", key: "addControls", mandatory: false, width: 45 },
        { header: "Probabilidad Residual", key: "resProb", mandatory: false, width: 20 },
        { header: "Consecuencia Residual", key: "resCons", mandatory: false, width: 20 },
      ],
      data: [
        {
          workCenter: "Obra Hospital Talca",
          area: "Construcción",
          process: "Montaje estructural",
          subprocess: "Montaje de vigas",
          task: "Instalación y fijación de vigas metálicas en altura",
          cargo: "Montador Estructural",
          routine: "S",
          hazard: "Trabajo sobre plataforma en altura física > 1.80m",
          risk: "Caída a distinto nivel con politraumatismo grave o fatal",
          controls: "Uso de arnés SPDC con doble cabo de vida, línea de vida certificada e inspección previa",
          initProb: 4,
          initCons: 4,
          addControls: "Red perimetral anticaídas y supervisión permanente por rigger",
          resProb: 2,
          resCons: 2,
        },
      ],
    });

    XLSX.utils.book_append_sheet(wb, wsInstructions, "INSTRUCCIONES");
    XLSX.utils.book_append_sheet(wb, wsMatriz, "MATRIZ");

    XLSX.writeFile(wb, "Plantilla_Matriz_IPER_LifeOn.xlsx");
  };

  // Procesamiento de importación de Matriz IPER (Req 8 - Transaccional con fila por fila)
  const handleProcessIperImport = () => {
    if (!importFile) {
      setImportError("Por favor selecciona un archivo .xlsx para procesar.");
      setImportErrorsList([]);
      return;
    }
    setIsProcessingImport(true);
    setImportError(null);
    setImportErrorsList([]);

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: "array" });

        // Buscar hoja MATRIZ
        const sheetName =
          workbook.SheetNames.find((s) => s.trim().toUpperCase() === "MATRIZ") ||
          workbook.SheetNames.find((s) => s.trim().toUpperCase() !== "INSTRUCCIONES") ||
          workbook.SheetNames[0];

        if (!sheetName) {
          setImportError("El archivo no contiene hojas con datos.");
          setIsProcessingImport(false);
          return;
        }

        const ws = workbook.Sheets[sheetName];
        const parsed = parseIperWorkbookWithMetadata(ws);
        const rawRows = parsed.rows;
        const parsedMatrixName = parsed.matrixName ? parsed.matrixName.trim() : "";

        // Validación estricta del Nombre de la Matriz (Reqs 1 y 2)
        if (!parsedMatrixName) {
          setImportError("Debes indicar el nombre de la Matriz.");
          setImportErrorsList([
            "Debes indicar el nombre de la Matriz.",
            "Completa la casilla 'Nombre de la Matriz' en la zona superior de metadatos o agrega la columna 'Nombre de la Matriz'."
          ]);
          setIsProcessingImport(false);
          return;
        }

        if (rawRows.length === 0) {
          setImportError("La hoja 'MATRIZ' no contiene registros válidos para importar.");
          setIsProcessingImport(false);
          return;
        }

        // VALIDACIÓN TRANSACCIONAL DE TODAS LAS FILAS
        const errors: string[] = [];
        const validRowsData: IperEvaluationRow[] = [];

        rawRows.forEach((row: any, idx: number) => {
          const rowNum = idx + 2; // Fila real en Excel

          const wcVal = (row["centro de trabajo"] || row["centro"] || row["workcenter"] || parsed.workCenter || currentWcName || "").toString().trim();
          const areaVal = (row["area"] || row["área"] || parsed.area || "Operaciones").toString().trim();
          const procVal = (row["proceso"] || row["process"] || parsed.process || "").toString().trim();
          const taskVal = (row["tarea"] || row["task"] || "").toString().trim();
          const cargoVal = (row["cargo"] || row["puesto"] || row["jobposition"] || "").toString().trim();
          const hazardVal = (row["peligro / factor de riesgo"] || row["peligro"] || row["hazard"] || row["factor de riesgo"] || "").toString().trim();
          const riskVal = (row["riesgo / evento no deseado"] || row["riesgo"] || row["risk"] || row["evento no deseado"] || "").toString().trim();
          const controlsVal = (row["medidas de control existentes"] || row["medidas de control"] || row["controles"] || row["controls"] || "").toString().trim();
          const addControlsVal = (row["medidas de control adicionales"] || row["controles adicionales"] || row["addcontrols"] || "").toString().trim();

          const rawInitProb = row["probabilidad inicial"] ?? row["probabilidad"] ?? row["initprob"];
          const rawInitCons = row["consecuencia inicial"] ?? row["consecuencia"] ?? row["severidad inicial"] ?? row["initcons"];
          const initProb = Number(rawInitProb);
          const initCons = Number(rawInitCons);

          const rawResProb = row["probabilidad residual"] ?? row["resprob"];
          const rawResCons = row["consecuencia residual"] ?? row["rescons"];

          if (!wcVal) errors.push(`Fila ${rowNum}: Falta el 'Centro de Trabajo'.`);
          if (!areaVal) errors.push(`Fila ${rowNum}: Falta el 'Área'.`);
          if (!procVal) errors.push(`Fila ${rowNum}: Falta el 'Proceso'.`);
          if (!taskVal) errors.push(`Fila ${rowNum}: Falta la 'Tarea'.`);
          if (!cargoVal) errors.push(`Fila ${rowNum}: Falta el 'Cargo'.`);
          if (!hazardVal) errors.push(`Fila ${rowNum}: Falta el 'Peligro / Factor de Riesgo'.`);
          if (!riskVal) errors.push(`Fila ${rowNum}: Falta el 'Riesgo / Evento No Deseado'.`);
          if (!controlsVal) errors.push(`Fila ${rowNum}: Falta 'Medidas de Control Existentes'.`);

          if (isNaN(initProb) || initProb < 1 || initProb > 5) {
            errors.push(`Fila ${rowNum}: 'Probabilidad Inicial' (${rawInitProb ?? "vacía"}) debe ser un número entero entre 1 y 5.`);
          }
          if (isNaN(initCons) || initCons < 1 || initCons > 5) {
            errors.push(`Fila ${rowNum}: 'Consecuencia Inicial' (${rawInitCons ?? "vacía"}) debe ser un número entero entre 1 y 5.`);
          }

          let resProb = rawResProb !== undefined && rawResProb !== null && rawResProb !== "" ? Number(rawResProb) : Math.max(1, Math.floor((initProb || 2) / 2));
          let resCons = rawResCons !== undefined && rawResCons !== null && rawResCons !== "" ? Number(rawResCons) : Math.max(1, Math.floor((initCons || 2) / 2));

          if (rawResProb !== undefined && rawResProb !== null && rawResProb !== "") {
            if (isNaN(resProb) || resProb < 1 || resProb > 5) {
              errors.push(`Fila ${rowNum}: 'Probabilidad Residual' debe ser un número entre 1 y 5.`);
            }
          }
          if (rawResCons !== undefined && rawResCons !== null && rawResCons !== "") {
            if (isNaN(resCons) || resCons < 1 || resCons > 5) {
              errors.push(`Fila ${rowNum}: 'Consecuencia Residual' debe ser un número entre 1 y 5.`);
            }
          }

          const initScore = (isNaN(initProb) ? 1 : initProb) * (isNaN(initCons) ? 1 : initCons);
          const resScore = resProb * resCons;

          if (resScore > initScore) {
            errors.push(`Fila ${rowNum}: El riesgo residual (${resScore}) no puede superar al riesgo inicial (${initScore}).`);
          }

          if (errors.length === 0) {
            const initialLevel: "Crítico" | "Alto" | "Medio" | "Bajo" =
              initScore >= 16 ? "Crítico" : initScore >= 10 ? "Alto" : initScore >= 5 ? "Medio" : "Bajo";
            const residualLevel: "Crítico" | "Alto" | "Medio" | "Bajo" =
              resScore >= 16 ? "Crítico" : resScore >= 10 ? "Alto" : resScore >= 5 ? "Medio" : "Bajo";

            validRowsData.push({
              id: `EV-${String(idx + 1).padStart(2, "0")}`,
              process: procVal,
              task: taskVal,
              hazard: hazardVal,
              riskEvent: riskVal,
              probInitial: initProb,
              sevInitial: initCons,
              riskInitial: initScore,
              initialLevel,
              controls: addControlsVal ? `${controlsVal} • Control adicional: ${addControlsVal}` : controlsVal,
              probResidual: resProb,
              sevResidual: resCons,
              riskResidual: resScore,
              residualLevel,
              controlStatus: "Implementado",
              responsible: newResponsible || "Prevencionista de Riesgos",
              cargo: cargoVal,
              area: areaVal,
              workCenter: wcVal,
            });
          }
        });

        // Si hay errores, NO SE CREA LA MATRIZ (Transaccional)
        if (errors.length > 0) {
          setImportErrorsList(errors);
          setImportError(`Se detectaron ${errors.length} inconsistencias en la planilla. Corrige el archivo para reintentar.`);
          setIsProcessingImport(false);
          return;
        }

        const firstRow = rawRows[0];
        const workCenterVal = (parsed.workCenter || firstRow["centro de trabajo"] || firstRow["centro"] || currentWcName || "Centro Principal").toString().trim();
        const areaVal = (parsed.area || firstRow["area"] || "Operaciones").toString().trim();
        const processVal = (parsed.process || firstRow["proceso"] || "Proceso Operativo").toString().trim();

        const newMatrixCode = parsed.code || `MA-IMP-${Date.now().toString().slice(-4)}`;
        const importedMatrix: IperMatrixItem = {
          id: `m-imp-${Date.now()}`,
          code: newMatrixCode,
          name: parsedMatrixName,
          title: parsedMatrixName,
          scope: (parsed.matrixType as any) || "process",
          workCenter: workCenterVal,
          workCenterName: workCenterVal,
          areaName: areaVal,
          processName: processVal,
          responsible: newResponsible || "Prevencionista de Riesgos",
          totalRecords: validRowsData.length,
          intolerableRisks: validRowsData.filter((e) => e.initialLevel === "Crítico").length,
          expiryText: "Vencimiento: 1 año",
          status: "Borrador",
          evaluations: validRowsData,
        };

        const updatedList = [importedMatrix, ...matrices];
        const cloudOk = await updateAndPersistMatrices(updatedList, {
          prioritizeMatrix: importedMatrix,
          silentCloudError: true,
        });
        const verifiedInCloud =
          cloudOk &&
          (isDemo || (await iperMatrixExistsInSupabase(importedMatrix.id, orgId)));
        const persisted = verifiedInCloud || isDemo;

        setIsImportOpen(false);
        setImportFile(null);
        setImportError(null);
        setImportErrorsList([]);
        setIsProcessingImport(false);
        if (persisted) {
          showToast(
            `Matriz '${parsedMatrixName}' importada con éxito: ${validRowsData.length} evaluaciones cargadas en estado Borrador.`
          );
        } else {
          showToast(
            `Matriz '${parsedMatrixName}' importada en este navegador (${validRowsData.length} evaluaciones). ${cloudPersistenceHint(isSupabaseConfigured())}`
          );
        }
      } catch (err: any) {
        console.error("Error importando matriz:", err);
        setImportError("Error al interpretar la planilla Excel: " + (err.message || "Formato incompatible."));
        setIsProcessingImport(false);
      }
    };
    reader.onerror = () => {
      setImportError("No fue posible leer el archivo.");
      setIsProcessingImport(false);
    };
    reader.readAsArrayBuffer(importFile);
  };

  const toastNode = <PlanningToast toast={toast} onClose={() => setToast(null)} />;
  const pendingMatrix = findMatrix(pending?.id);
  const dialogsNode = (
    <>
      <WorkflowConfirmDialog
        action={pending && !isCommentAction(pending.action) ? pending.action : null}
        busy={busy}
        onConfirm={() => void confirmPending()}
        onCancel={() => setPending(null)}
      />
      {pending && pendingMatrix && isCommentAction(pending.action) && (
        <WorkflowCommentModal
          action={pending.action}
          onClose={() => setPending(null)}
          onSubmit={(comment, files) => runWorkflow(pending.id, pending.action, comment, files)}
        />
      )}
      {shownComment && (
        <WorkflowEventModal
          event={shownComment}
          onClose={() => setCommentView(null)}
          getUrl={getIperEvidenceUrl}
          onDownloadError={() => showToast("No pudimos descargar el archivo. Por favor vuelve a intentarlo", "error")}
        />
      )}
      {editing && (
        <EditMatrixModal
          initial={{ code: editing.code, name: editing.name, workCenter: editing.workCenter, responsible: editing.responsible }}
          onClose={() => setEditing(null)}
          onSave={handleSaveEditData}
        />
      )}
      <ConfirmDialog
        open={Boolean(toDelete)}
        title="¿Eliminar matriz?"
        description={`Se eliminará la matriz ${toDelete?.code ?? ""} con todos sus registros. Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        tone="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setToDelete(null)}
      />
    </>
  );

  const historyMatrix = findMatrix(historyId ?? undefined);
  if (historyMatrix) {
    const status = statusOf(historyMatrix);
    return (
      <>
        <MatrixHistoryPage
          matrixName={historyMatrix.name || historyMatrix.title || "Matriz IPER"}
          matrixCode={historyMatrix.code}
          status={status}
          versionMajor={historyMatrix.versionMajor ?? 0}
          revision={historyMatrix.revision ?? 0}
          expiresAt={historyMatrix.expiresAt}
          dbMatrixId={workflowRemote ? scopedIperMatrixId(historyMatrix.id, orgId) : null}
          localEvents={historyMatrix.localEvents ?? []}
          onBackToList={() => {
            setHistoryId(null);
            setSelectedMatrix(null);
          }}
          onOpenMatrix={() => {
            setHistoryId(null);
            openMatrix(historyMatrix);
          }}
          onDownloadError={() => showToast("No pudimos descargar el archivo. Por favor vuelve a intentarlo", "error")}
        />
        {toastNode}
        {dialogsNode}
      </>
    );
  }

  // Si hay una matriz seleccionada, mostrar la vista detallada de inspección y edición
  // La copia seleccionada queda vieja tras un paso del flujo: se lee la versión vigente de la lista.
  const detailMatrix = selectedMatrix ? (findMatrix(selectedMatrix.id) ?? selectedMatrix) : null;
  if (detailMatrix) {
    const status = statusOf(detailMatrix);
    const version = versionLabel(status, detailMatrix.versionMajor ?? 0, detailMatrix.revision ?? 0);
    return (
      <>
        <IperMatrixDetailView
          key={detailMatrix.id}
          matrix={detailMatrix}
          status={status}
          versionText={version}
          expiry={matrixExpiry(detailMatrix, status)}
          workflowActions={headerActions(status, roles)}
          onRunAction={(action) => setPending({ id: detailMatrix.id, action })}
          menu={menuFor(detailMatrix, status).filter((item) => item.label !== "Ir a la matriz")}
          onEditData={() => setEditing(detailMatrix)}
          onExport={() => downloadIperMatrixXlsx(detailMatrix, status, version)}
          initialOpenWizard={openWizardOnSelect}
          onBack={() => {
            setSelectedMatrix(null);
            setOpenWizardOnSelect(false);
          }}
          onUpdateMatrix={(updated) => {
            const updatedList = matrices.map((m) => (sameMatrixId(m.id, updated.id) ? updated : m));
            updateAndPersistMatrices(updatedList);
            setSelectedMatrix(updated);
            showToast(`Matriz '${updated.name}' guardada correctamente.`);
          }}
          onOpenAprVirtual={onOpenAprVirtual}
          onCreateArtpFromTask={
            onNavigateToArtp ? (taskName) => onNavigateToArtp(taskName, detailMatrix.id) : undefined
          }
        />
        {toastNode}
        {dialogsNode}
      </>
    );
  }

  const query = searchQuery.trim().toLowerCase();
  const listed = matrices.map((m) => ({ m, status: statusOf(m) }));
  const visible = listed.filter(
    ({ m, status }) =>
      (statusFilter === "Todos" || status === statusFilter) &&
      [m.name, m.title, m.code, m.workCenter, m.responsible, m.areaName].some((v) => v?.toLowerCase().includes(query))
  );
  const rows: MatrixListRow[] = visible.map(({ m, status }) => ({
    id: m.id,
    code: m.code,
    name: m.name || m.title || "Matriz IPER",
    workCenter: m.workCenter,
    responsible: m.responsible,
    records: status === "No iniciado" ? "-" : (m.evaluations?.length ?? m.totalRecords ?? "-"),
    intolerable: status === "No iniciado" ? "-" : (m.intolerableRisks ?? "-"),
    status,
    expiry: matrixExpiry(m, status),
    menu: menuFor(m, status),
  }));
  const heatmapPoints: HeatmapPoint[] = visible.flatMap(({ m }) =>
    (m.evaluations ?? [])
      .filter((ev) => ev.probResidual && ev.sevResidual)
      .map((ev) => ({
        id: `${m.id}-${ev.id}`,
        prob: ev.probResidual,
        sev: ev.sevResidual,
        title: ev.hazard || ev.riskEvent,
        matrixName: m.name || m.title,
        workCenter: ev.workCenter || m.workCenter,
        processTask: [ev.process, ev.task].filter(Boolean).join(" / "),
        score: ev.riskResidual,
      }))
  );
  const openById = (id: string) => {
    const m = findMatrix(id);
    if (m) openMatrix(m);
  };

  const countBy = (statuses: IperWorkflowStatus[]) => listed.filter(({ status }) => statuses.includes(status)).length;
  const dueSoon = listed.filter(({ m, status }) => status === "Vigente" && matrixExpiry(m, status).tone !== "neutral").length;
  const kpis = {
    vigentes: countBy(["Vigente"]),
    inProgress: countBy(["No iniciado", "Borrador", "En revisión", "En aprobación", "En actualización"]),
    attention: countBy(["Observada", "Rechazada"]),
    expiring: countBy(["Vencida"]) + dueSoon,
  };

  return (
    <div className="flex flex-col gap-3 font-[family-name:var(--font-poppins)]">
      {toastNode}

      <section className="flex flex-col gap-5 rounded-2xl bg-white p-5 shadow-[0_6px_8px_rgba(0,0,0,0.02)]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-4">
            <Image src="/images/iper/iper-icon.png" alt="" width={53} height={54} className="size-[54px] shrink-0 object-contain" />
            <div className="max-w-[414px]">
              <h1 className="text-2xl font-semibold text-neutral-primary">Matriz IPER</h1>
              <p className="text-base text-neutral-secondary">
                Administra los inventarios de riesgos y evaluaciones por centro de trabajo o proyecto.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button type="button" onClick={() => setIsImportOpen(true)} className={buttonClass("outlineBrand")}>
              <LuCloudUpload className="size-4" />
              Importar desde XLSX
            </button>
            <button type="button" onClick={handleOpenNewMatrix} className={buttonClass("brand")}>
              <LuPlus className="size-4" />
              Nueva Matriz
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Matrices vigentes" value={kpis.vigentes}>
            {matrices.length} {matrices.length === 1 ? "matriz" : "matrices"} en total
          </StatCard>
          <StatCard label="En proceso" value={kpis.inProgress}>
            En elaboración, revisión o aprobación
          </StatCard>
          <StatCard label="Requieren atención" value={kpis.attention}>
            {kpis.attention > 0 ? (
              <LinkButton tone="error" onClick={() => setStatusFilter("Observada")}>
                Ver observadas
              </LinkButton>
            ) : (
              "Observadas o rechazadas"
            )}
          </StatCard>
          <StatCard label="Vencidas o por vencer" value={kpis.expiring}>
            Vencidas o con vencimiento en 30 días
          </StatCard>
        </div>
      </section>

      {pendingArtpLinks.length > 0 && (
        <div className="flex items-start gap-3 rounded-2xl bg-yellow-100 px-5 py-4 text-sm text-yellow-700">
          <LuTriangleAlert className="mt-0.5 size-5 shrink-0" aria-hidden />
          <p>
            <strong className="font-semibold">Actualización pendiente desde ARTP:</strong> {pendingArtpLinks.length}{" "}
            {pendingArtpLinks.length === 1 ? "propuesta espera" : "propuestas esperan"} incorporación a una matriz en borrador (la
            matriz vigente no se modifica automáticamente).
          </p>
        </div>
      )}

      {areas.length === 0 && (
        <section className="flex flex-col items-center gap-4 rounded-2xl bg-white px-5 py-10 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-red-50 text-primary">
            <LuFolderTree className="size-7" aria-hidden />
          </span>
          <div className="flex max-w-md flex-col gap-1">
            <p className="text-base font-medium text-neutral-primary">Primero configura la estructura de tu organización</p>
            <p className="text-sm text-neutral-secondary">
              Para crear una Matriz IPER necesitamos conocer las áreas, procesos, subprocesos, cargos y responsables que forman parte de
              tu organización.
            </p>
          </div>
          <button type="button" onClick={onNavigateToOrg} className={buttonClass("brand")}>
            <LuFolderTree className="size-4" />
            Configurar estructura organizacional
          </button>
        </section>
      )}

      <section className="flex flex-col gap-4 rounded-2xl bg-white p-5 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-secondary">
            <LuFileText className="size-5" aria-hidden />
          </span>
          <div>
            <h2 className="text-base font-medium text-neutral-primary">Información de Riesgos Laborales (IRL)</h2>
            <p className="text-sm text-neutral-secondary">
              {irlMetrics.total} {irlMetrics.total === 1 ? "cargo" : "cargos"} con IRL a partir de {vigentesMatrices.length}{" "}
              {vigentesMatrices.length === 1 ? "matriz vigente" : "matrices vigentes"} · Última actualización: {irlMetrics.latestDate}
            </p>
          </div>
        </div>
        <button type="button" onClick={() => setIsIrlEntryOpen(true)} className={buttonClass("outline")}>
          <LuFileText className="size-4" />
          Ver IRL
        </button>
      </section>

      <section className="flex flex-col gap-5 rounded-2xl bg-white p-5">
        {matrices.length === 0 ? (
          <EmptyState title="Aún no hay Matrices IPER" description="Comienza creando tu primera matriz o importa desde un archivo XLSX.">
            <div className="flex flex-wrap justify-center gap-3">
              <button type="button" onClick={() => setIsImportOpen(true)} className={buttonClass("outlineBrand")}>
                <LuCloudUpload className="size-4" />
                Importar desde XLSX
              </button>
              <button type="button" onClick={handleOpenNewMatrix} className={buttonClass("brand")}>
                <LuPlus className="size-4" />
                Nueva Matriz
              </button>
            </div>
          </EmptyState>
        ) : (
          <>
            <div className="flex flex-col gap-3 md:flex-row md:items-center">
              <label className="flex h-[35px] flex-1 items-center gap-2 rounded-lg border border-grey-300 px-3 focus-within:border-secondary">
                <LuSearch className="size-4 shrink-0 text-neutral-tertiary" aria-hidden />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por nombre, área, responsable, código..."
                  aria-label="Buscar matrices"
                  className="min-w-0 flex-1 bg-transparent text-sm text-neutral-primary outline-none placeholder:text-neutral-tertiary"
                />
              </label>
              <div className="flex items-center gap-3">
                <StatusSelect value={statusFilter} onChange={setStatusFilter} />
                <div className="flex h-[35px] shrink-0 gap-1 rounded-lg border border-grey-300 bg-grey-200 p-[3px]" role="group" aria-label="Vista">
                  {VIEW_OPTIONS.map(({ mode, label, Icon }) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setViewMode(mode)}
                      aria-pressed={viewMode === mode}
                      aria-label={label}
                      title={label}
                      className={clsx(
                        "flex w-8 cursor-pointer items-center justify-center rounded-md transition",
                        viewMode === mode ? "bg-white text-neutral-primary shadow-sm" : "text-neutral-secondary hover:text-neutral-primary"
                      )}
                    >
                      <Icon className="size-4" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {viewMode === "heatmap" ? (
              heatmapPoints.length === 0 ? (
                <EmptyState
                  title="Aún no hay riesgos evaluados"
                  description="El mapa de calor se llenará con la evaluación residual de los registros de tus matrices."
                />
              ) : (
                <RiskHeatmap points={heatmapPoints} scale={currentMethodology === "vep3x3" ? "3x3" : "5x5"} />
              )
            ) : rows.length === 0 ? (
              <EmptyState title="No encontramos matrices" description="Prueba con otro término de búsqueda o estado." />
            ) : viewMode === "grid" ? (
              <MatrixCardGrid rows={rows} onOpen={openById} />
            ) : (
              <MatrixTable rows={rows} onOpen={openById} />
            )}

            <p className="text-sm text-neutral-secondary">
              Mostrando <strong className="font-semibold text-neutral-primary">{rows.length}</strong> de{" "}
              <strong className="font-semibold text-neutral-primary">{matrices.length}</strong> matrices
            </p>
          </>
        )}
      </section>

      {dialogsNode}

      {/* =========================================================================
          MODAL: + NUEVA MATRIZ IPER (Reqs 9-14, 39)
          ========================================================================= */}
      {isNewMatrixOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-xl rounded-2xl shadow-lg border border-gray-100 p-6 relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setIsNewMatrixOpen(false)}
              className="absolute top-5 right-5 text-gray-400 hover:text-gray-600 cursor-pointer"
            >
              <LuX className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold text-gray-900 mb-1">Nueva Matriz IPER</h3>
            <p className="text-xs text-gray-500 mb-4">
              Selecciona el alcance organizacional y define el inventario de peligros y evaluación de riesgos.
            </p>

            <form onSubmit={(e) => handleCreateMatrix(e, false)} className="flex flex-col gap-4">
              {/* 1. SELECCIÓN DEL ALCANCE DE LA MATRIZ (Req 9) */}
              <div>
                <label className="text-xs font-bold text-gray-700 block mb-1.5">
                  1. Alcance de la Matriz *
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: "work_center" as const, label: "Por Centro de Trabajo", icon: LuMapPin, desc: "Toda la faena/obra" },
                    { id: "area" as const, label: "Por Área", icon: LuFolderTree, desc: "Unidad funcional" },
                    { id: "process" as const, label: "Por Proceso", icon: LuActivity, desc: "Proceso operativo" },
                  ].map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => {
                        setMatrixScope(sc.id);
                        setIsCustomName(false);
                      }}
                      className={clsx(
                        "p-3 rounded-xl border text-left transition cursor-pointer flex flex-col justify-between",
                        matrixScope === sc.id
                          ? "bg-teal-50 border-teal-600 text-teal-900 ring-2 ring-teal-500/20 shadow-2xs font-bold"
                          : "bg-white border-gray-200 hover:bg-gray-50 text-gray-700"
                      )}
                    >
                      <div className="flex items-center gap-1.5 text-xs font-bold">
                        <sc.icon className={clsx("w-3.5 h-3.5", matrixScope === sc.id ? "text-teal-600" : "text-gray-400")} />
                        <span>{sc.label}</span>
                      </div>
                      <span className="text-[10px] text-gray-400 font-normal mt-1">{sc.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. SELECTORES DEPENDIENTES SEGÚN ALCANCE (Reqs 10-12, 14) */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col gap-3">
                {/* Selector de Centro de Trabajo (Siempre presente) */}
                <div>
                  <label className="text-[11px] font-bold text-gray-700 block mb-1">
                    Centro de Trabajo *
                  </label>
                  {workCenters.length > 0 ? (
                    <select
                      value={selectedWorkCenterId}
                      onChange={(e) => setSelectedWorkCenterId(e.target.value)}
                      className="w-full bg-white border border-gray-200 rounded-xl p-2.5 text-xs text-gray-800 font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                    >
                      {workCenters.map((wc) => (
                        <option key={wc.id} value={wc.id}>
                          {wc.name} {wc.code ? `(${wc.code})` : ""}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <div className="p-2 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 flex items-center justify-between">
                      <span>No hay centros de trabajo configurados.</span>
                      <button
                        type="button"
                        onClick={() => {
                          setIsNewMatrixOpen(false);
                          if (onNavigateToOrg) onNavigateToOrg();
                        }}
                        className="px-2 py-1 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg text-[10px]"
                      >
                        Ir a Estructura
                      </button>
                    </div>
                  )}
                </div>

                {/* Selector de Área (Si el alcance es Área o Proceso) */}
                {(matrixScope === "area" || matrixScope === "process") && (
                  <div>
                    <label className="text-[11px] font-bold text-gray-700 block mb-1">
                      Área Perteneciente *
                    </label>
                    <select
                      value={selectedAreaId}
                      onChange={(e) => {
                        setSelectedAreaId(e.target.value);
                        setSelectedProcessId("");
                      }}
                      className="w-full bg-white border border-gray-200 rounded-xl p-2.5 text-xs text-gray-800 font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                    >
                      {areas
                        .filter((a) => !a.workCenterId || a.workCenterId === selectedWorkCenterId)
                        .map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name}
                          </option>
                        ))}
                    </select>
                  </div>
                )}

                {/* Selector de Proceso (Si el alcance es Proceso) */}
                {matrixScope === "process" && (
                  <div>
                    <label className="text-[11px] font-bold text-gray-700 block mb-1">
                      Proceso Perteneciente *
                    </label>
                    <select
                      value={selectedProcessId}
                      onChange={(e) => setSelectedProcessId(e.target.value)}
                      className="w-full bg-white border border-gray-200 rounded-xl p-2.5 text-xs text-gray-800 font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                    >
                      <option value="">[Seleccionar Proceso]</option>
                      {(currentAreaObj?.processes || [])
                        .filter((p) => p.status !== "Inactivo")
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                    </select>
                  </div>
                )}
              </div>

              {/* 3. SUGERENCIAS DE NOMBRE (SIEMPRE COMIENZAN CON "Matriz de...") (Reqs 10-12) */}
              <div className="bg-teal-50/70 border border-teal-200/80 rounded-xl p-3 flex flex-col gap-2">
                <div className="flex items-center justify-between flex-wrap gap-1">
                  <span className="flex items-center gap-1.5 text-[11px] font-bold text-teal-950">
                    <LuListChecks className="w-3.5 h-3.5 text-teal-600" />
                    Propuestas de Nombre (inician con "Matriz de"):
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCustomName(true);
                      setNewName("");
                    }}
                    className="text-[10px] font-semibold text-teal-700 hover:text-teal-900 underline cursor-pointer"
                  >
                    Nombre personalizado
                  </button>
                </div>

                <div className="flex flex-col gap-1.5 pt-0.5">
                  {suggestedNames.map((sug, sIdx) => (
                    <button
                      key={sIdx}
                      type="button"
                      onClick={() => {
                        setNewName(sug);
                        setIsCustomName(false);
                      }}
                      className={clsx(
                        "text-xs px-3 py-2 rounded-xl border text-left transition cursor-pointer flex items-center justify-between",
                        newName === sug || (!newName && sIdx === 0 && !isCustomName)
                          ? "bg-white border-teal-600 text-teal-900 font-bold ring-1 ring-teal-500/30 shadow-2xs"
                          : "bg-white/80 hover:bg-white text-gray-700 border-teal-200"
                      )}
                    >
                      <span>{sug}</span>
                      {(newName === sug || (!newName && sIdx === 0 && !isCustomName)) && (
                        <LuCheck className="w-4 h-4 text-teal-600 flex-shrink-0" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Input de Nombre Final / Personalizado */}
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">
                  Nombre de la Matriz *
                </label>
                <input
                  type="text"
                  required
                  placeholder={suggestedNames[0]}
                  value={newName || (!isCustomName ? suggestedNames[0] : "")}
                  onChange={(e) => {
                    setNewName(e.target.value);
                    setIsCustomName(true);
                  }}
                  className="w-full border border-gray-200 rounded-xl p-2.5 text-xs text-gray-900 font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500/20"
                />
              </div>

              {/* Código y Responsable (Código es Opcional según Req 13) */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-gray-700 block mb-1">
                    Código <span className="text-gray-400 font-normal">(Opcional)</span>
                  </label>
                  <input
                    type="text"
                    placeholder={`MA-00${matrices.length + 1}`}
                    value={newCode}
                    onChange={(e) => setNewCode(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl p-2.5 text-xs text-gray-800 font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-gray-700 block mb-1">
                    Responsable
                  </label>
                  <input
                    type="text"
                    value={newResponsible}
                    onChange={(e) => setNewResponsible(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl p-2.5 text-xs text-gray-800 font-medium"
                  />
                </div>
              </div>

              {/* Descripción (Opcional según Req 13) */}
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">
                  Descripción <span className="text-gray-400 font-normal">(Opcional)</span>
                </label>
                <textarea
                  rows={2}
                  placeholder="Observaciones o consideraciones específicas del alcance..."
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl p-2 text-xs text-gray-800 focus:outline-none focus:ring-2 focus:ring-teal-500/20 resize-none"
                />
              </div>

              <div className="flex justify-between items-center gap-2 pt-2 border-t border-gray-100 mt-1">
                <button
                  type="button"
                  onClick={() => setIsNewMatrixOpen(false)}
                  className="px-3.5 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl transition cursor-pointer"
                >
                  Cancelar
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={(e) => handleCreateMatrix(e, false)}
                    className="px-3.5 py-2 text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition cursor-pointer"
                  >
                    Guardar Borrador
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleCreateMatrix(e, true)}
                    className="px-4 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-xl transition cursor-pointer shadow-xs flex items-center gap-1.5"
                  >
                    <LuTable className="w-3.5 h-3.5" />
                    Crear y Confeccionar
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: IMPORTAR MATRIZ IPER DESDE XLSX (Req 8: Máximo 2 Hojas)
          ========================================================================= */}
      {isImportOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-lg rounded-2xl shadow-lg border border-gray-100 p-6 relative">
            <button
              onClick={() => {
                setIsImportOpen(false);
                setImportFile(null);
                setImportError(null);
              }}
              className="absolute top-5 right-5 text-gray-400 hover:text-gray-600 cursor-pointer"
            >
              <LuX className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2.5 mb-1">
              <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center flex-shrink-0">
                <LuFileSpreadsheet className="w-5 h-5" />
              </div>
              <h3 className="text-lg font-bold text-gray-900">Importar Matriz IPER</h3>
            </div>
            <p className="text-xs text-gray-500 mb-4">
              Carga masiva estructurada de peligros, riesgos y controles según la metodología de tu organización.
            </p>

            {/* Banner Informativo de 2 Hojas (Req 8) */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 mb-4 text-xs text-gray-700 flex flex-col gap-2">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="font-bold text-gray-900 flex items-center gap-1.5">
                  <LuInfo className="w-3.5 h-3.5 text-teal-600" />
                  Estructura de la Plantilla (2 Hojas):
                </span>
                <button
                  type="button"
                  onClick={downloadIperTemplateXlsx}
                  className="px-2.5 py-1 bg-white hover:bg-teal-50 text-teal-800 border border-teal-200 rounded-lg font-bold text-[11px] transition cursor-pointer shadow-2xs flex items-center gap-1"
                >
                  <LuDownload className="w-3.5 h-3.5 text-teal-600" />
                  Descargar Plantilla XLSX
                </button>
              </div>
              <ul className="text-[11px] text-gray-600 space-y-1 list-disc pl-4">
                <li>
                  <b>Hoja 1 (INSTRUCCIONES):</b> Guía de llenado, descripción de campos y ejemplos. <i>(No se importa)</i>.
                </li>
                <li>
                  <b>Hoja 2 (MATRIZ):</b> Única hoja de datos que procesa LifeOn con Centro, Área, Proceso, Tarea, Cargo, Peligros y Evaluaciones.
                </li>
              </ul>
            </div>

            {/* Zona de Subida de Archivo */}
            <div className="border-2 border-dashed border-gray-200 hover:border-teal-400 rounded-xl p-6 text-center bg-gray-50 flex flex-col items-center justify-center transition cursor-pointer relative">
              <input
                type="file"
                accept=".xlsx,.xls"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    setImportFile(e.target.files[0]);
                    setImportError(null);
                  }
                }}
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              />
              <LuFileSpreadsheet className="w-10 h-10 text-emerald-600 mb-2" />
              {importFile ? (
                <div className="flex flex-col items-center">
                  <p className="text-xs font-bold text-gray-900">{importFile.name}</p>
                  <p className="text-[11px] text-emerald-600 font-medium mt-0.5">
                    Archivo listo para procesar ({(importFile.size / 1024).toFixed(1)} KB)
                  </p>
                </div>
              ) : (
                <>
                  <p className="text-xs font-semibold text-gray-800">
                    Haz clic o arrastra tu archivo Excel aquí
                  </p>
                  <p className="text-[11px] text-gray-400 mt-0.5">
                    Formato compatible: Plantilla_Matriz_IPER_LifeOn.xlsx
                  </p>
                </>
              )}
            </div>

            {/* Mensaje de Error si aplica */}
            {importError && (
              <div className="mt-3 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
                <div className="flex items-center gap-2 font-semibold mb-1">
                  <LuCircleAlert className="w-4 h-4 flex-shrink-0 text-red-600" />
                  <span>{importError}</span>
                </div>
                {importErrorsList.length > 0 && (
                  <div className="max-h-40 overflow-y-auto mt-2 pl-6 pr-2">
                    <ul className="list-disc space-y-1 text-[11px] text-red-800">
                      {importErrorsList.slice(0, 10).map((err, idx) => (
                        <li key={idx}>{err}</li>
                      ))}
                    </ul>
                    {importErrorsList.length > 10 && (
                      <p className="text-[10px] text-red-600 mt-1 italic">
                        ...y {importErrorsList.length - 10} inconsistencias más.
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="flex justify-between items-center gap-2 pt-4 border-t border-gray-100 mt-4">
              <button
                type="button"
                onClick={() => {
                  setIsImportOpen(false);
                  setImportFile(null);
                  setImportError(null);
                  setImportErrorsList([]);
                }}
                className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={!importFile || isProcessingImport}
                onClick={handleProcessIperImport}
                className="px-4 py-2 text-xs font-bold text-white bg-teal-600 hover:bg-teal-700 disabled:opacity-40 rounded-xl transition cursor-pointer shadow-xs flex items-center gap-1.5"
              >
                {isProcessingImport ? (
                  <>
                    <LuRotateCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Procesando...</span>
                  </>
                ) : (
                  <>
                    <LuUpload className="w-3.5 h-3.5" />
                    <span>Procesar e Importar</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Gestión de Áreas y Estructura Organizacional */}
      <OrgStructureModal
        isOpen={isOrgStructureOpen}
        onClose={() => setIsOrgStructureOpen(false)}
      />

      {/* Modal de Onboarding Inicial Exclusivo de Metodología IPER (Closable y Bloqueante según Reqs 10-11) */}
      <IperModuleOnboardingModal
        isOpen={(!isMiperConfigured && !isMethodologyModalDismissed) || isMethodologyModalExplicitOpen}
        promptMessage={methodologyPromptMessage}
        onClose={() => {
          setIsMethodologyModalDismissed(true);
          setIsMethodologyModalExplicitOpen(false);
          setMethodologyPromptMessage(undefined);
        }}
        onConfirm={(methodology) => {
          configureMiperModule(methodology);
          setIsMethodologyModalDismissed(true);
          setIsMethodologyModalExplicitOpen(false);
          setMethodologyPromptMessage(undefined);
          showToast("Metodología de evaluación de riesgos configurada correctamente.");
        }}
      />

      <IrlEntryModal
        isOpen={isIrlEntryOpen}
        matrices={matrices.filter((m) => m.status === "Vigente")}
        onClose={() => setIsIrlEntryOpen(false)}
        onOpenIrl={(matrix, cargo) => {
          setIsIrlEntryOpen(false);
          setIrlDocumentState({ matrix, initialPosition: cargo });
        }}
      />

      {irlDocumentState && (
        <IrlDocumentModal
          matrix={irlDocumentState.matrix}
          evaluations={irlDocumentState.matrix.evaluations || []}
          initialPosition={irlDocumentState.initialPosition}
          acknowledgements={irlDocumentState.matrix.acknowledgements || []}
          onAcknowledgementsChange={(acks) => {
            const updated = { ...irlDocumentState.matrix, acknowledgements: acks };
            setIrlDocumentState({ ...irlDocumentState, matrix: updated });
            updateAndPersistMatrices(
              matrices.map((m) => (m.id === updated.id ? updated : m))
            );
          }}
          onClose={() => setIrlDocumentState(null)}
        />
      )}

    </div>
  );
}
