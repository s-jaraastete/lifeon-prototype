"use client";

import { useMemo } from "react";
import clsx from "clsx";
import type { DashboardMenuKey } from "@/types/dashboardNav";
import type { OrgWorkCenter } from "@/types/orgStructure";
import { useIperMatrices } from "@/hooks/useIperMatrices";
import { usePreventiveProgram } from "@/hooks/usePreventiveProgram";
import { useTechnicalDocs } from "@/hooks/useTechnicalDocs";
import { useArtpHomeCounts } from "@/hooks/useArtp";
import { useSetupGuideProgress } from "@/hooks/useSetupGuideProgress";
import { useAccountProfile } from "@/hooks/useAccountProfile";
import { useLifeOnPreferences } from "@/hooks/useLifeOnPreferences";
import { buildApprovals, buildDueActivities, percent, summarizeDocs, summarizeRisks } from "@/lib/dashboard/homeOverview";
import ProgramProgressCard from "../planning/ProgramProgressCard";
import { Card, StatCard } from "../shared/ui";
import {
  GettingStartedCard,
  HomeBanner,
  ModuleStatusCard,
  MyDocumentsCard,
  PendingCard,
  ProgramEmptyCard,
  RiskLevelCard,
  type GettingStartedStep,
  type HomeDocument,
  type ModuleStatus,
} from "./HomeCards";

