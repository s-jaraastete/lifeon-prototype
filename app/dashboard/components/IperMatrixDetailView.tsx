"use client";

import { useState } from "react";
import clsx from "clsx";
import {
  LuAlignLeft,
  LuAtom,
  LuChevronLeft,
  LuChevronRight,
  LuCircleCheck,
  LuClipboardList,
  LuCloudDownload,
  LuEllipsis,
  LuFileText,
  LuFlame,
  LuMapPin,
  LuPencil,
  LuPlus,
  LuSave,
  LuSearch,
  LuTrash2,
  LuUserRound,
  LuX,
} from "react-icons/lu";
import type { IperMatrixItem } from "./IperMatrixView";
import IperMatrixWizard from "./IperMatrixWizard";
import IrlDocumentModal from "./IrlDocumentModal";
import { useLifeOnPreferences } from "@/hooks/useLifeOnPreferences";
import { isContentEditable, type ExpiryTone, type IperWorkflowAction, type IperWorkflowStatus } from "@/lib/iper/workflow";
import { recordState, riskCode, splitProcess, splitTask, type RecordState } from "@/lib/iper/records";
import { ActionMenu, buttonClass, CardHeader, ConfirmDialog, EmptyState, Pill, StatCard, type MenuItem } from "./shared/ui";
import MatrixStatusBadge from "./iper/MatrixStatusBadge";
import RiskHeatmap, { type HeatmapPoint } from "./iper/RiskHeatmap";
import { HEADER_BUTTON } from "./iper/workflowCopy";

export interface IperEvaluationRow {
  id: string;
  process: string;
  task: string;
  hazard: string;
  riskEvent: string;
  probInitial: number;
  sevInitial: number;
  riskInitial: number;
  initialLevel: "Crítico" | "Alto" | "Medio" | "Bajo";
  controls: string;
  probResidual: number;
  sevResidual: number;
  riskResidual: number;
  residualLevel: "Crítico" | "Alto" | "Medio" | "Bajo";
  controlStatus: "Implementado" | "En proceso" | "Pendiente";
  responsible: string;
  cargo?: string;
  area?: string;
  workCenter?: string;
}

const RECORD_FILTERS: { value: RecordState | "Todos"; label: string }[] = [
  { value: "Todos", label: "Todos" },
  { value: "Evaluado", label: "Evaluados" },
  { value: "Borrador", label: "Borradores" },
  { value: "No iniciado", label: "No iniciados" },
];

const RECORD_STATE_STYLE: Record<RecordState, string> = {
  Evaluado: "bg-green-100 text-green-700",
  Borrador: "bg-grey-200 text-neutral-secondary",
  "No iniciado": "bg-grey-200 text-neutral-secondary",
};

const LEVEL_STYLE: Record<IperEvaluationRow["initialLevel"], string> = {
  Crítico: "bg-red-error-100 text-red-error-600",
  Alto: "bg-orange-100 text-orange-600",
  Medio: "bg-yellow-100 text-yellow-700",
  Bajo: "bg-green-100 text-green-700",
};

const RECORD_HEADERS = ["Código", "Área", "Proceso", "Subproceso", "Tarea", "Estado", "Peligro", "Riesgo (Código)", "P", "S", "NR", "Nivel", "Acciones"];
const PAGE_SIZE = 10;

