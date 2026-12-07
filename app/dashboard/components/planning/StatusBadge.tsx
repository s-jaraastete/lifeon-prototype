import type { ActivityStatus } from "@/types/preventiveProgram";
import { Pill } from "../shared/ui";

const STATUS_STYLES: Record<ActivityStatus, string> = {
  Cumplida: "bg-green-100 text-green-700",
  Atrasada: "bg-red-error-100 text-red-error-600",
  "En curso": "bg-blue-100 text-blue-600",
  Pendiente: "bg-grey-200 text-neutral-secondary",
};

export function StatusBadge({ status }: { status: ActivityStatus }) {
  return <Pill className={STATUS_STYLES[status]}>{status}</Pill>;
}
