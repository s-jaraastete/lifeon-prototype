import type { IperEvaluationRow } from "@/app/dashboard/components/IperMatrixDetailView";

export type RecordState = "Evaluado" | "Borrador" | "No iniciado";

type RecordFields = Pick<IperEvaluationRow, "probInitial" | "sevInitial" | "probResidual" | "sevResidual" | "controls">;

/** Los registros no guardan estado propio: se deriva de qué tan completa está su evaluación. */
export function recordState(row: RecordFields): RecordState {
  if (!row.probInitial || !row.sevInitial) return "No iniciado";
  return row.controls?.trim() && row.probResidual && row.sevResidual ? "Evaluado" : "Borrador";
}

/** El asistente guarda "Área › Proceso"; los registros importados traen el área aparte. */
export function splitProcess(row: Pick<IperEvaluationRow, "process" | "area">): { area: string; process: string } {
  const [first, ...rest] = row.process.split(" › ");
  return rest.length ? { area: row.area || first, process: rest.join(" › ") } : { area: row.area || "", process: row.process };
}

/** El asistente guarda "[Subproceso] Tarea". */
export function splitTask(value: string): { subprocess: string; task: string } {
  const match = /^\[([^\]]+)\]\s*(.*)$/.exec(value);
  return match ? { subprocess: match[1], task: match[2] } : { subprocess: "", task: value };
}

/** "[R-05] Caída (Seguridad)" → "R-05". */
export function riskCode(riskEvent: string): string {
  return /^\[([^\]]+)\]/.exec(riskEvent)?.[1] ?? riskEvent;
}
