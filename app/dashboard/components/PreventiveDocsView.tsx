"use client";

import { useMemo, useState, type ReactNode } from "react";
import Image from "next/image";
import clsx from "clsx";
import { LuChevronDown, LuDownload, LuEllipsis, LuEye, LuPlus, LuUpload } from "react-icons/lu";
import { usePreventiveProgram } from "@/hooks/usePreventiveProgram";
import { usePreventivePlanInfo } from "@/hooks/usePreventivePlanInfo";
import { useLifeOnPreferences } from "@/hooks/useLifeOnPreferences";
import { useOrgStructure } from "@/hooks/useOrgStructure";
import { useUsers } from "@/hooks/useUsers";
import { daysFromToday, effectiveStatus, todayYmd } from "@/lib/preventive/activityStatus";
import { downloadProgramTemplateXlsx } from "@/lib/preventive/programTemplate";
import type { PreventivePlanInfo } from "@/lib/repositories/planningRepository";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import type { ProgramActivity, ProgressRecord } from "@/types/preventiveProgram";
import ProgramImportModal from "./ProgramImportModal";
import PreventivePlanningOnboardingModal from "./PreventivePlanningOnboardingModal";
import ActivitiesTable from "./planning/ActivitiesTable";
import ActivityDetail from "./planning/ActivityDetail";
import ActivityFormModal, { type ActivityFormValues } from "./planning/ActivityFormModal";
import PlanningDashboard, { DUE_SOON_DAYS, type TableShortcut } from "./planning/PlanningDashboard";
import ProgramDocumentModal from "./planning/ProgramDocumentModal";
import ProgramInfoPanel from "./planning/ProgramInfoPanel";
import ProgressRecordModal, { type ProgressSubmit } from "./planning/ProgressRecordModal";
import {
  ActionMenu,
  buttonClass,
  ConfirmDialog,
  EmptyState,
  formatDateTime,
  LinkButton,
  PlanningToast,
  type ToastState,
} from "./planning/ui";

type Tab = "dashboard" | "table" | "info";

type Confirm =
  | { kind: "activity"; activity: ProgramActivity }
  | { kind: "record"; activityId: string; record: ProgressRecord }
  | null;

const DEFAULT_SCOPE =
  "El presente programa aplica obligatoriamente a todos los centros de trabajo, faenas, instalaciones, personal directo, empresas contratistas y subcontratistas vinculadas a los procesos de la organización.";

function defaultObjective(company: string, year: string): string {
  return `Establecer la estructura sistemática de directrices, actividades, controles y verificaciones para la Gestión de Riesgos Laborales en ${company} durante el período ${year}, asegurando la protección eficaz de la vida y salud de los trabajadores, la mejora continua de las condiciones laborales y el estricto cumplimiento normativo según DS 44, Ley 16.744 y estándares técnicos aplicables.`;
}

function nextActivityCode(activities: ProgramActivity[]): string {
  const max = activities.reduce((n, a) => Math.max(n, Number(/^ACT-(\d+)$/.exec(a.code ?? "")?.[1] ?? 0)), 0);
  return `ACT-${String(Math.max(max, activities.length) + 1).padStart(2, "0")}`;
}

function StatCard({ label, value, children }: { label: string; value: string | number; children?: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-[22px] border border-grey-300 bg-white p-5">
      <p className="truncate text-sm font-medium text-neutral-secondary">{label}</p>
      <p className="truncate text-[32px] font-semibold leading-[38px] text-neutral-primary">{value}</p>
      {children && <div className="flex min-h-5 items-center text-xs font-medium text-neutral-secondary">{children}</div>}
    </div>
  );
}

