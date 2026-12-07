import type { IperWorkflowStatus } from "@/lib/iper/workflow";
import { Pill } from "../shared/ui";

export const MATRIX_STATUS_STYLES: Record<IperWorkflowStatus, string> = {
  Vigente: "bg-green-100 text-green-700",
  "En revisión": "bg-blue-100 text-blue-600",
  Borrador: "bg-grey-200 text-neutral-secondary",
  "No iniciado": "bg-grey-200 text-neutral-secondary",
  Observada: "bg-yellow-100 text-yellow-700",
  "En aprobación": "bg-lavender-100 text-lavender-600",
  "En actualización": "bg-sky-100 text-sky-700",
  Vencida: "bg-red-error-100 text-red-error-600",
  Rechazada: "bg-red-error-100 text-red-error-600",
};

export default function MatrixStatusBadge({ status }: { status: IperWorkflowStatus }) {
  return <Pill className={MATRIX_STATUS_STYLES[status]}>{status}</Pill>;
}
