"use client";

import { useState, type ReactNode } from "react";
import clsx from "clsx";
import { LuChevronRight, LuDownload, LuEllipsis, LuPencil, LuTrash2, LuTrendingUp } from "react-icons/lu";
import { effectiveStatus } from "@/lib/preventive/activityStatus";
import type { ActivityEvidence, ProgramActivity, ProgressRecord } from "@/types/preventiveProgram";
import FileTypeIcon from "./FileTypeIcon";
import { ActionMenu, buttonClass, formatBytes, formatDateTime, formatYmd, ProgressBar } from "../shared/ui";
import { StatusBadge } from "./StatusBadge";

interface Props {
  activity: ProgramActivity;
  onBack: () => void;
  onRegisterProgress: () => void;
  onEditRecord: (record: ProgressRecord) => void;
  onDeleteRecord: (record: ProgressRecord) => void;
  onDelete: () => void;
  getEvidenceUrl: (path: string) => Promise<string | null>;
  onDownloadError: () => void;
}

function Avatar({ name }: { name: string }) {
  return (
    <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-primary-300 text-[10px] font-semibold text-white">
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

function InfoField({ label, value, wide }: { label: string; value?: ReactNode; wide?: boolean }) {
  return (
    <div className={clsx("flex flex-col gap-0.5", wide && "sm:col-span-2")}>
      <dt className="text-sm text-neutral-tertiary">{label}</dt>
      <dd className="text-base text-neutral-primary">{value || "—"}</dd>
    </div>
  );
}

function EvidenceChip({
  evidence,
  getUrl,
  onError,
}: {
  evidence: ActivityEvidence;
  getUrl: (path: string) => Promise<string | null>;
  onError: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const download = async () => {
    if (!evidence.url) return;
    setBusy(true);
    const url = await getUrl(evidence.url);
    setBusy(false);
    if (url) window.location.assign(url);
    else onError();
  };
  return (
    <div className="flex min-w-0 max-w-full items-center gap-3 rounded-xl border border-grey-300 py-2 pl-2.5 pr-2">
      <FileTypeIcon name={evidence.name} size="sm" />
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-neutral-primary">{evidence.name}</p>
        <p className="text-[10px] text-neutral-tertiary">{formatBytes(evidence.fileSize) || evidence.type}</p>
      </div>
      {evidence.url && (
        <button
          type="button"
          onClick={() => void download()}
          disabled={busy}
          aria-label={`Descargar ${evidence.name}`}
          className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-grey-300 text-neutral-secondary hover:bg-grey-100 disabled:opacity-50"
        >
          <LuDownload className="size-4" />
        </button>
      )}
    </div>
  );
}

export default function ActivityDetail({
  activity,
  onBack,
  onRegisterProgress,
  onEditRecord,
  onDeleteRecord,
  onDelete,
  getEvidenceUrl,
  onDownloadError,
}: Props) {
  const status = effectiveStatus(activity);
  const records = activity.progressRecords ?? [];
  const legacyEvidences = activity.evidences ?? [];
  const isComplete = activity.progress >= 100;

  return (
    <div className="flex flex-col gap-3">
      <header className="flex flex-col gap-3 rounded-2xl bg-white p-5">
        <nav aria-label="Ruta" className="flex flex-wrap items-center gap-2 text-sm text-neutral-tertiary">
          <button type="button" onClick={onBack} className="cursor-pointer hover:text-neutral-primary hover:underline">
            Planificación y Gestión Preventiva
          </button>
          <LuChevronRight className="size-4" />
          <span className="max-w-[320px] truncate">{activity.name}</span>
          <LuChevronRight className="size-4" />
          <span className="font-medium text-neutral-primary">Ver detalle</span>
        </nav>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-medium text-neutral-primary">{activity.name}</h1>
          <StatusBadge status={status} />
        </div>
        <p className="text-base text-neutral-secondary">
          {[activity.code, activity.category].filter(Boolean).join(" · ")}
        </p>
      </header>

      <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_340px]">
        <section className="flex flex-col gap-4 rounded-2xl bg-white p-5">
          <div className="rounded-2xl border border-grey-300 p-5">
            <h2 className="mb-5 text-lg font-medium text-neutral-primary">Información de la actividad</h2>
            <dl className="grid gap-x-6 gap-y-5 sm:grid-cols-2">
              <InfoField label="Nombre de la actividad" value={activity.name} />
              <InfoField label="Código" value={activity.code} />
              <InfoField label="Categoría" value={activity.category} />
              <InfoField label="Periodicidad" value={activity.periodicity} />
              <InfoField
                label="Responsable"
                value={
                  activity.responsibleUserName && (
                    <span className="flex items-center gap-1.5">
                      <Avatar name={activity.responsibleUserName} />
                      {activity.responsibleUserName}
                    </span>
                  )
                }
              />
              <InfoField label="Cargo responsable" value={activity.responsiblePositionName} />
              <InfoField label="Área" value={activity.areaName} wide />
              <InfoField label="Fecha de inicio" value={formatYmd(activity.startDate)} />
              <InfoField label="Fecha de término" value={formatYmd(activity.endDate)} />
              <InfoField label="Objetivo" value={activity.objective} wide />
              <InfoField label="Descripción u observaciones" value={activity.description || activity.observations} wide />
            </dl>
          </div>

          <div className="rounded-2xl border border-grey-300 p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-medium text-neutral-primary">Avance y evidencias</h2>
              <span className="text-xs text-neutral-primary">{activity.progress}%</span>
            </div>
            <ProgressBar value={activity.progress} className="mt-2 h-2" />
            <p className="mt-2 border-b border-grey-300 pb-4 text-xs text-neutral-tertiary">
              {records.length === 0
                ? "Aún no hay registros de avance"
                : `${records.length} ${records.length === 1 ? "registro" : "registros"} de avance · Último: ${formatDateTime(records[0].createdAt)}`}
            </p>

            {records.length > 0 && (
              <ol className="mt-4 flex flex-col">
                {records.map((r, i) => {
                  const isLatest = i === 0;
                  return (
                    <li key={r.id} className="relative flex gap-4 pb-6 last:pb-0">
                      {i < records.length - 1 && (
                        <span className="absolute left-[5px] top-4 h-full w-px bg-grey-300" aria-hidden />
                      )}
                      <span
                        className={clsx(
                          "relative mt-1.5 size-[11px] shrink-0 rounded-full border-2 border-secondary",
                          isLatest ? "bg-secondary" : "bg-white"
                        )}
                        aria-hidden
                      />
                      <div className="flex min-w-0 flex-1 flex-col gap-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-base font-medium text-neutral-primary">
                            {r.fromProgress}% → {r.toProgress}%
                          </span>
                          <span className="rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-medium text-green-700">
                            {r.toProgress - r.fromProgress >= 0 ? "+" : ""}
                            {r.toProgress - r.fromProgress}%
                          </span>
                          {r.toProgress === 100 && (
                            <span className="rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-medium text-green-700">
                              Actividad cumplida
                            </span>
                          )}
                          <span className="ml-auto text-[10px] text-neutral-tertiary">{formatDateTime(r.createdAt)}</span>
                          <ActionMenu
                            trigger={({ toggle, open }) => (
                              <button
                                type="button"
                                onClick={toggle}
                                aria-label="Acciones del registro"
                                aria-expanded={open}
                                className="flex size-7 cursor-pointer items-center justify-center rounded-md text-neutral-secondary hover:bg-grey-100"
                              >
                                <LuEllipsis className="size-4" />
                              </button>
                            )}
                            items={[
                              { label: "Editar registro", icon: <LuPencil />, onClick: () => onEditRecord(r) },
                              ...(isLatest
                                ? [{ label: "Eliminar registro", icon: <LuTrash2 />, onClick: () => onDeleteRecord(r), danger: true }]
                                : []),
                            ]}
                          />
                        </div>
                        <p className="flex items-center gap-2 text-sm text-neutral-secondary">
                          <Avatar name={r.authorName} />
                          {r.authorName}
                        </p>
                        {r.comment && <p className="text-sm text-neutral-primary">{r.comment}</p>}
                        {r.evidences.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {r.evidences.map((ev) => (
                              <EvidenceChip key={ev.id} evidence={ev} getUrl={getEvidenceUrl} onError={onDownloadError} />
                            ))}
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}

            {legacyEvidences.length > 0 && (
              <div className="mt-5 flex flex-col gap-2 border-t border-grey-300 pt-4">
                <p className="text-sm font-medium text-neutral-secondary">Evidencias registradas antes del historial</p>
                <div className="flex flex-wrap gap-2">
                  {legacyEvidences.map((ev) => (
                    <EvidenceChip key={ev.id} evidence={ev} getUrl={getEvidenceUrl} onError={onDownloadError} />
                  ))}
                </div>
              </div>
            )}
          </div>
        </section>

        <aside className="flex flex-col gap-5 rounded-2xl bg-white p-5">
          <h2 className="text-lg font-medium text-neutral-primary">Acciones</h2>
          <button
            type="button"
            onClick={onRegisterProgress}
            disabled={isComplete}
            title={isComplete ? "La actividad ya está al 100%" : undefined}
            className={clsx(buttonClass("teal", "lg"), "w-full disabled:bg-grey-300 disabled:text-neutral-tertiary disabled:opacity-100")}
          >
            <LuTrendingUp className="size-5" />
            Registrar avance
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="inline-flex cursor-pointer items-center justify-center gap-2 text-base font-medium text-primary hover:underline"
          >
            <LuTrash2 className="size-5" />
            Eliminar actividad
          </button>
        </aside>
      </div>
    </div>
  );
}
