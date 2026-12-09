"use client";

import { useState, type ReactNode } from "react";
import Image from "next/image";
import clsx from "clsx";
import { LuChartLine, LuChevronRight, LuCircleAlert, LuCircleCheck, LuFileText, LuShield } from "react-icons/lu";
import type { DashboardMenuKey } from "@/types/dashboardNav";
import type { PendingItem, RiskLevel, RiskSummary } from "@/lib/dashboard/homeOverview";
import { percent } from "@/lib/dashboard/homeOverview";
import { buttonClass, Card, CardHeader, LinkButton, ProgressBar } from "../shared/ui";

type Navigate = (key: DashboardMenuKey) => void;

const TONE_TEXT = { warning: "text-yellow-600", error: "text-red-error-600", neutral: "text-neutral-tertiary" } as const;

/** Estado vacío de tarjeta (Figma › Dashboard · Inicial): ícono, título, bajada y acción principal. */
function CardEmptyState({ icon, title, description, action }: { icon: ReactNode; title: string; description: string; action: ReactNode }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 px-4 py-10 text-center">
      <span className="text-secondary [&>svg]:size-8" aria-hidden>
        {icon}
      </span>
      <p className="text-base font-medium text-neutral-primary">{title}</p>
      <p className="max-w-xl text-sm text-neutral-secondary">{description}</p>
      <div className="pt-3">{action}</div>
    </div>
  );
}

// ---------------------------------------------------------------- pendientes

const PAGE = 4;