export default function PreventiveDocsView() {
  const { preferences, currentUser, configurePreventivePlanningModule } = useLifeOnPreferences();
  const {
    activities,
    metrics,
    addActivity,
    updateActivity,
    deleteActivity,
    registerProgress,
    updateProgressRecord,
    deleteProgressRecord,
    getEvidenceUrl,
    generateBaseProgram,
    importExistingProgramActivities,
  } = usePreventiveProgram();
  const { workCenters, areas, positions, users } = useOrgStructure();
  const { users: platformUsers } = useUsers();
  const { info: storedInfo, saveInfo } = usePreventivePlanInfo(currentUser.orgId);

  const [tab, setTab] = useState<Tab>("dashboard");
  const [shortcut, setShortcut] = useState<TableShortcut>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [form, setForm] = useState<{ key: number; activity: ProgramActivity | null } | null>(null);
  const [progressModal, setProgressModal] = useState<{ key: number; activityId: string; record: ProgressRecord | null } | null>(null);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<ToastState>(null);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isDocumentOpen, setIsDocumentOpen] = useState(false);
  const [hasDismissedOnboarding, setHasDismissedOnboarding] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);

  const isModuleConfigured = preferences.moduleConfigurations?.preventivePlanning?.configured ?? false;
  const hasProgram = isModuleConfigured || activities.length > 0;
  const companyName = preferences.organizationName || currentUser.orgName || "tu empresa";
  const today = todayYmd();
  const year = today.slice(0, 4);

  const info: PreventivePlanInfo = {
    name: storedInfo?.name || `Programa de prevención de riesgos ${year}`,
    plannerName: storedInfo?.plannerName || currentUser.name || "",
    objective: storedInfo?.objective || defaultObjective(companyName, year),
    scope: storedInfo?.scope || DEFAULT_SCOPE,
  };

  const kpis = useMemo(() => {
    let completed = 0;
    let inProgress = 0;
    let overdue = 0;
    let dueSoon = 0;
    for (const a of activities) {
      const s = effectiveStatus(a, today);
      if (s === "Cumplida") completed++;
      else if (s === "Atrasada") overdue++;
      else {
        if (s === "En curso") inProgress++;
        if (daysFromToday(a.endDate, today) <= DUE_SOON_DAYS) dueSoon++;
      }
    }
    const total = activities.length;
    return { total, completed, inProgress, overdue, dueSoon, compliance: total ? Math.round((completed / total) * 100) : 0 };
  }, [activities, today]);

  const selected = activities.find((a) => a.id === selectedId) ?? null;
  const progressActivity = progressModal ? activities.find((a) => a.id === progressModal.activityId) ?? null : null;

  const notify = (tone: "success" | "error", message: string) => setToast({ tone, message });
  const openForm = (activity: ProgramActivity | null) => setForm({ key: Date.now(), activity });
  const openProgress = (activityId: string, record: ProgressRecord | null = null) =>
    setProgressModal({ key: Date.now(), activityId, record });
  const showTable = (next: TableShortcut) => {
    setShortcut(next);
    setSelectedId(null);
    setTab("table");
  };

  const handleSubmitActivity = (values: ActivityFormValues) => {
    const editing = form?.activity;
    setForm(null);
    try {
      if (editing) {
        updateActivity(editing.id, values);
        notify("success", "Actividad actualizada con éxito");
      } else {
        addActivity({ ...values, code: nextActivityCode(activities), status: "Pendiente", progress: 0 });
        notify("success", "Actividad agregada con éxito");
      }
    } catch {
      notify("error", editing ? "No pudimos actualizar la actividad. Por favor vuelve a intentarlo" : "No pudimos agregar la actividad. Por favor vuelve a intentarlo");
    }
  };

  const handleSubmitProgress = async (values: ProgressSubmit): Promise<boolean> => {
    if (!progressModal) return false;
    const { activityId, record } = progressModal;
    const ok = record
      ? await updateProgressRecord(activityId, record.id, values)
      : await registerProgress(activityId, { toProgress: values.toProgress, comment: values.comment, files: values.newFiles });
    if (ok) notify("success", record ? "Registro de avance actualizado" : "Avance registrado con éxito");
    else notify("error", "No pudimos guardar el avance. Por favor vuelve a intentarlo");
    return ok;
  };

  const handleConfirm = async () => {
    if (!confirm) return;
    if (confirm.kind === "activity") {
      deleteActivity(confirm.activity.id);
      if (selectedId === confirm.activity.id) setSelectedId(null);
      setConfirm(null);
      notify("success", "Actividad eliminada");
      return;
    }
    setBusy(true);
    const ok = await deleteProgressRecord(confirm.activityId, confirm.record.id);
    setBusy(false);
    setConfirm(null);
    notify(ok ? "success" : "error", ok ? "Registro de avance eliminado" : "No pudimos eliminar el registro. Por favor vuelve a intentarlo");
  };

  const handleSaveInfo = async (next: PreventivePlanInfo): Promise<boolean> => {
    try {
      await saveInfo(next);
      notify("success", "Información del programa actualizada");
      return true;
    } catch {
      notify("error", "No pudimos guardar la información. Por favor vuelve a intentarlo");
      return false;
    }
  };

  const confirmCopy = (() => {
    if (confirm?.kind === "activity") {
      return {
        title: `¿Eliminar la actividad “${confirm.activity.name}”?`,
        description: "Se eliminarán también sus registros de avance y evidencias. Esta acción no se puede deshacer.",
        confirmLabel: "Eliminar actividad",
      };
    }
    if (confirm?.kind === "record") {
      const n = confirm.record.evidences.length;
      return {
        title: "¿Eliminar registro de avance?",
        description: `Se eliminará el registro del ${formatDateTime(confirm.record.createdAt)} junto a ${n === 1 ? "su evidencia" : `sus ${n} evidencias`}. El avance de la actividad volverá a ${confirm.record.fromProgress}%.`,
        confirmLabel: "Eliminar registro",
      };
    }
    return { title: "", description: "", confirmLabel: "" };
  })();

  const programMenu = (
    <ActionMenu
      trigger={({ toggle, open }) => (
        <button
          type="button"
          onClick={toggle}
          aria-label="Acciones del programa"
          aria-expanded={open}
          className="flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-primary text-primary hover:bg-primary/5"
        >
          <LuEllipsis className="size-4" />
        </button>
      )}
      items={[
        { label: "Ver programa", icon: <LuEye />, onClick: () => setIsDocumentOpen(true) },
        { label: "Importar actividades", icon: <LuUpload />, onClick: () => setIsImportModalOpen(true) },
        { label: "Descargar plantilla", icon: <LuDownload />, onClick: downloadProgramTemplateXlsx },
      ]}
    />
  );

  return (
    <div className="flex flex-col gap-3 font-[family-name:var(--font-poppins)]">
      <PreventivePlanningOnboardingModal
        isOpen={(!hasProgram && !hasDismissedOnboarding) || isOnboardingOpen}
        onClose={() => {
          setHasDismissedOnboarding(true);
          setIsOnboardingOpen(false);
        }}
        onSelectOption={(hasExisting, setupMode) => {
          configurePreventivePlanningModule(hasExisting, setupMode);
          setIsOnboardingOpen(false);
          setHasDismissedOnboarding(true);
          if (setupMode === "create_base") generateBaseProgram(areas[0]?.name, users[0]?.name);
          else setIsImportModalOpen(true);
        }}
      />

      {selected ? (
        <ActivityDetail
          activity={selected}
          onBack={() => setSelectedId(null)}
          onRegisterProgress={() => openProgress(selected.id)}
          onEditRecord={(record) => openProgress(selected.id, record)}
          onDeleteRecord={(record) => setConfirm({ kind: "record", activityId: selected.id, record })}
          onDelete={() => setConfirm({ kind: "activity", activity: selected })}
          getEvidenceUrl={getEvidenceUrl}
          onDownloadError={() => notify("error", "No pudimos descargar el archivo. Por favor vuelve a intentarlo")}
        />
      ) : (
        <>
          <section className="flex flex-col gap-5 rounded-2xl bg-white p-5 shadow-[0_6px_8px_rgba(0,0,0,0.02)]">
            <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
              <div className="flex items-start gap-4">
                <Image src="/images/planning/pgp-icon.png" alt="" width={53} height={54} className="size-[54px] shrink-0 object-contain" />
                <div className="max-w-[466px]">
                  <h1 className="text-2xl font-semibold text-neutral-primary">Planificación y Gestión Preventiva</h1>
                  <p className="text-base text-neutral-secondary">
                    Diseña, ejecuta y monitorea el avance del plan de prevención de riesgos de tu empresa.
                  </p>
                </div>
              </div>
              {hasProgram && (
                <div className="flex flex-wrap items-center gap-2.5">
                  {/* shortcut: single program per organization; becomes a real selector when archived programs exist. */}
                  <div className="flex h-10 w-full items-center gap-2 rounded-lg border border-grey-700 bg-white px-3 sm:w-[289px]">
                    <span className="min-w-0 flex-1 truncate text-base text-neutral-secondary" title={info.name}>
                      {info.name}
                    </span>
                    <span className="shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">Vigente</span>
                    <LuChevronDown className="size-5 shrink-0 text-neutral-tertiary" aria-hidden />
                  </div>
                  {programMenu}
                  <button type="button" onClick={() => openForm(null)} className={buttonClass("brand")}>
                    <LuPlus className="size-4" />
                    Nueva actividad
                  </button>
                </div>
              )}
            </div>

            {hasProgram && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <StatCard label="Cumplimiento" value={`${kpis.compliance}%`}>
                  {kpis.total ? `${kpis.completed} de ${kpis.total} cumplidas` : "Aún no tienes actividades"}
                </StatCard>
                <StatCard label="En curso" value={kpis.inProgress}>
                  En ejecución
                </StatCard>
                <StatCard label="Atrasadas" value={kpis.overdue}>
                  {kpis.overdue > 0 && (
                    <LinkButton tone="error" onClick={() => showTable("Atrasada")}>
                      Ver actividades
                    </LinkButton>
                  )}
                </StatCard>
                <StatCard label="Próximas a vencer" value={kpis.dueSoon}>
                  {kpis.dueSoon > 0 && <LinkButton onClick={() => showTable("dueSoon")}>Ver actividades</LinkButton>}
                </StatCard>
              </div>
            )}
          </section>

          {!hasProgram ? (
            <section className="rounded-2xl bg-white p-5">
              <EmptyState
                title="Aún no hay un programa vigente"
                description="Importa tu programa de trabajo o créalo manualmente para comenzar a planificar."
              >
                <div className="flex flex-wrap justify-center gap-3">
                  <button type="button" onClick={() => setIsImportModalOpen(true)} className={buttonClass("outlineBrand")}>
                    <LuUpload className="size-4" />
                    Importar programa
                  </button>
                  <button type="button" onClick={() => openForm(null)} className={buttonClass("brand")}>
                    <LuPlus className="size-4" />
                    Crear manualmente
                  </button>
                </div>
              </EmptyState>
            </section>
          ) : (
            <>
              <nav className="flex overflow-x-auto rounded-2xl bg-white p-5" aria-label="Secciones del programa">
                {(
                  [
                    ["dashboard", "Dashboard"],
                    ["table", `Tabla operativa (${activities.length})`],
                    ["info", "Información del programa"],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTab(id)}
                    aria-current={tab === id ? "page" : undefined}
                    className={clsx(
                      "h-[29px] shrink-0 cursor-pointer whitespace-nowrap border-b px-5 text-base transition-colors",
                      tab === id
                        ? "border-teal-700 font-medium text-neutral-primary"
                        : "border-transparent text-neutral-secondary hover:text-neutral-primary"
                    )}
                  >
                    {label}
                  </button>
                ))}
              </nav>

              {tab === "info" ? (
                <ProgramInfoPanel info={info} canEdit={isSupabaseConfigured()} onSave={handleSaveInfo} />
              ) : activities.length === 0 ? (
                <section className="rounded-2xl bg-white p-5">
                  <EmptyState title="Aún no tienes actividades" description="Comienza creando tu primera actividad">
                    <button type="button" onClick={() => openForm(null)} className={buttonClass("brand")}>
                      <LuPlus className="size-4" />
                      Crear actividad
                    </button>
                  </EmptyState>
                </section>
              ) : tab === "dashboard" ? (
                <PlanningDashboard activities={activities} onOpenActivity={setSelectedId} onShowTable={showTable} />
              ) : (
                <ActivitiesTable
                  activities={activities}
                  shortcut={shortcut}
                  onClearShortcut={() => setShortcut(null)}
                  onOpen={setSelectedId}
                  onEdit={openForm}
                  onRegisterProgress={(a) => openProgress(a.id)}
                  onDelete={(activity) => setConfirm({ kind: "activity", activity })}
                />
              )}
            </>
          )}
        </>
      )}

      {form && (
        <ActivityFormModal
          key={form.key}
          open
          activity={form.activity}
          areas={areas}
          positions={positions}
          users={users}
          onClose={() => setForm(null)}
          onSubmit={handleSubmitActivity}
        />
      )}

      {progressModal && progressActivity && (
        <ProgressRecordModal
          key={progressModal.key}
          activity={progressActivity}
          record={progressModal.record}
          onClose={() => setProgressModal(null)}
          onSubmit={handleSubmitProgress}
        />
      )}

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirmCopy.title}
        description={confirmCopy.description}
        confirmLabel={confirmCopy.confirmLabel}
        busy={busy}
        onConfirm={() => void handleConfirm()}
        onCancel={() => setConfirm(null)}
      />

      {isDocumentOpen && (
        <ProgramDocumentModal
          activities={activities}
          metrics={metrics}
          companyName={companyName}
          responsiblePerson={info.plannerName || "Experto en Prevención de Riesgos"}
          objective={info.objective}
          scope={info.scope}
          year={year}
          onClose={() => setIsDocumentOpen(false)}
        />
      )}

      <ProgramImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        workCenters={workCenters}
        areas={areas}
        positions={positions}
        users={users}
        platformUsers={platformUsers}
        onConfirmImport={(imported) => {
          importExistingProgramActivities(imported);
          configurePreventivePlanningModule(true, "upload_existing");
        }}
        onDownloadTemplate={downloadProgramTemplateXlsx}
      />

      <PlanningToast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
