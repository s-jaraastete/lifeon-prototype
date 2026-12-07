import type { ActivityStatus, ProgramActivity } from "../../types/preventiveProgram.ts";

/** Local calendar date as YYYY-MM-DD (avoids the UTC shift of toISOString in the evening). */
export function todayYmd(now: Date = new Date()): string {
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${m}-${d}`;
}

/** Whole days from `today` to `ymd` (negative when `ymd` is in the past). */
export function daysFromToday(ymd: string, today: string = todayYmd()): number {
  const a = Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10));
  const b = Date.UTC(+ymd.slice(0, 4), +ymd.slice(5, 7) - 1, +ymd.slice(8, 10));
  return Math.round((b - a) / 86400000);
}

/** Status shown in the UI: an unfinished activity past its end date is "Atrasada". */
export function effectiveStatus(
  act: Pick<ProgramActivity, "status" | "endDate">,
  today: string = todayYmd()
): ActivityStatus {
  if (act.status === "Cumplida") return "Cumplida";
  if (act.endDate < today) return "Atrasada";
  return act.status === "Atrasada" ? "En curso" : act.status;
}

/** Status after registering progress `p` (0–100). */
export function statusForProgress(
  act: Pick<ProgramActivity, "endDate">,
  p: number,
  today: string = todayYmd()
): ActivityStatus {
  if (p >= 100) return "Cumplida";
  if (act.endDate < today) return "Atrasada";
  return p > 0 ? "En curso" : "Pendiente";
}

export function dueLabel(endDate: string, today: string = todayYmd()): string {
  const days = daysFromToday(endDate, today);
  if (days === 0) return "Vence hoy";
  if (days < 0) return `Venció hace ${-days} ${-days === 1 ? "día" : "días"}`;
  return `Vence en ${days} ${days === 1 ? "día" : "días"}`;
}
