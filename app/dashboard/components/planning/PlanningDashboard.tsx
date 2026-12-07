"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import { LuCircleAlert } from "react-icons/lu";
import { daysFromToday, dueLabel, effectiveStatus, todayYmd } from "@/lib/preventive/activityStatus";
import type { ActivityStatus, ProgramActivity } from "@/types/preventiveProgram";
import ProgramProgressCard from "./ProgramProgressCard";
import { buttonClass, Card, CardHeader, formatYmd, LinkButton, ProgressBar } from "../shared/ui";

export const DUE_SOON_DAYS = 15;

export type TableShortcut = "Atrasada" | "dueSoon" | null;

interface Props {
  activities: ProgramActivity[];
  onOpenActivity: (id: string) => void;
  onShowTable: (shortcut: TableShortcut) => void;
}

const LEGEND: { status: ActivityStatus; label: string; color: string }[] = [
  { status: "Cumplida", label: "Cumplidas", color: "bg-secondary" },
  { status: "En curso", label: "En curso", color: "bg-blue-500" },
  { status: "Pendiente", label: "Pendientes", color: "bg-grey-300" },
  { status: "Atrasada", label: "Atrasadas", color: "bg-red-error-500" },
];

interface GroupStat {
  name: string;
  total: number;
  completed: number;
  overdue: number;
  dueSoon: number;
}

function groupBy(activities: ProgramActivity[], key: (a: ProgramActivity) => string, today: string): GroupStat[] {
  const map = new Map<string, GroupStat>();
  for (const a of activities) {
    const name = key(a);
    const g = map.get(name) ?? { name, total: 0, completed: 0, overdue: 0, dueSoon: 0 };
    const status = effectiveStatus(a, today);
    g.total++;
    if (status === "Cumplida") g.completed++;
    else if (status === "Atrasada") g.overdue++;
    else if (daysFromToday(a.endDate, today) <= DUE_SOON_DAYS) g.dueSoon++;
    map.set(name, g);
  }
  return Array.from(map.values()).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, "es"));
}

function GroupCard({ group }: { group: GroupStat }) {
  const pct = Math.round((group.completed / group.total) * 100);
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-grey-300 p-4">
      <p className="truncate text-sm font-medium text-neutral-primary" title={group.name}>
        {group.name}
      </p>
      <div className="flex items-center gap-2">
        <ProgressBar value={pct} className="flex-1" />
        <span className="w-9 text-right text-xs text-neutral-primary">{pct}%</span>
      </div>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-neutral-tertiary">
          {group.completed} de {group.total} completadas
        </span>
        {group.overdue > 0 ? (
          <span className="font-medium text-red-error-600">
            {group.overdue} {group.overdue === 1 ? "atrasada" : "atrasadas"}
          </span>
        ) : group.dueSoon > 0 ? (
          <span className="font-medium text-yellow-600">{group.dueSoon} por vencer</span>
        ) : null}
      </div>
    </div>
  );
}

