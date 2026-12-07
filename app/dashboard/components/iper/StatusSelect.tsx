import { LuChevronDown } from "react-icons/lu";
import type { IperWorkflowStatus } from "@/lib/iper/workflow";
import { MATRIX_STATUS_STYLES } from "./MatrixStatusBadge";

const STATUSES = Object.keys(MATRIX_STATUS_STYLES) as IperWorkflowStatus[];

/** Filtro "Estado: Todos" de las listas del módulo. */
export default function StatusSelect({
  value,
  onChange,
}: {
  value: IperWorkflowStatus | "Todos";
  onChange: (value: IperWorkflowStatus | "Todos") => void;
}) {
  return (
    <label className="relative flex h-[35px] w-full items-center rounded-lg border border-grey-300 bg-white md:w-[201px]">
      <span className="pointer-events-none absolute left-3 text-sm text-neutral-primary">Estado:</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as IperWorkflowStatus | "Todos")}
        aria-label="Filtrar por estado"
        className="h-full w-full cursor-pointer appearance-none rounded-lg bg-transparent pl-[66px] pr-9 text-sm text-neutral-primary outline-none focus:ring-2 focus:ring-secondary/30"
      >
        <option value="Todos">Todos</option>
        {STATUSES.map((s) => (
          <option key={s} value={s}>
            {s}
          </option>
        ))}
      </select>
      <LuChevronDown className="pointer-events-none absolute right-3 size-5 text-neutral-tertiary" aria-hidden />
    </label>
  );
}
