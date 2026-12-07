"use client";

import clsx from "clsx";
import { LuEllipsis, LuEllipsisVertical, LuMapPin, LuUserRound } from "react-icons/lu";
import type { ExpiryTone, IperWorkflowStatus } from "@/lib/iper/workflow";
import { ActionMenu, type MenuItem } from "../shared/ui";
import MatrixStatusBadge from "./MatrixStatusBadge";

export interface MatrixListRow {
  id: string;
  code: string;
  name: string;
  workCenter: string;
  responsible: string;
  records: number | string;
  intolerable: number | string;
  status: IperWorkflowStatus;
  expiry: { label: string; tone: ExpiryTone };
  menu: MenuItem[];
}

const EXPIRY_TEXT: Record<ExpiryTone, string> = {
  neutral: "text-neutral-tertiary",
  warning: "text-yellow-600",
  danger: "text-red-error-600",
};

/** Sin publicar no hay vencimiento que mostrar: el texto corto de la tabla lo dice. */
function expiryLabel(label: string): string {
  return label.replace(/^Vencimiento:\s*/, "");
}

function MenuButton({ items, label, vertical }: { items: MenuItem[]; label: string; vertical?: boolean }) {
  return (
    // El menú vive dentro de la fila/tarjeta clickeable: sus clics no deben abrir la matriz.
    <div onClick={(e) => e.stopPropagation()}>
      <ActionMenu
        items={items}
        trigger={({ open, toggle }) => (
          <button
            type="button"
            onClick={toggle}
            aria-haspopup="menu"
            aria-expanded={open}
            aria-label={`Acciones de ${label}`}
            className={clsx(
              "flex shrink-0 cursor-pointer items-center justify-center rounded-lg border border-grey-300 text-neutral-primary transition hover:bg-grey-100",
              vertical ? "size-6" : "size-8"
            )}
          >
            {vertical ? <LuEllipsisVertical className="size-3.5" /> : <LuEllipsis className="size-4" />}
          </button>
        )}
      />
    </div>
  );
}

export function MatrixCardGrid({ rows, onOpen }: { rows: MatrixListRow[]; onOpen: (id: string) => void }) {
  return (
    <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {rows.map((row) => (
        <li
          key={row.id}
          onClick={() => onOpen(row.id)}
          className="flex cursor-pointer flex-col gap-3 rounded-[22px] border border-grey-300 bg-white p-5 transition hover:border-grey-500 hover:shadow-[0_6px_16px_-4px_rgba(0,0,0,0.06)]"
        >
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-xs text-neutral-secondary">{row.code}</span>
              <div className="flex shrink-0 items-center gap-2.5">
                <MatrixStatusBadge status={row.status} />
                <MenuButton items={row.menu} label={row.name} vertical />
              </div>
            </div>
            <button
              type="button"
              className="line-clamp-2 h-[52px] cursor-pointer text-left text-lg font-medium leading-[26px] text-neutral-primary"
              title={row.name}
            >
              {row.name}
            </button>
            <div className="flex flex-col gap-0.5 text-xs text-neutral-secondary">
              <p className="flex min-w-0 items-center gap-1">
                <LuMapPin className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">{row.workCenter || "—"}</span>
              </p>
              <p className="flex min-w-0 items-center gap-1">
                <LuUserRound className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">{row.responsible || "—"}</span>
              </p>
            </div>
          </div>
          <dl className="flex items-stretch rounded-xl border border-grey-300 p-2.5 text-center">
            <div className="flex flex-1 flex-col items-center">
              <dt className="text-[10px] font-medium leading-[18px] text-neutral-secondary">Registros</dt>
              <dd className="text-base font-medium text-neutral-primary">{row.records}</dd>
            </div>
            <span className="w-px bg-grey-300" aria-hidden />
            <div className="flex flex-1 flex-col items-center">
              <dt className="text-[10px] font-medium leading-[18px] text-neutral-secondary">Intolerables</dt>
              <dd className="text-base font-medium text-neutral-primary">{row.intolerable}</dd>
            </div>
          </dl>
          <p className={clsx("mt-auto border-t border-grey-300 pt-2 text-right text-[10px] font-medium leading-[18px]", EXPIRY_TEXT[row.expiry.tone])}>
            {row.expiry.label}
          </p>
        </li>
      ))}
    </ul>
  );
}

const HEADERS = ["Código", "Nombre Matriz", "Centro de trabajo", "Responsable", "Registros", "Riesgos intolerables", "Vence", "Estado", "Acciones"];

export function MatrixTable({ rows, onOpen }: { rows: MatrixListRow[]; onOpen: (id: string) => void }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-grey-300">
      <table className="w-full min-w-[1000px] text-left text-sm">
        <thead>
          <tr className="border-b border-grey-300">
            {HEADERS.map((h) => (
              <th key={h} scope="col" className="px-4 py-2.5 font-medium text-neutral-primary">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.id}
              onClick={() => onOpen(row.id)}
              className="cursor-pointer border-b border-grey-300 text-neutral-secondary last:border-b-0 hover:bg-grey-100"
            >
              <td className="whitespace-nowrap px-4 py-2.5">{row.code}</td>
              <td className="max-w-[240px] px-4 py-2.5 font-medium text-neutral-primary">
                <span className="line-clamp-2">{row.name}</span>
              </td>
              <td className="max-w-[220px] px-4 py-2.5">
                <span className="line-clamp-2">{row.workCenter || "—"}</span>
              </td>
              <td className="max-w-[180px] px-4 py-2.5">
                <span className="line-clamp-2">{row.responsible || "—"}</span>
              </td>
              <td className="px-4 py-2.5">{row.records}</td>
              <td className="px-4 py-2.5">{row.intolerable}</td>
              <td className={clsx("whitespace-nowrap px-4 py-2.5", row.expiry.tone !== "neutral" && EXPIRY_TEXT[row.expiry.tone])}>
                {expiryLabel(row.expiry.label)}
              </td>
              <td className="px-4 py-2.5">
                <MatrixStatusBadge status={row.status} />
              </td>
              <td className="px-4 py-2.5">
                <MenuButton items={row.menu} label={row.name} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