function GroupsCard({
  title,
  subtitle,
  groups,
  columns,
  preview,
}: {
  title: string;
  subtitle: string;
  groups: GroupStat[];
  columns: 1 | 2;
  preview: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? groups : groups.slice(0, preview);
  return (
    <Card className="flex flex-col gap-5">
      <CardHeader
        title={title}
        subtitle={subtitle}
        action={
          groups.length > preview && (
            <LinkButton onClick={() => setExpanded((v) => !v)}>{expanded ? "Ver menos" : "Ver todas"}</LinkButton>
          )
        }
      />
      <div className={clsx("grid gap-3", columns === 2 && "sm:grid-cols-2")}>
        {visible.map((g) => (
          <GroupCard key={g.name} group={g} />
        ))}
      </div>
    </Card>
  );
}

export default function PlanningDashboard({ activities, onOpenActivity, onShowTable }: Props) {
  const today = todayYmd();
  const [attentionTab, setAttentionTab] = useState<"overdue" | "dueSoon">("overdue");

  const { overdue, dueSoon, counts, pace, categories, areas } = useMemo(() => {
    const withStatus = activities.map((a) => ({ a, status: effectiveStatus(a, today) }));
    const overdueList = withStatus
      .filter((x) => x.status === "Atrasada")
      .map((x) => x.a)
      .sort((a, b) => a.endDate.localeCompare(b.endDate));
    const dueSoonList = withStatus
      .filter((x) => x.status !== "Cumplida" && x.status !== "Atrasada")
      .map((x) => x.a)
      .filter((a) => daysFromToday(a.endDate, today) <= DUE_SOON_DAYS)
      .sort((a, b) => a.endDate.localeCompare(b.endDate));

    const byStatus = Object.fromEntries(LEGEND.map((l) => [l.status, 0])) as Record<ActivityStatus, number>;
    withStatus.forEach((x) => byStatus[x.status]++);

    const remaining = activities.length - byStatus.Cumplida;
    const lastEnd = activities.reduce((max, a) => (a.endDate > max ? a.endDate : max), "");
    const daysLeft = lastEnd ? daysFromToday(lastEnd, today) : 0;
    const weeks = Math.max(1, Math.ceil(daysLeft / 7));

    return {
      overdue: overdueList,
      dueSoon: dueSoonList,
      counts: byStatus,
      pace: { remaining, weeks, perWeek: Math.ceil(remaining / weeks), lastEnd, ended: daysLeft < 0 },
      categories: groupBy(activities, (a) => a.category, today),
      areas: groupBy(activities, (a) => a.areaName || "Sin área", today),
    };
  }, [activities, today]);

  const list = attentionTab === "overdue" ? overdue : dueSoon;
  const total = activities.length;
  const updatedAt = new Date().toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" });

  return (
    <div className="flex flex-col gap-3">
      <ProgramProgressCard activities={activities} />

      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_450px]">
        <Card className="flex flex-col gap-5">
          <CardHeader
            title="Actividades que requieren atención"
            subtitle="Ordenadas por urgencia"
            action={
              <LinkButton onClick={() => onShowTable(attentionTab === "overdue" ? "Atrasada" : "dueSoon")}>
                Ver todas
              </LinkButton>
            }
          />
          <div className="flex h-[35px] w-fit gap-1 rounded-lg border border-grey-300 bg-grey-200 p-[3px]" role="tablist">
            {[
              { key: "overdue" as const, label: `Atrasadas (${overdue.length})` },
              { key: "dueSoon" as const, label: `Próximas a vencer (${dueSoon.length})` },
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={attentionTab === tab.key}
                onClick={() => setAttentionTab(tab.key)}
                className={clsx(
                  "cursor-pointer rounded-md px-1.5 text-sm",
                  attentionTab === tab.key ? "bg-white font-medium text-neutral-primary" : "text-neutral-secondary"
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
          {list.length === 0 ? (
            <p className="rounded-xl bg-grey-100 p-6 text-center text-sm text-neutral-secondary">
              {attentionTab === "overdue" ? "No hay actividades atrasadas." : "No hay actividades próximas a vencer."}
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {list.slice(0, 4).map((a) => (
                <li key={a.id} className="flex items-center gap-4 rounded-xl border border-grey-300 px-4 py-3.5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-neutral-primary">{a.name}</p>
                    <div className="flex items-center gap-2 overflow-hidden whitespace-nowrap text-xs">
                      <span
                        className={clsx(
                          "font-medium",
                          attentionTab === "overdue" ? "text-red-error-600" : "text-yellow-600"
                        )}
                      >
                        {dueLabel(a.endDate, today)}
                      </span>
                      {a.code && <span className="font-medium text-neutral-tertiary">{a.code}</span>}
                      <span className="truncate text-neutral-tertiary">
                        {a.category}
                        {a.responsibleUserName ? ` · ${a.responsibleUserName}` : ""}
                      </span>
                    </div>
                  </div>
                  <button type="button" onClick={() => onOpenActivity(a.id)} className={buttonClass("outline")}>
                    Gestionar
                  </button>
                </li>
              ))}
            </ul>
          )}
          {list.length > 0 && (
            <p className="text-xs text-neutral-tertiary">
              Mostrando {Math.min(4, list.length)} de {list.length} actividades{" "}
              {attentionTab === "overdue" ? "atrasadas" : "próximas a vencer"}
            </p>
          )}
        </Card>

        <Card className="flex flex-col justify-between gap-5">
          <div className="flex flex-col gap-5">
            <CardHeader
              title="Estado de las actividades"
              subtitle={`${total} actividades programadas`}
              action={<LinkButton onClick={() => onShowTable(null)}>Ver todas</LinkButton>}
            />
            <div className="flex h-3 gap-0.5 overflow-hidden rounded-md">
              {LEGEND.map((l) =>
                counts[l.status] > 0 ? (
                  <div key={l.status} className={l.color} style={{ flexGrow: counts[l.status] }} />
                ) : null
              )}
            </div>
            <ul className="flex flex-col gap-3.5">
              {LEGEND.map((l) => (
                <li key={l.status} className="flex items-center gap-2 text-sm">
                  <span className={clsx("size-2.5 rounded-full", l.color)} />
                  <span className="flex-1 text-neutral-secondary">{l.label}</span>
                  <span className="font-semibold text-neutral-primary">{counts[l.status]}</span>
                  <span className="w-11 text-right text-neutral-tertiary">
                    {total ? Math.round((counts[l.status] / total) * 100) : 0}%
                  </span>
                </li>
              ))}
            </ul>
            {pace.remaining > 0 && pace.lastEnd && (
              <div className="flex gap-2 rounded-lg bg-grey-200 p-3 text-sm">
                <LuCircleAlert className="mt-0.5 size-[18px] shrink-0 text-blue-600" />
                <div className="flex flex-col gap-1">
                  <p className="font-medium text-neutral-primary">Ritmo necesario para cumplir a tiempo</p>
                  <p className="text-neutral-secondary">
                    {pace.ended
                      ? `El programa terminó el ${formatYmd(pace.lastEnd).slice(0, 6)} con ${pace.remaining} actividades sin cerrar.`
                      : `Quedan ${pace.remaining} actividades en ${pace.weeks} ${pace.weeks === 1 ? "semana" : "semanas"}: necesitas cerrar ${pace.perWeek} por semana para terminar el ${formatYmd(pace.lastEnd).slice(0, 6)}.`}
                  </p>
                </div>
              </div>
            )}
          </div>
          <p className="text-xs text-neutral-tertiary">Actualizado hoy, {updatedAt}</p>
        </Card>
      </div>

      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_450px]">
        <GroupsCard
          title="Cumplimiento por categoría"
          subtitle={`Avance en los ${categories.length} ejes preventivos del programa`}
          groups={categories}
          columns={2}
          preview={6}
        />
        <GroupsCard
          title="Cumplimiento por área"
          subtitle="Avance por frente de trabajo"
          groups={areas}
          columns={1}
          preview={3}
        />
      </div>
    </div>
  );
}