const DEFAULT_EVALUATIONS: Record<string, IperEvaluationRow[]> = {
  "MA-001": [
    {
      id: "EV-01",
      process: "Operaciones de Movimiento de Tierras",
      task: "Operación de retroexcavadora y excavadora oruga en taludes > 35°",
      hazard: "Pérdida de sustentación y volcamiento de maquinaria pesada",
      riskEvent: "Aplastamiento / Politraumatismo grave o fatal del operador",
      probInitial: 4,
      sevInitial: 5,
      riskInitial: 20,
      initialLevel: "Crítico",
      controls: "Cabina ROPS/FOPS certificada, sensor de inclinación con alarma sonora, uso permanente de cinturón de 3 puntas, bermas de seguridad de 1.2m, check list diario de orugas.",
      probResidual: 1,
      sevResidual: 3,
      riskResidual: 3,
      residualLevel: "Bajo",
      controlStatus: "Implementado",
      responsible: "Ana Silva Catrileo",
    },
    {
      id: "EV-02",
      process: "Carguío y Transporte de Áridos",
      task: "Carguío de camión tolva y maniobras de aculatamiento en retroceso",
      hazard: "Ángulo ciego del conductor y presencia de trabajadores a pie",
      riskEvent: "Atropello / Aplastamiento por vehículo pesado en retroceso",
      probInitial: 4,
      sevInitial: 5,
      riskInitial: 20,
      initialLevel: "Crítico",
      controls: "Alarma de retroceso sonora + baliza estroboscópica, cámara de reversa en cabina, segregación física estricta entre peatones y camiones, chaleco reflectante alta visibilidad.",
      probResidual: 1,
      sevResidual: 3,
      riskResidual: 3,
      residualLevel: "Bajo",
      controlStatus: "Implementado",
      responsible: "Ana Silva Catrileo",
    },
    {
      id: "EV-03",
      process: "Mantenimiento y Despeje de Vías",
      task: "Nivelación de terreno con motoniveladora cerca de zanjas activas",
      hazard: "Derrumbe del borde de zanja por sobrecarga de la maquinaria",
      riskEvent: "Caída de la maquinaria al interior de la excavación / Volcamiento",
      probInitial: 3,
      sevInitial: 4,
      riskInitial: 12,
      initialLevel: "Alto",
      controls: "Distancia mínima de seguridad de 1.5m respecto al borde de excavación, señalización perimetral con pretiles y apoyo de señalero (loro rigger).",
      probResidual: 1,
      sevResidual: 2,
      riskResidual: 2,
      residualLevel: "Bajo",
      controlStatus: "Implementado",
      responsible: "Ana Silva Catrileo",
    },
    {
      id: "EV-04",
      process: "Abastecimiento de Combustible",
      task: "Carga de petróleo diésel a maquinaria pesada en terreno",
      hazard: "Derrame de hidrocarburos / Contacto con fuentes de ignición",
      riskEvent: "Amago de incendio / Quemaduras / Contaminación del suelo",
      probInitial: 3,
      sevInitial: 3,
      riskInitial: 9,
      initialLevel: "Medio",
      controls: "Bandeja de contención antiderrame, conexión a tierra para descarga estática, extintor de 10kg PQS al alcance, kit para control de derrames.",
      probResidual: 1,
      sevResidual: 2,
      riskResidual: 2,
      residualLevel: "Bajo",
      controlStatus: "En proceso",
      responsible: "Ana Silva Catrileo",
    },
  ],
};

interface IperMatrixDetailViewProps {
  matrix: IperMatrixItem;
  onBack: () => void;
  onUpdateMatrix: (updated: IperMatrixItem) => void;
  onOpenAprVirtual?: () => void;
  onCreateArtpFromTask?: (taskName: string, cargo?: string) => void;
  initialOpenWizard?: boolean;
  /** Estado mostrado (deriva "Vencida") y datos del flujo calculados por la lista. */
  status: IperWorkflowStatus;
  versionText: string;
  expiry: { label: string; tone: ExpiryTone };
  workflowActions: IperWorkflowAction[];
  onRunAction: (action: IperWorkflowAction) => void;
  /** Ítems del menú de la matriz (historial, exportar, copiar enlace, eliminar...). */
  menu: MenuItem[];
  onEditData: () => void;
  onExport: () => void;
}

