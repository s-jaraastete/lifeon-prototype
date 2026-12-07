"use client";

import { useMemo, useState, type ReactNode } from "react";
import clsx from "clsx";
import { LuArrowRight, LuChevronRight, LuCloudDownload, LuMessageSquareDot, LuSearch } from "react-icons/lu";
import { useIperMatrixEvents } from "@/hooks/useIperWorkflow";
import { expiryInfo, versionLabel, type IperWorkflowStatus } from "@/lib/iper/workflow";
import { downloadIperHistoryXlsx } from "@/lib/iper/exportMatrixXlsx";
import { getIperEvidenceUrl, type IperMatrixEvent } from "@/lib/repositories/iperWorkflowRepository";
import { buttonClass, EmptyState } from "../shared/ui";
import MatrixStatusBadge from "./MatrixStatusBadge";
import StatusSelect from "./StatusSelect";
import { formatEventDate, WorkflowEventModal } from "./WorkflowDialogs";
import { HISTORY_ACTION } from "./workflowCopy";

type HistoryAction = keyof typeof HISTORY_ACTION;

export interface HistoryRow {
  id: string;
  version: string;
  status: IperWorkflowStatus;
  createdAt: string;
  actorName: string;
  actorRole: string | null;
  action: string;
  event: IperMatrixEvent | null;
}

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

function longDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "—" : `${d.getDate()} de ${MONTHS[d.getMonth()]} de ${d.getFullYear()}`;
}

function actionLabel(e: IperMatrixEvent): string {
  if (e.action === "enviar_revision" && (e.fromStatus === "Observada" || e.fromStatus === "Rechazada")) return "Subsanación de observaciones";
  if (e.action === "aprobar" && e.versionLabel !== "V 1.0") return "Aprobación y publicación nueva versión";
  return HISTORY_ACTION[e.action as HistoryAction] ?? e.action;
}

const ROLE_AVATAR: Record<string, string> = {
  Aprobador: "bg-green-400",
  Revisor: "bg-lavender-400",
  Elaborador: "bg-red-error-400",
};

function Actor({ name, role }: { name: string; role: string | null }) {
  if (name === "Sistema") return <span className="text-neutral-primary">Sistema</span>;
  return (
    <div className="flex items-center gap-2">
      <span
        className={clsx(
          "flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white",
          ROLE_AVATAR[role ?? ""] ?? "bg-grey-500"
        )}
        aria-hidden
      >
        {name.trim().charAt(0).toUpperCase() || "?"}
      </span>
      <div className="min-w-0">
        <p className="truncate text-neutral-primary">{name}</p>
        {role && <p className="text-neutral-tertiary">{role}</p>}
      </div>
    </div>
  );
}

function SummaryCard({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-[22px] border border-grey-300 bg-white p-5">
      <p className="text-sm font-medium text-neutral-secondary">{label}</p>
      {children}
    </div>
  );
}

