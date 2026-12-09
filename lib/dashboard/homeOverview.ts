import type { IperMatrixItem } from "../../app/dashboard/components/IperMatrixView.tsx";
import type { DashboardMenuKey } from "../../types/dashboardNav.ts";
import type { ProgramActivity } from "../../types/preventiveProgram.ts";
import type { TechnicalDocument } from "../../types/technicalDocs.ts";
import { daysFromToday, todayYmd } from "../preventive/activityStatus.ts";

export type RiskLevel = "Bajo" | "Medio" | "Alto" | "Crítico";

export interface RiskSummary {
  total: number;
  withControls: number;
  byLevel: Record<RiskLevel, number>;
  criticalWithoutControls: number;
  /** Matrices con riesgos críticos sin medidas, para el aviso de Nivel de riesgo. */
  matricesWithCriticalGaps: string[];
}

/** Riesgos evaluados en las matrices (nivel residual si existe, si no el inicial). */
export function summarizeRisks(matrices: IperMatrixItem[]): RiskSummary {
  const byLevel: Record<RiskLevel, number> = { Bajo: 0, Medio: 0, Alto: 0, Crítico: 0 };
  const gaps = new Set<string>();
  let total = 0;
  let withControls = 0;
  let criticalWithoutControls = 0;
  for (const matrix of matrices) {
    for (const ev of matrix.evaluations ?? []) {
      const level: RiskLevel = ev.residualLevel || ev.initialLevel || "Bajo";
      byLevel[level] += 1;
      total += 1;
      if (ev.controls?.trim()) withControls += 1;
      else if (level === "Crítico") {
        criticalWithoutControls += 1;
        gaps.add(matrix.name || matrix.code);
      }
    }
  }
  return { total, withControls, byLevel, criticalWithoutControls, matricesWithCriticalGaps: [...gaps] };
}

export interface DocsSummary {
  total: number;
  vigentes: number;
  inReview: number;
}

export function summarizeDocs(docs: TechnicalDocument[]): DocsSummary {
  const active = docs.filter((d) => d.status !== "Archivado");
  return {
    total: active.length,
    vigentes: active.filter((d) => d.status === "Vigente").length,
    inReview: active.filter((d) => d.status === "En Revisión" || d.status === "Revisado").length,
  };
}

export interface PendingItem {
  id: string;
  title: string;
  statusLabel: string;
  tone: "warning" | "error";
  code?: string;
  context: string;
  menu: DashboardMenuKey;
}

function since(iso: string | undefined, today: string): string {
  if (!iso) return "";
  const days = -daysFromToday(iso.slice(0, 10), today);
  if (days <= 0) return " hoy";
  return days === 1 ? " ayer" : ` hace ${days} días`;
}

const MATRIX_APPROVAL_STATUSES = new Set(["En revisión", "En aprobación"]);
const DOC_APPROVAL_STATUSES = new Set(["En Revisión", "Revisado"]);

/** Matrices y documentos esperando revisión o aprobación, del más antiguo al más reciente. */
export function buildApprovals(
  matrices: IperMatrixItem[],
  docs: TechnicalDocument[],
  today: string = todayYmd()
): PendingItem[] {
  const fromMatrices = matrices
    .filter((m) => MATRIX_APPROVAL_STATUSES.has(m.status))
    .map((m) => ({
      sortKey: m.updatedAt ?? "",
      item: {
        id: `iper-${m.id}`,
        title: m.name || m.title || m.code,
        statusLabel: `${m.status}${since(m.updatedAt, today)}`,
        tone: "warning" as const,
        code: m.code,
        context: ["Matriz IPER", m.responsible].filter(Boolean).join(" · "),
        menu: "iper" as const,
      },
    }));
  const fromDocs = docs
    .filter((d) => DOC_APPROVAL_STATUSES.has(d.status))
    .map((d) => ({
      sortKey: d.updatedAt,
      item: {
        id: `doc-${d.id}`,
        title: d.name,
        statusLabel: `${d.status === "Revisado" ? "Revisado" : "En revisión"}${since(d.updatedAt, today)}`,
        tone: "warning" as const,
        context: "Documentación técnica",
        menu: "techDocs" as const,
      },
    }));
  return [...fromMatrices, ...fromDocs].sort((a, b) => a.sortKey.localeCompare(b.sortKey)).map((x) => x.item);
}

const UPCOMING_DAYS = 15;

/** Actividades no cumplidas atrasadas o que vencen en los próximos 15 días, por fecha de término. */
export function buildDueActivities(activities: ProgramActivity[], today: string = todayYmd()): PendingItem[] {
  return activities
    .filter((a) => a.status !== "Cumplida" && a.endDate && daysFromToday(a.endDate, today) <= UPCOMING_DAYS)
    .sort((a, b) => a.endDate.localeCompare(b.endDate))
    .map((a) => {
      const days = daysFromToday(a.endDate, today);
      const statusLabel =
        days < 0
          ? `Atrasada hace ${-days} ${-days === 1 ? "día" : "días"}`
          : days === 0
            ? "Vence hoy"
            : `Vence en ${days} ${days === 1 ? "día" : "días"}`;
      return {
        id: `act-${a.id}`,
        title: a.name,
        statusLabel,
        tone: days < 0 ? ("error" as const) : ("warning" as const),
        code: a.code,
        context: ["Planificación y gestión", a.responsibleUserName].filter(Boolean).join(" · "),
        menu: "docs" as const,
      };
    });
}

export function percent(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 100) : 0;
}