export function PendingCard({ approvals, dueDates, onNavigate }: { approvals: PendingItem[]; dueDates: PendingItem[]; onNavigate: Navigate }) {
  const [tab, setTab] = useState<"approvals" | "dueDates">("approvals");
  const tabs = [
    { id: "approvals" as const, label: `Aprobaciones (${approvals.length})`, items: approvals, noun: "pendientes de aprobación" },
    { id: "dueDates" as const, label: `Vencimientos (${dueDates.length})`, items: dueDates, noun: "vencimientos" },
  ];
  const current = tabs.find((t) => t.id === tab)!;
  const visible = current.items.slice(0, PAGE);

  return (
    <Card className="flex flex-col justify-between gap-5">
      <div className="flex flex-col gap-5">
        <CardHeader title="Pendientes de tu gestión" subtitle="Revisiones y aprobaciones de todos los módulos" />
        <div role="tablist" className="flex h-[35px] w-fit items-center gap-1 rounded-lg border border-grey-300 bg-grey-200 p-[3px]">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={t.id === tab}
              onClick={() => setTab(t.id)}
              className={clsx(
                "h-[29px] cursor-pointer whitespace-nowrap rounded-md px-1.5 text-sm transition",
                t.id === tab ? "bg-white font-medium text-neutral-primary" : "text-neutral-secondary hover:text-neutral-primary"
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
        {visible.length === 0 ? (
          <p className="rounded-xl bg-grey-100 p-6 text-center text-sm text-neutral-secondary">No tienes {current.noun}.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {visible.map((item) => (
              <li key={item.id} className="flex items-center gap-4 rounded-xl border border-grey-300 px-4 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-neutral-primary">{item.title}</p>
                  <p className="flex min-w-0 gap-2 text-xs">
                    <span className={clsx("shrink-0 font-medium", TONE_TEXT[item.tone])}>{item.statusLabel}</span>
                    {item.code && <span className="shrink-0 font-medium text-neutral-tertiary">{item.code}</span>}
                    <span className="truncate text-neutral-tertiary">{item.context}</span>
                  </p>
                </div>
                <button type="button" onClick={() => onNavigate(item.menu)} className={buttonClass("outline")}>
                  Revisar
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {current.items.length > 0 && (
        <p className="text-xs text-neutral-tertiary">
          Mostrando {visible.length} de {current.items.length} {current.noun}
        </p>
      )}
    </Card>
  );
}

// ---------------------------------------------------------------- primeros pasos

export interface GettingStartedStep {
  label: string;
  detail?: string;
  done: boolean;
  action?: { label: string; onClick: () => void };
}

export function GettingStartedCard({ steps }: { steps: GettingStartedStep[] }) {
  const done = steps.filter((s) => s.done).length;
  const nextIndex = steps.findIndex((s) => !s.done);
  return (
    <Card className="flex flex-col gap-5">
      <CardHeader title="Primeros pasos" subtitle="Configura tu empresa y prepara a tu equipo para empezar." />
      <div className="flex items-center gap-3">
        <ProgressBar value={percent(done, steps.length)} className="flex-1" />
        <p className="whitespace-nowrap text-sm font-medium text-neutral-primary">
          {done} de {steps.length} completados
        </p>
      </div>
      <ul className="flex flex-col gap-2">
        {steps.map((step, i) => (
          <li key={step.label} className="flex min-h-[64px] items-center gap-3 border-b border-grey-300 py-2.5">
            {step.done ? (
              <LuCircleCheck className="size-5 shrink-0 text-green-600" aria-label="Completado" />
            ) : (
              <LuCircleAlert className="size-5 shrink-0 text-yellow-600" aria-label="Pendiente" />
            )}
            <div className="min-w-0 flex-1">
              <p className="text-sm text-neutral-primary">{step.label}</p>
              {!step.done && step.detail && <p className="text-xs text-neutral-tertiary">{step.detail}</p>}
            </div>
            {i === nextIndex && step.action && (
              <LinkButton onClick={step.action.onClick}>{step.action.label}</LinkButton>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

// ---------------------------------------------------------------- estado por módulo

export interface ModuleStatus {
  name: string;
  menu: DashboardMenuKey;
  value: number;
  detail: string;
  alert?: { text: string; tone: "warning" | "error" };
}

export function ModuleStatusCard({ modules, onNavigate }: { modules: ModuleStatus[]; onNavigate: Navigate }) {
  return (
    <Card className="flex flex-col gap-5">
      <CardHeader title="Estado por módulo" subtitle="Indicadores clave de cada módulo" />
      <ul className="flex flex-col gap-3">
        {modules.map((m) => (
          <li key={m.name}>
            <button
              type="button"
              onClick={() => onNavigate(m.menu)}
              className="w-full cursor-pointer rounded-xl border border-grey-300 p-4 text-left transition hover:border-grey-400"
            >
              <p className="truncate text-sm font-medium text-neutral-primary">{m.name}</p>
              <div className="flex items-center gap-2">
                <ProgressBar value={m.value} className="flex-1" />
                <span className="text-xs text-neutral-primary">{m.value}%</span>
              </div>
              <p className="flex gap-2 text-xs">
                <span className="flex-1 text-neutral-tertiary">{m.detail}</span>
                {m.alert && <span className={clsx("whitespace-nowrap font-medium", TONE_TEXT[m.alert.tone])}>{m.alert.text}</span>}
              </p>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

// ---------------------------------------------------------------- mis documentos

export interface HomeDocument {
  id: string;
  title: string;
  meta: string;
  menu: DashboardMenuKey;
}

export function MyDocumentsCard({ documents, onNavigate }: { documents: HomeDocument[]; onNavigate: Navigate }) {
  return (
    <Card className="flex flex-col gap-5">
      <CardHeader
        title="Mis documentos"
        subtitle="Documentos vigentes de tu organización"
        action={<LinkButton onClick={() => onNavigate("techDocs")}>Ver todos</LinkButton>}
      />
      <ul className="grid gap-3 md:grid-cols-2">
        {documents.map((doc) => (
          <li key={doc.id}>
            <button
              type="button"
              onClick={() => onNavigate(doc.menu)}
              className="flex w-full cursor-pointer items-center gap-3 rounded-xl border border-grey-300 p-3 text-left transition hover:border-grey-400"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-secondary">
                <LuFileText className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-neutral-primary">{doc.title}</span>
                <span className="block truncate text-xs text-neutral-secondary">{doc.meta}</span>
              </span>
              <span className="flex size-[35px] shrink-0 items-center justify-center rounded-lg border border-grey-300 text-neutral-secondary">
                <LuChevronRight className="size-5" aria-hidden />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

// ---------------------------------------------------------------- avance del programa (vacío)

export function ProgramEmptyCard({ title, onNavigate }: { title: string; onNavigate: Navigate }) {
  return (
    <Card className="flex flex-col">
      <CardHeader title={title} subtitle="Verás tu avance real frente a lo planificado." />
      <CardEmptyState
        icon={<LuChartLine />}
        title="Aún no planificas tu programa preventivo"
        description="Define las actividades del año y sigue aquí su avance real frente a lo planificado."
        action={
          <button type="button" onClick={() => onNavigate("docs")} className={buttonClass("brand")}>
            Planificar programa
          </button>
        }
      />
    </Card>
  );
}

// ---------------------------------------------------------------- banner

export function HomeBanner({ onOpenTutorials }: { onOpenTutorials: () => void }) {
  return (
    <section className="relative isolate flex min-h-[190px] flex-col justify-center gap-4 overflow-hidden rounded-2xl bg-primary px-6 py-6">
      <Image src="/images/banner-inicio1.png" alt="" fill sizes="(min-width: 1024px) 1134px, 100vw" className="-z-10 object-cover object-right" />
      <h2 className="max-w-[540px] text-3xl font-semibold leading-tight text-white sm:text-[40px] sm:leading-[46px]">
        Saca el máximo provecho a LifeOn.
      </h2>
      <button
        type="button"
        onClick={onOpenTutorials}
        className="inline-flex w-fit cursor-pointer items-center gap-1 text-base font-medium text-white hover:underline"
      >
        Ver tutoriales
        <LuChevronRight className="size-5" aria-hidden />
      </button>
    </section>
  );
}

// ---------------------------------------------------------------- nivel de riesgo

const RISK_LEVELS: { level: RiskLevel; label: string; color: string }[] = [
  { level: "Bajo", label: "Tolerable", color: "bg-secondary" },
  { level: "Medio", label: "Moderado", color: "bg-blue-500" },
  { level: "Alto", label: "Importante", color: "bg-yellow-500" },
  { level: "Crítico", label: "Intolerable", color: "bg-red-error-500" },
];

function gapLocation(names: string[]): string {
  if (names.length === 1) return `la Matriz IPER · ${names[0]}`;
  if (names.length === 2) return `las matrices ${names[0]} y ${names[1]}`;
  return `las matrices ${names.slice(0, 2).join(", ")} y ${names.length - 2} más`;
}

export function RiskLevelCard({ risks, matrices, onNavigate }: { risks: RiskSummary; matrices: number; onNavigate: Navigate }) {
  if (risks.total === 0) {
    return (
      <Card className="flex flex-col">
        <CardHeader title="Nivel de riesgo" subtitle="Se calcula a partir de tu Matriz IPER." />
        <CardEmptyState
          icon={<LuShield />}
          title="Sin riesgos evaluados"
          description="Cuando crees tu Matriz IPER verás aquí cómo se distribuyen tus riesgos."
          action={
            <button type="button" onClick={() => onNavigate("iper")} className={buttonClass("brand")}>
              Crear matriz
            </button>
          }
        />
      </Card>
    );
  }

  return (
    <Card className="flex flex-col gap-5">
      <CardHeader
        title="Nivel de riesgo"
        subtitle={`${risks.total} ${risks.total === 1 ? "riesgo evaluado" : "riesgos evaluados"} en ${matrices} ${matrices === 1 ? "matriz" : "matrices"}`}
        action={<LinkButton onClick={() => onNavigate("iper")}>Ver todas</LinkButton>}
      />
      <div className="flex h-3 gap-0.5 overflow-hidden rounded-md" aria-hidden>
        {RISK_LEVELS.filter((r) => risks.byLevel[r.level] > 0).map((r) => (
          <div key={r.level} className={r.color} style={{ flexGrow: risks.byLevel[r.level] }} />
        ))}
      </div>
      <ul className="flex flex-col gap-3.5">
        {RISK_LEVELS.map((r) => (
          <li key={r.level} className="flex items-center gap-2 text-sm">
            <span className={clsx("size-2.5 shrink-0 rounded-full", r.color)} aria-hidden />
            <span className="flex-1 text-neutral-secondary">{r.label}</span>
            <span className="font-semibold text-neutral-primary">{risks.byLevel[r.level]}</span>
            <span className="w-11 text-right text-neutral-tertiary">{percent(risks.byLevel[r.level], risks.total)}%</span>
          </li>
        ))}
      </ul>
      {risks.criticalWithoutControls > 0 && (
        <div className="flex gap-2 rounded-lg bg-grey-200 p-3 text-sm">
          <LuCircleAlert className="mt-0.5 size-[18px] shrink-0 text-blue-600" aria-hidden />
          <div className="flex flex-col gap-1">
            <p className="font-medium text-neutral-primary">
              {risks.criticalWithoutControls}{" "}
              {risks.criticalWithoutControls === 1 ? "riesgo crítico sin medidas de control" : "riesgos críticos sin medidas de control"}
            </p>
            <p className="text-neutral-secondary">
              Están en {gapLocation(risks.matricesWithCriticalGaps)}. Asigna medidas para reducir su nivel de riesgo.
            </p>
          </div>
        </div>
      )}
    </Card>
  );
}