export default function IperMatrixDetailView({
  matrix,
  onBack,
  onUpdateMatrix,
  onOpenAprVirtual,
  onCreateArtpFromTask,
  initialOpenWizard,
  status,
  versionText,
  expiry,
  workflowActions,
  onRunAction,
  menu,
  onEditData,
  onExport,
}: IperMatrixDetailViewProps) {
  const [evaluations, setEvaluations] = useState<IperEvaluationRow[]>(() => {
    if (matrix.evaluations && Array.isArray(matrix.evaluations) && matrix.evaluations.length > 0) {
      return matrix.evaluations;
    }
    if (matrix.status === "No iniciado") return [];
    return DEFAULT_EVALUATIONS[matrix.code] || [];
  });
  const [search, setSearch] = useState("");

  const { preferences } = useLifeOnPreferences();
  const currentMethodology = preferences.moduleConfigurations?.miper?.methodology || "dynamic5x5_vep";

  // Modals State
  const [isWizardOpen, setIsWizardOpen] = useState(initialOpenWizard || false);
  const [isIrlModalOpen, setIsIrlModalOpen] = useState(false);
  const [isAddEvaluationOpen, setIsAddEvaluationOpen] = useState(false);
  const [editingRow, setEditingRow] = useState<IperEvaluationRow | null>(null);

  const matrixName = matrix.name || matrix.title || "Matriz IPER";

  // Form State for New/Edit Hazard Evaluation
  const [formProcess, setFormProcess] = useState(matrix.name);
  const [formTask, setFormTask] = useState("");
  const [formHazard, setFormHazard] = useState("");
  const [formRiskEvent, setFormRiskEvent] = useState("");
  const [formProb, setFormProb] = useState(3);
  const [formSev, setFormSev] = useState(4);
  const [formControls, setFormControls] = useState("");
  const [formProbRes, setFormProbRes] = useState(1);
  const [formSevRes, setFormSevRes] = useState(2);
  const [formControlStatus, setFormControlStatus] = useState<"Implementado" | "En proceso" | "Pendiente">("Implementado");

  const calculateLevel = (score: number): "Crítico" | "Alto" | "Medio" | "Bajo" => {
    if (score >= 16) return "Crítico";
    if (score >= 10) return "Alto";
    if (score >= 5) return "Medio";
    return "Bajo";
  };

  const updateEvaluationsAndSync = (newEvals: IperEvaluationRow[]) => {
    setEvaluations(newEvals);
    const criticalCount = newEvals.filter((e) => e.initialLevel === "Crítico").length;
    onUpdateMatrix({
      ...matrix,
      name: matrix.name || matrix.title || "",
      title: matrix.title || matrix.name || "",
      evaluations: newEvals,
      totalRecords: newEvals.length,
      intolerableRisks: criticalCount,
    });
  };

  const handleSaveEvaluation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTask || !formHazard || !formControls) return;

    const initialScore = formProb * formSev;
    const residualScore = formProbRes * formSevRes;

    if (editingRow) {
      // Edit existing
      const updated = evaluations.map((row) =>
        row.id === editingRow.id
          ? {
              ...row,
              process: formProcess,
              task: formTask,
              hazard: formHazard,
              riskEvent: formRiskEvent,
              probInitial: formProb,
              sevInitial: formSev,
              riskInitial: initialScore,
              initialLevel: calculateLevel(initialScore),
              controls: formControls,
              probResidual: formProbRes,
              sevResidual: formSevRes,
              riskResidual: residualScore,
              residualLevel: calculateLevel(residualScore),
              controlStatus: formControlStatus,
            }
          : row
      );
      updateEvaluationsAndSync(updated);
      setEditingRow(null);
    } else {
      // Add new
      const newRow: IperEvaluationRow = {
        id: `EV-${String(evaluations.length + 1).padStart(2, "0")}`,
        process: formProcess,
        task: formTask,
        hazard: formHazard,
        riskEvent: formRiskEvent,
        probInitial: formProb,
        sevInitial: formSev,
        riskInitial: initialScore,
        initialLevel: calculateLevel(initialScore),
        controls: formControls,
        probResidual: formProbRes,
        sevResidual: formSevRes,
        riskResidual: residualScore,
        residualLevel: calculateLevel(residualScore),
        controlStatus: formControlStatus,
        responsible: matrix.responsible,
      };
      updateEvaluationsAndSync([...evaluations, newRow]);
    }

    setIsAddEvaluationOpen(false);
    resetEvaluationForm();
  };

  const resetEvaluationForm = () => {
    setFormProcess(matrix.name);
    setFormTask("");
    setFormHazard("");
    setFormRiskEvent("");
    setFormProb(3);
    setFormSev(4);
    setFormControls("");
    setFormProbRes(1);
    setFormSevRes(2);
    setFormControlStatus("Implementado");
  };

  const openEditEvaluation = (row: IperEvaluationRow) => {
    setEditingRow(row);
    setFormProcess(row.process);
    setFormTask(row.task);
    setFormHazard(row.hazard);
    setFormRiskEvent(row.riskEvent);
    setFormProb(row.probInitial);
    setFormSev(row.sevInitial);
    setFormControls(row.controls);
    setFormProbRes(row.probResidual);
    setFormSevRes(row.sevResidual);
    setFormControlStatus(row.controlStatus);
    setIsAddEvaluationOpen(true);
  };

  const editable = isContentEditable(status);
  const [recordFilter, setRecordFilter] = useState<RecordState | "Todos">("Todos");
  const [view, setView] = useState<"table" | "heatmap">("table");
  const [page, setPage] = useState(1);
  const [rowToDelete, setRowToDelete] = useState<IperEvaluationRow | null>(null);

  const query = search.trim().toLowerCase();
  const filteredEvaluations = evaluations.filter(
    (row) =>
      (recordFilter === "Todos" || recordState(row) === recordFilter) &&
      [row.id, row.process, row.task, row.hazard, row.riskEvent, row.area].some((v) => v?.toLowerCase().includes(query))
  );
  const pageCount = Math.max(1, Math.ceil(filteredEvaluations.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const pageRows = filteredEvaluations.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const highOrCritical = evaluations.filter((e) => e.initialLevel === "Crítico" || e.initialLevel === "Alto").length;
  const pendingControls = evaluations.filter((e) => e.controlStatus !== "Implementado").length;
  const reevaluated = evaluations.filter((e) => e.probResidual > 0 && e.sevResidual > 0).length;
  const reevaluatedPct = evaluations.length ? Math.round((reevaluated / evaluations.length) * 100) : 0;

  const heatmapPoints: HeatmapPoint[] = evaluations
    .filter((ev) => ev.probResidual && ev.sevResidual)
    .map((ev) => ({
      id: ev.id,
      prob: ev.probResidual,
      sev: ev.sevResidual,
      title: ev.hazard || ev.riskEvent,
      workCenter: ev.workCenter || matrix.workCenter,
      processTask: [ev.process, ev.task].filter(Boolean).join(" / "),
      score: ev.riskResidual,
    }));

  const rowMenu = (row: IperEvaluationRow): MenuItem[] => [
    ...(editable ? [{ label: "Editar registro", icon: <LuPencil />, onClick: () => openEditEvaluation(row) }] : []),
    ...(onCreateArtpFromTask
      ? [{ label: "Crear ARTP", icon: <LuClipboardList />, onClick: () => onCreateArtpFromTask(splitTask(row.task).task, row.cargo) }]
      : []),
    ...(editable ? [{ label: "Eliminar", icon: <LuTrash2 />, onClick: () => setRowToDelete(row), danger: true }] : []),
  ];

  const headerMenu: MenuItem[] = [
    ...(onOpenAprVirtual ? [{ label: "Generar APR con IA", icon: <LuAtom />, onClick: onOpenAprVirtual }] : []),
    ...(status === "Vigente"
      ? [{ label: "Información de Riesgos Laborales (IRL)", icon: <LuFileText />, onClick: () => setIsIrlModalOpen(true) }]
      : []),
    ...menu,
  ];

  if (isWizardOpen) {
    return (
      <IperMatrixWizard
        matrix={matrix}
        onClose={() => setIsWizardOpen(false)}
        onFinish={(newEvaluations, updatedMatrix) => {
          const toAdd = Array.isArray(newEvaluations) ? newEvaluations : [newEvaluations];
          const allEvals = [...toAdd, ...evaluations];
          setEvaluations(allEvals);
          const criticalCount = allEvals.filter((e) => e.initialLevel === "Crítico").length;
          onUpdateMatrix({
            ...updatedMatrix,
            evaluations: allEvals,
            totalRecords: allEvals.length,
            intolerableRisks: criticalCount,
          });
          setIsWizardOpen(false);
        }}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3 font-[family-name:var(--font-poppins)]">
      <section className="flex flex-col gap-5 rounded-2xl bg-white p-5 shadow-[0_6px_8px_rgba(0,0,0,0.02)]">
        <nav aria-label="Ruta" className="flex flex-wrap items-center gap-2 text-sm text-neutral-tertiary">
          <button type="button" onClick={onBack} className="cursor-pointer hover:text-neutral-primary">
            Matrices IPER
          </button>
          <LuChevronRight className="size-4" aria-hidden />
          <span className="max-w-[320px] truncate font-medium text-neutral-primary">{matrixName}</span>
        </nav>

        <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-2xl font-semibold text-neutral-primary">{matrixName}</h1>
              {editable && (
                <button
                  type="button"
                  onClick={onEditData}
                  aria-label="Editar datos de la matriz"
                  className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-neutral-secondary hover:bg-grey-100"
                >
                  <LuPencil className="size-4" />
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-neutral-secondary">
              <MatrixStatusBadge status={status} />
              <span>
                {matrix.code} • {versionText}
              </span>
              <span className="flex items-center gap-1">
                <LuMapPin className="size-4" aria-hidden />
                {matrix.workCenter || "—"}
              </span>
              <span className="flex items-center gap-1">
                <LuUserRound className="size-4" aria-hidden />
                {matrix.responsible || "—"}
              </span>
              <span className={clsx(expiry.tone === "warning" && "text-yellow-600", expiry.tone === "danger" && "text-red-error-600")}>
                {expiry.label}
              </span>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {workflowActions.map((action) => {
              const b = HEADER_BUTTON[action];
              return (
                <button key={action} type="button" onClick={() => onRunAction(action)} className={buttonClass(b.tone)}>
                  {b.label}
                  {b.check && <LuCircleCheck className="size-4" />}
                </button>
              );
            })}
            <ActionMenu
              items={headerMenu}
              trigger={({ open, toggle }) => (
                <button
                  type="button"
                  onClick={toggle}
                  aria-haspopup="menu"
                  aria-expanded={open}
                  aria-label="Más acciones"
                  className="flex size-10 cursor-pointer items-center justify-center rounded-lg border border-grey-300 text-neutral-primary hover:bg-grey-100"
                >
                  <LuEllipsis className="size-5" />
                </button>
              )}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Registros IPER" value={evaluations.length}>
            {evaluations.filter((e) => recordState(e) === "Evaluado").length} evaluados
          </StatCard>
          <StatCard label="Riesgos altos y críticos" value={highOrCritical}>
            Según evaluación inicial
          </StatCard>
          <StatCard label="Controles pendientes" value={pendingControls}>
            Pendientes o en proceso
          </StatCard>
          <StatCard label="Reevaluaciones al día" value={`${reevaluatedPct}%`}>
            {reevaluated} de {evaluations.length} con riesgo residual
          </StatCard>
        </div>
      </section>

      <section className="flex flex-col gap-5 rounded-2xl bg-white p-5">
        <CardHeader
          title="Todos los registros"
          subtitle="Administra y ve tus registros IPER"
          action={
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={onExport}
                disabled={evaluations.length === 0}
                className={buttonClass("outlineBrand")}
              >
                <LuCloudDownload className="size-4" />
                Exportar MIPER
              </button>
              {editable && (
                <button type="button" onClick={() => setIsWizardOpen(true)} className={buttonClass("brand")}>
                  <LuPlus className="size-4" />
                  Agregar registro
                </button>
              )}
            </div>
          }
        />

        {evaluations.length === 0 ? (
          <EmptyState
            title="Aún no hay registros"
            description={
              editable
                ? "Comienza creando tus primeros registros con el asistente de confección."
                : "Esta matriz no tiene registros y su estado actual no permite agregarlos."
            }
          >
            {editable && (
              <button type="button" onClick={() => setIsWizardOpen(true)} className={buttonClass("brand")}>
                <LuPlus className="size-4" />
                Nuevo registro
              </button>
            )}
          </EmptyState>
        ) : (
          <>
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
              <label className="flex h-[35px] flex-1 items-center gap-2 rounded-lg border border-grey-300 px-3 focus-within:border-secondary">
                <LuSearch className="size-4 shrink-0 text-neutral-tertiary" aria-hidden />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Buscar por proceso, peligro o código..."
                  aria-label="Buscar registros"
                  className="min-w-0 flex-1 bg-transparent text-sm text-neutral-primary outline-none placeholder:text-neutral-tertiary"
                />
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex h-[35px] gap-1 overflow-x-auto rounded-lg border border-grey-300 bg-grey-200 p-[3px]" role="group" aria-label="Estado del registro">
                  {RECORD_FILTERS.map((f) => (
                    <button
                      key={f.value}
                      type="button"
                      onClick={() => {
                        setRecordFilter(f.value);
                        setPage(1);
                      }}
                      aria-pressed={recordFilter === f.value}
                      className={clsx(
                        "cursor-pointer whitespace-nowrap rounded-md px-3 text-sm transition",
                        recordFilter === f.value ? "bg-white font-medium text-neutral-primary shadow-sm" : "text-neutral-secondary hover:text-neutral-primary"
                      )}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
                <div className="flex h-[35px] gap-1 rounded-lg border border-grey-300 bg-grey-200 p-[3px]" role="group" aria-label="Vista">
                  {(
                    [
                      { mode: "table", label: "Vista de tabla", Icon: LuAlignLeft },
                      { mode: "heatmap", label: "Mapa de calor", Icon: LuFlame },
                    ] as const
                  ).map(({ mode, label, Icon }) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setView(mode)}
                      aria-pressed={view === mode}
                      aria-label={label}
                      title={label}
                      className={clsx(
                        "flex w-8 cursor-pointer items-center justify-center rounded-md transition",
                        view === mode ? "bg-white text-neutral-primary shadow-sm" : "text-neutral-secondary hover:text-neutral-primary"
                      )}
                    >
                      <Icon className="size-4" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {view === "heatmap" ? (
              heatmapPoints.length === 0 ? (
                <EmptyState title="Aún no hay riesgos reevaluados" description="El mapa de calor usa la evaluación residual de los registros." />
              ) : (
                <RiskHeatmap points={heatmapPoints} scale={currentMethodology === "vep3x3" ? "3x3" : "5x5"} />
              )
            ) : filteredEvaluations.length === 0 ? (
              <EmptyState title="No encontramos registros" description="Prueba con otro término de búsqueda o estado." />
            ) : (
              <>
                <div className="overflow-x-auto rounded-xl border border-grey-300">
                  <table className="w-full min-w-[1200px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-grey-300">
                        {RECORD_HEADERS.map((h) => (
                          <th key={h} scope="col" className="px-3 py-2.5 font-medium text-neutral-primary">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {pageRows.map((row) => {
                        const { area, process } = splitProcess(row);
                        const { subprocess, task } = splitTask(row.task);
                        const state = recordState(row);
                        const items = rowMenu(row);
                        return (
                          <tr key={row.id} className="border-b border-grey-300 align-top text-neutral-secondary last:border-b-0">
                            <td className="whitespace-nowrap px-3 py-2.5 text-neutral-primary">{row.id}</td>
                            <td className="max-w-[140px] px-3 py-2.5">{area || "—"}</td>
                            <td className="max-w-[160px] px-3 py-2.5">{process || "—"}</td>
                            <td className="max-w-[140px] px-3 py-2.5">{subprocess || "—"}</td>
                            <td className="max-w-[200px] px-3 py-2.5 text-neutral-primary">
                              <span className="line-clamp-3">{task}</span>
                            </td>
                            <td className="px-3 py-2.5">
                              <Pill className={RECORD_STATE_STYLE[state]}>{state}</Pill>
                            </td>
                            <td className="max-w-[200px] px-3 py-2.5">
                              <span className="line-clamp-3">{row.hazard}</span>
                            </td>
                            <td className="max-w-[180px] px-3 py-2.5">
                              <span className="line-clamp-3" title={row.riskEvent}>
                                {riskCode(row.riskEvent)}
                              </span>
                            </td>
                            <td className="px-3 py-2.5">{row.probInitial}</td>
                            <td className="px-3 py-2.5">{row.sevInitial}</td>
                            <td className="px-3 py-2.5 font-medium text-neutral-primary">{row.riskInitial}</td>
                            <td className="px-3 py-2.5">
                              <Pill className={LEVEL_STYLE[row.initialLevel]}>{row.initialLevel}</Pill>
                            </td>
                            <td className="px-3 py-2.5">
                              {items.length > 0 && (
                                <ActionMenu
                                  items={items}
                                  trigger={({ open, toggle }) => (
                                    <button
                                      type="button"
                                      onClick={toggle}
                                      aria-haspopup="menu"
                                      aria-expanded={open}
                                      aria-label={`Acciones del registro ${row.id}`}
                                      className="flex size-8 cursor-pointer items-center justify-center rounded-lg border border-grey-300 text-neutral-primary hover:bg-grey-100"
                                    >
                                      <LuEllipsis className="size-4" />
                                    </button>
                                  )}
                                />
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-neutral-secondary">
                  <p>
                    Mostrando{" "}
                    <strong className="font-semibold text-neutral-primary">
                      {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, filteredEvaluations.length)}
                    </strong>{" "}
                    de <strong className="font-semibold text-neutral-primary">{filteredEvaluations.length}</strong> registros
                  </p>
                  {pageCount > 1 && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPage(currentPage - 1)}
                        disabled={currentPage === 1}
                        aria-label="Página anterior"
                        className="flex size-8 cursor-pointer items-center justify-center rounded-lg border border-grey-300 hover:bg-grey-100 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <LuChevronLeft className="size-4" />
                      </button>
                      <span>
                        {currentPage} / {pageCount}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPage(currentPage + 1)}
                        disabled={currentPage === pageCount}
                        aria-label="Página siguiente"
                        className="flex size-8 cursor-pointer items-center justify-center rounded-lg border border-grey-300 hover:bg-grey-100 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <LuChevronRight className="size-4" />
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(rowToDelete)}
        title="¿Eliminar registro?"
        description={`Se eliminará el registro ${rowToDelete?.id ?? ""} de la matriz. Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        tone="danger"
        onConfirm={() => {
          if (rowToDelete) updateEvaluationsAndSync(evaluations.filter((e) => e.id !== rowToDelete.id));
          setRowToDelete(null);
        }}
        onCancel={() => setRowToDelete(null)}
      />

      {/* =========================================================================
          MODAL: AGREGAR / EDITAR PELIGRO Y EVALUACIÓN
          ========================================================================= */}
      {isAddEvaluationOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-white w-full max-w-xl rounded-2xl shadow-lg border border-gray-100 p-6 relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setIsAddEvaluationOpen(false)}
              className="absolute top-5 right-5 text-gray-400 hover:text-gray-600 cursor-pointer"
            >
              <LuX className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold text-gray-900 mb-1">
              {editingRow ? "Editar Evaluación de Peligro" : "Agregar Peligro a la Matriz"}
            </h3>
            <p className="text-xs text-gray-500 mb-4">
              Identifica la tarea, el peligro asociado y define los controles obligatorios según DS 44.
            </p>

            <form onSubmit={handleSaveEvaluation} className="flex flex-col gap-3.5">
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">
                  Proceso / Área Operativa
                </label>
                <input
                  type="text"
                  required
                  value={formProcess}
                  onChange={(e) => setFormProcess(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl p-2.5 text-xs text-gray-800"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">
                  Tarea Específica Evaluada
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ej: Maniobras de izaje con grúa torre en altura"
                  value={formTask}
                  onChange={(e) => setFormTask(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl p-2.5 text-xs text-gray-800"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-gray-700 block mb-1">
                    Peligro Identificado
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: Falla en eslingas / Sobrecarga"
                    value={formHazard}
                    onChange={(e) => setFormHazard(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl p-2.5 text-xs text-gray-800"
                  />
                </div>

                <div>
                  <label className="text-xs font-semibold text-gray-700 block mb-1">
                    Evento / Consecuencia
                  </label>
                  <input
                    type="text"
                    placeholder="Ej: Caída de carga suspendida / Aplastamiento"
                    value={formRiskEvent}
                    onChange={(e) => setFormRiskEvent(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl p-2.5 text-xs text-gray-800"
                  />
                </div>
              </div>

              {/* Evaluación Inicial */}
              <div className="p-3.5 bg-red-50/50 border border-red-100 rounded-xl flex flex-col gap-2">
                <span className="text-xs font-bold text-red-900">
                  Evaluación de Riesgo Inicial (P × S = MR {formProb * formSev} - {calculateLevel(formProb * formSev)})
                </span>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-gray-700 block mb-1">
                      Probabilidad Inicial (1 a 5): {formProb}
                    </label>
                    <input
                      type="range"
                      min="1"
                      max="5"
                      value={formProb}
                      onChange={(e) => setFormProb(Number(e.target.value))}
                      className="w-full accent-red-600 cursor-pointer"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-gray-700 block mb-1">
                      Severidad Inicial (1 a 5): {formSev}
                    </label>
                    <input
                      type="range"
                      min="1"
                      max="5"
                      value={formSev}
                      onChange={(e) => setFormSev(Number(e.target.value))}
                      className="w-full accent-red-600 cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              {/* Jerarquía de Controles */}
              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">
                  Medidas de Control Preventivas (Jerarquía DS 44)
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Detalla las barreras duras, controles de ingeniería, procedimientos y EPP requeridos..."
                  value={formControls}
                  onChange={(e) => setFormControls(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl p-2.5 text-xs text-gray-800"
                />
              </div>

              {/* Evaluación Residual */}
              <div className="p-3.5 bg-emerald-50/50 border border-emerald-100 rounded-xl flex flex-col gap-2">
                <span className="text-xs font-bold text-emerald-900">
                  Evaluación de Riesgo Residual (P × S = ER {formProbRes * formSevRes} - {calculateLevel(formProbRes * formSevRes)})
                </span>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[11px] font-semibold text-gray-700 block mb-1">
                      Probabilidad Residual: {formProbRes}
                    </label>
                    <input
                      type="range"
                      min="1"
                      max="5"
                      value={formProbRes}
                      onChange={(e) => setFormProbRes(Number(e.target.value))}
                      className="w-full accent-teal-600 cursor-pointer"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-gray-700 block mb-1">
                      Severidad Residual: {formSevRes}
                    </label>
                    <input
                      type="range"
                      min="1"
                      max="5"
                      value={formSevRes}
                      onChange={(e) => setFormSevRes(Number(e.target.value))}
                      className="w-full accent-teal-600 cursor-pointer"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 block mb-1">
                  Estado de Implementación de los Controles
                </label>
                <select
                  value={formControlStatus}
                  onChange={(e) => setFormControlStatus(e.target.value as IperEvaluationRow["controlStatus"])}
                  className="w-full border border-gray-200 rounded-xl p-2.5 text-xs text-gray-800 bg-white"
                >
                  <option value="Implementado">Implementado</option>
                  <option value="En proceso">En proceso</option>
                  <option value="Pendiente">Pendiente</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsAddEvaluationOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-100 rounded-xl transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#F04438] hover:bg-[#D92D20] rounded-xl transition cursor-pointer shadow-xs"
                >
                  <LuSave className="w-4 h-4" />
                  {editingRow ? "Guardar Cambios" : "Agregar a la Matriz"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Documento IRL por Cargo */}
      {isIrlModalOpen && (
        <IrlDocumentModal
          matrix={matrix}
          evaluations={evaluations}
          acknowledgements={matrix.acknowledgements || []}
          onAcknowledgementsChange={(acks) =>
            onUpdateMatrix({ ...matrix, acknowledgements: acks })
          }
          onClose={() => setIsIrlModalOpen(false)}
        />
      )}
    </div>
  );
}