interface HomeViewProps {
  userFirstName: string;
  activeWorkplace: string;
  workCenters: OrgWorkCenter[];
  onNavigate: (key: DashboardMenuKey) => void;
  onOpenSetupGuide: () => void;
  onOpenTour: () => void;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Inicio (Figma › Dashboard · Administrador): variante «Inicial» hasta completar los primeros pasos, luego «Con avances». */
export default function HomeView({ userFirstName, activeWorkplace, workCenters, onNavigate, onOpenSetupGuide, onOpenTour }: HomeViewProps) {
  const { preferences } = useLifeOnPreferences();
  const { profile } = useAccountProfile();
  const { metricsMatrices, vigentesMatrices } = useIperMatrices(activeWorkplace, workCenters);
  const { activities, metrics } = usePreventiveProgram();
  const { documents, getTypeDefinition } = useTechnicalDocs();
  const { data: artp } = useArtpHomeCounts();
  const { steps: setupSteps } = useSetupGuideProgress();

  const risks = useMemo(() => summarizeRisks(metricsMatrices), [metricsMatrices]);
  const docs = useMemo(() => summarizeDocs(documents), [documents]);
  const approvals = useMemo(() => buildApprovals(metricsMatrices, documents), [metricsMatrices, documents]);
  const dueDates = useMemo(() => buildDueActivities(activities), [activities]);

  const setupDone = (id: string) => setupSteps.find((s) => s.id === id)?.complete ?? false;
  const gettingStarted: GettingStartedStep[] = [
    { label: "Completa el perfil de tu empresa", detail: "Logo, nombre de la organización y tu foto.", done: setupDone("profile"), action: { label: "Configurar", onClick: onOpenSetupGuide } },
    { label: "Define tu estructura organizacional", detail: "Centros de trabajo, áreas, procesos y cargos.", done: setupDone("structure"), action: { label: "Configurar", onClick: () => onNavigate("org") } },
    { label: "Invita a tu equipo", detail: "Agrega al menos un usuario más.", done: setupDone("users"), action: { label: "Invitar", onClick: () => onNavigate("users") } },
    { label: "Crea tu primera Matriz IPER", detail: "Identifica peligros y evalúa sus riesgos.", done: metricsMatrices.length > 0, action: { label: "Crear", onClick: () => onNavigate("iper") } },
    { label: "Planifica tu programa preventivo", detail: "Define las actividades del año.", done: activities.length > 0, action: { label: "Planificar", onClick: () => onNavigate("docs") } },
    { label: "Sube tu primer documento técnico", detail: "Reglamentos, procedimientos y planes.", done: docs.total > 0, action: { label: "Crear", onClick: () => onNavigate("techDocs") } },
  ];
  const isInitial = gettingStarted.some((s) => !s.done);

  const modules: ModuleStatus[] = [
    {
      name: "Matriz IPER",
      menu: "iper",
      value: percent(risks.withControls, risks.total),
      detail: risks.total ? `${risks.withControls} de ${plural(risks.total, "riesgo con medidas", "riesgos con medidas")}` : "Sin riesgos evaluados",
      alert: risks.criticalWithoutControls ? { text: plural(risks.criticalWithoutControls, "crítico sin medida", "críticos sin medida"), tone: "error" } : undefined,
    },
    {
      name: "Planificación y gestión preventiva",
      menu: "docs",
      value: percent(metrics.completedActivities, metrics.totalActivities),
      detail: metrics.totalActivities ? `${metrics.completedActivities} de ${plural(metrics.totalActivities, "actividad cumplida", "actividades cumplidas")}` : "Sin actividades planificadas",
      alert: metrics.overdueActivities ? { text: plural(metrics.overdueActivities, "atrasada", "atrasadas"), tone: "error" } : undefined,
    },
    {
      name: "Documentación técnica",
      menu: "techDocs",
      value: percent(docs.vigentes, docs.total),
      detail: docs.total ? `${docs.vigentes} de ${plural(docs.total, "documento vigente", "documentos vigentes")}` : "Sin documentos",
      alert: docs.inReview ? { text: `${docs.inReview} en revisión`, tone: "warning" } : undefined,
    },
  ];

  const myDocuments: HomeDocument[] = [
    ...vigentesMatrices.map((m) => ({ id: `iper-${m.id}`, title: m.name || m.title || m.code, meta: `Matriz IPER · ${m.code}`, menu: "iper" as const })),
    ...documents
      .filter((d) => d.status === "Vigente")
      .map((d) => ({ id: `doc-${d.id}`, title: d.name, meta: getTypeDefinition(d.documentType)?.label ?? "Documentación técnica", menu: "techDocs" as const })),
  ].slice(0, 6);

  const programTitle = `Avance del programa preventivo ${new Date().getFullYear()}`;
  const role = profile.data?.role;

  return (
    <div className="flex flex-col gap-3">
      <Card className="flex flex-col gap-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            {/* eslint-disable-next-line @next/next/no-img-element -- ilustración local de 2.7 KB exportada de Figma */}
            <img src="/images/dashboard/hola.png" alt="" width={42} height={42} className="size-[42px] shrink-0" />
            <div className="min-w-0">
              <h1 className="text-balance text-2xl font-semibold text-neutral-primary sm:text-[32px] sm:leading-[38px]">
                {isInitial ? `Bienvenido a LifeOn, ${userFirstName}` : `Hola de nuevo, ${userFirstName}`}
              </h1>
              <p className="text-sm text-neutral-secondary sm:text-base">
                Aquí tienes el resumen general y las actualizaciones de tu espacio de trabajo.
              </p>
            </div>
          </div>
          {preferences.organizationName && (
            <div className="flex items-center gap-2">
              {preferences.organizationLogo ? (
                // eslint-disable-next-line @next/next/no-img-element -- logo subido por la organización (data URL o URL externa)
                <img src={preferences.organizationLogo} alt="" className="size-[26px] rounded-md object-contain" />
              ) : (
                <span className="flex size-[26px] items-center justify-center rounded-md bg-grey-200 text-xs font-semibold text-neutral-secondary">
                  {preferences.organizationName.slice(0, 2).toUpperCase()}
                </span>
              )}
              <div className="text-right">
                <p className="text-sm font-medium text-neutral-primary">{preferences.organizationName}</p>
                {role && <p className="text-xs text-neutral-tertiary">{role}</p>}
              </div>
            </div>
          )}
        </div>

        <div id="tour-kpis" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Riesgos críticos" value={risks.byLevel["Crítico"]}>
            {risks.total === 0 ? (
              "Sin evaluaciones aún"
            ) : risks.criticalWithoutControls > 0 ? (
              <span className="text-red-error-600">{risks.criticalWithoutControls} sin medidas de control</span>
            ) : (
              "Todos con medidas de control"
            )}
          </StatCard>
          <StatCard label="Programa preventivo" value={metrics.totalActivities ? `${metrics.compliancePercentage}%` : "—"}>
            {metrics.totalActivities === 0 ? (
              "Aún no lo planificas"
            ) : metrics.overdueActivities > 0 ? (
              <span className="text-red-error-600">{plural(metrics.overdueActivities, "actividad atrasada", "actividades atrasadas")}</span>
            ) : (
              "Sin actividades atrasadas"
            )}
          </StatCard>
          <StatCard label="Documentos vigentes" value={docs.vigentes}>
            {docs.total === 0 ? (
              "Sube tu primer documento"
            ) : docs.inReview > 0 ? (
              <span className="text-yellow-600">{docs.inReview} en revisión</span>
            ) : (
              "Ninguno en revisión"
            )}
          </StatCard>
          <StatCard label="ARTP realizados" value={artp?.executionsCompletada ?? 0}>
            {artp && artp.executionsCompletada + artp.executionsPendiente > 0
              ? artp.executionsPendiente > 0
                ? <span className="text-yellow-600">{plural(artp.executionsPendiente, "pendiente", "pendientes")}</span>
                : "Sin pendientes"
              : "Sin registros aún"}
          </StatCard>
        </div>
      </Card>

      <div className={clsx("grid gap-3", "lg:grid-cols-[671fr_451fr]")}>
        {isInitial ? (
          <GettingStartedCard steps={gettingStarted} />
        ) : (
          <PendingCard approvals={approvals} dueDates={dueDates} onNavigate={onNavigate} />
        )}
        <ModuleStatusCard modules={modules} onNavigate={onNavigate} />
      </div>

      {myDocuments.length > 0 && <MyDocumentsCard documents={myDocuments} onNavigate={onNavigate} />}

      {activities.length > 0 ? (
        <ProgramProgressCard activities={activities} title={programTitle} showCategoryFilter={false} />
      ) : (
        <ProgramEmptyCard title={programTitle} onNavigate={onNavigate} />
      )}

      <HomeBanner onOpenTutorials={onOpenTour} />

      <div id="tour-risk-map">
        <RiskLevelCard risks={risks} matrices={metricsMatrices.length} onNavigate={onNavigate} />
      </div>
    </div>
  );
}