/** Historial y trazabilidad: eventos del flujo más el vencimiento de vigencia, del más reciente al más antiguo. */
export default function MatrixHistoryPage({
  matrixName,
  matrixCode,
  status,
  versionMajor,
  revision,
  expiresAt,
  dbMatrixId,
  localEvents,
  onBackToList,
  onOpenMatrix,
  onDownloadError,
}: {
  matrixName: string;
  matrixCode: string;
  status: IperWorkflowStatus;
  versionMajor: number;
  revision: number;
  expiresAt?: string | null;
  /** Id en la base de datos; null en modo local. */
  dbMatrixId: string | null;
  localEvents: IperMatrixEvent[];
  onBackToList: () => void;
  onOpenMatrix: () => void;
  onDownloadError: () => void;
}) {
  const query = useIperMatrixEvents(dbMatrixId);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<IperWorkflowStatus | "Todos">("Todos");
  const [viewing, setViewing] = useState<IperMatrixEvent | null>(null);
  const [now] = useState(() => Date.now());

  const events = useMemo(() => (dbMatrixId ? (query.data ?? []) : localEvents), [dbMatrixId, query.data, localEvents]);

  const rows = useMemo<HistoryRow[]>(() => {
    const list: HistoryRow[] = events.map((e) => ({
      id: e.id,
      version: e.versionLabel,
      status: e.toStatus,
      createdAt: e.createdAt,
      actorName: e.actorName,
      actorRole: e.actorRole,
      action: actionLabel(e),
      event: e.comment || e.attachments.length > 0 ? e : null,
    }));
    // El vencimiento no es un paso del flujo: se deriva de la fecha de vigencia.
    if (expiresAt && Date.parse(expiresAt) < now && versionMajor > 0) {
      list.push({
        id: "vencimiento",
        version: `V ${versionMajor}.0`,
        status: "Vencida",
        createdAt: expiresAt,
        actorName: "Sistema",
        actorRole: null,
        action: HISTORY_ACTION.vencimiento,
        event: null,
      });
    }
    return list.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }, [events, expiresAt, versionMajor, now]);

  const filtered = rows.filter(
    (r) =>
      (statusFilter === "Todos" || r.status === statusFilter) &&
      r.actorName.toLowerCase().includes(search.trim().toLowerCase())
  );

  const latest = rows[0];
  const latestEvent = events[0];
  const revisions = events.filter((e) => e.action === "enviar_revision").length;
  const expiry = expiryInfo(status, expiresAt);

  return (
    <div className="flex flex-col gap-3 font-[family-name:var(--font-poppins)]">
      <section className="flex flex-col gap-5 rounded-2xl bg-white p-5 shadow-[0_6px_8px_rgba(0,0,0,0.02)]">
        <nav aria-label="Ruta" className="flex flex-wrap items-center gap-2 text-sm text-neutral-tertiary">
          <button type="button" onClick={onBackToList} className="cursor-pointer hover:text-neutral-primary">
            Matriz IPER
          </button>
          <LuChevronRight className="size-4" aria-hidden />
          <button type="button" onClick={onOpenMatrix} className="max-w-[260px] cursor-pointer truncate hover:text-neutral-primary">
            {matrixName}
          </button>
          <LuChevronRight className="size-4" aria-hidden />
          <span className="font-medium text-neutral-primary">Historial de cambios</span>
        </nav>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-semibold text-neutral-primary">Historial y trazabilidad de la matriz</h1>
          <button
            type="button"
            onClick={() => downloadIperHistoryXlsx(matrixCode, matrixName, filtered)}
            disabled={filtered.length === 0}
            className={buttonClass("outlineBrand")}
          >
            <LuCloudDownload className="size-4" />
            Exportar
          </button>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <SummaryCard label="Versión actual">
            <p className="text-[32px] font-semibold leading-[38px] text-neutral-primary">{versionLabel(status, versionMajor, revision)}</p>
            <div className="flex items-center justify-between gap-2 text-xs text-neutral-secondary">
              <span>{expiry.label.replace(/^Vencimiento:\s*/, "")}</span>
              <MatrixStatusBadge status={status} />
            </div>
          </SummaryCard>
          <SummaryCard label="Última actualización">
            <p className="text-xl font-medium text-neutral-primary">{latest ? longDate(latest.createdAt) : "—"}</p>
            {latestEvent?.fromStatus && (
              <div className="flex items-center gap-2">
                <MatrixStatusBadge status={latestEvent.fromStatus} />
                <LuArrowRight className="size-4 text-neutral-secondary" aria-hidden />
                <MatrixStatusBadge status={latestEvent.toStatus} />
              </div>
            )}
          </SummaryCard>
          <SummaryCard label="Revisiones totales">
            <p className="text-[32px] font-semibold leading-[38px] text-neutral-primary">{revisions}</p>
          </SummaryCard>
        </div>
      </section>

      <section className="flex flex-col gap-5 rounded-2xl bg-white p-5">
        <div className="flex flex-col gap-3 md:flex-row">
          <label className="flex h-[35px] flex-1 items-center gap-2 rounded-lg border border-grey-300 px-3 focus-within:border-secondary">
            <LuSearch className="size-4 shrink-0 text-neutral-tertiary" aria-hidden />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por responsable"
              aria-label="Buscar por responsable"
              className="min-w-0 flex-1 bg-transparent text-sm text-neutral-primary outline-none placeholder:text-neutral-tertiary"
            />
          </label>
          <StatusSelect value={statusFilter} onChange={setStatusFilter} />
        </div>

        {dbMatrixId && query.isLoading ? (
          <p className="py-16 text-center text-sm text-neutral-secondary">Cargando historial…</p>
        ) : dbMatrixId && query.isError ? (
          <EmptyState title="No pudimos cargar el historial" description="Revisa tu conexión y vuelve a intentarlo." />
        ) : rows.length === 0 ? (
          <EmptyState
            title="Aún no hay movimientos"
            description="Los envíos, observaciones y aprobaciones de esta matriz aparecerán aquí."
          />
        ) : (
          <>
            <div className="overflow-x-auto rounded-xl border border-grey-300">
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead>
                  <tr className="border-b border-grey-300">
                    {["Versión", "Estado", "Fecha y hora", "Responsable", "Acción", "Comentario"].map((h) => (
                      <th key={h} scope="col" className="px-4 py-3 font-medium text-neutral-primary">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((r) => (
                    <tr key={r.id} className="border-b border-grey-300 text-neutral-secondary last:border-b-0">
                      <td className="whitespace-nowrap px-4 py-2 text-neutral-primary">{r.version}</td>
                      <td className="px-4 py-2">
                        <MatrixStatusBadge status={r.status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-2 text-neutral-primary">{formatEventDate(r.createdAt)}</td>
                      <td className="px-4 py-2">
                        <Actor name={r.actorName} role={r.actorRole} />
                      </td>
                      <td className="px-4 py-2">{r.action}</td>
                      <td className="px-4 py-2 text-center">
                        {r.event ? (
                          <button
                            type="button"
                            onClick={() => setViewing(r.event)}
                            aria-label={`Ver comentario de ${r.action}`}
                            className="inline-flex size-8 cursor-pointer items-center justify-center rounded-lg border border-grey-300 text-neutral-primary hover:bg-grey-100"
                          >
                            <LuMessageSquareDot className="size-4" />
                          </button>
                        ) : (
                          "-"
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-sm text-neutral-secondary">
              Mostrando <strong className="font-semibold text-neutral-primary">{filtered.length}</strong> de{" "}
              <strong className="font-semibold text-neutral-primary">{rows.length}</strong> elementos
            </p>
          </>
        )}
      </section>

      {viewing && (
        <WorkflowEventModal
          event={viewing}
          onClose={() => setViewing(null)}
          getUrl={getIperEvidenceUrl}
          onDownloadError={onDownloadError}
        />
      )}
    </div>
  );
}
