"use client";

import { useRef, useState } from "react";
import clsx from "clsx";
import { LuCircleCheck, LuCloudUpload, LuInfo, LuPencil, LuTrash2, LuTrendingUp } from "react-icons/lu";
import Modal from "@/components/reusable/Modal";
import type { ActivityEvidence, ProgramActivity, ProgressRecord } from "@/types/preventiveProgram";
import FileTypeIcon from "./FileTypeIcon";
import { buttonClass, formatBytes, ModalHeader } from "./ui";

const ACCEPT = ".xlsx,.xls,.pdf,.png,.jpg,.jpeg";
const ACCEPTED_EXT = ["xlsx", "xls", "pdf", "png", "jpg", "jpeg"];
const MAX_BYTES = 10 * 1024 * 1024;

export interface ProgressSubmit {
  toProgress: number;
  comment: string;
  newFiles: File[];
  removedEvidenceIds: string[];
}

interface Props {
  activity: ProgramActivity;
  /** Present when editing an existing record. */
  record: ProgressRecord | null;
  onClose: () => void;
  onSubmit: (values: ProgressSubmit) => Promise<boolean>;
}

/** "Registrar avance" / "Editar registro de avance". Mount with a fresh key per opening. */
export default function ProgressRecordModal({ activity, record, onClose, onSubmit }: Props) {
  const isEdit = Boolean(record);
  const isLatest = !record || activity.progressRecords?.[0]?.id === record.id;
  const base = record ? record.fromProgress : activity.progress;

  const [progress, setProgress] = useState(record ? record.toProgress : Math.min(100, activity.progress + 10));
  const [comment, setComment] = useState(record?.comment ?? "");
  const [files, setFiles] = useState<File[]>([]);
  const [kept, setKept] = useState<ActivityEvidence[]>(record?.evidences ?? []);
  const [fileError, setFileError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const [saving, setSaving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const delta = progress - base;
  const canSave = comment.trim().length > 0 && (isEdit || progress > base) && !saving;

  const addFiles = (list: FileList | null) => {
    if (!list) return;
    const accepted: File[] = [];
    const rejected: string[] = [];
    for (const f of Array.from(list)) {
      const ext = f.name.split(".").pop()?.toLowerCase() ?? "";
      if (!ACCEPTED_EXT.includes(ext) || f.size > MAX_BYTES) rejected.push(f.name);
      else accepted.push(f);
    }
    setFiles((prev) => [...prev, ...accepted]);
    setFileError(rejected.length ? `No se pudo agregar: ${rejected.join(", ")}. Revisa el formato y el tamaño.` : null);
  };

  const submit = async () => {
    if (!canSave) return;
    setSaving(true);
    const ok = await onSubmit({
      toProgress: progress,
      comment,
      newFiles: files,
      removedEvidenceIds: (record?.evidences ?? []).filter((ev) => !kept.includes(ev)).map((ev) => ev.id),
    });
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Modal open onClose={saving ? () => {} : onClose} size="sm">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <ModalHeader
          icon={isEdit ? <LuPencil /> : <LuTrendingUp />}
          title={isEdit ? "Editar registro de avance" : "Registrar avance"}
          onClose={onClose}
        />
        <div className="flex flex-col gap-6 px-6 py-6">
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <label htmlFor="progress-range" className="text-sm font-medium text-neutral-primary">
                {isEdit ? "Avance del registro" : "Nuevo avance"}
              </label>
              <span className="text-base font-semibold text-neutral-primary">{progress}%</span>
            </div>
            <input
              id="progress-range"
              type="range"
              min={0}
              max={100}
              step={5}
              value={progress}
              disabled={!isLatest}
              onChange={(e) => setProgress(Math.max(base, Number(e.target.value)))}
              className="h-2 w-full cursor-pointer accent-secondary disabled:cursor-not-allowed disabled:opacity-60"
            />
            <p className="text-xs text-neutral-tertiary">
              {isEdit ? "Avance anterior" : "Avance actual"}: {base}% · Este registro suma {delta >= 0 ? "+" : ""}
              {delta}%
              {!isLatest && " · Solo el último registro puede cambiar el porcentaje"}
            </p>
          </div>

          {progress === 100 && isLatest && (
            <p className="flex items-start gap-2 rounded-lg bg-green-100 p-3 text-sm text-green-700">
              <LuCircleCheck className="mt-0.5 size-4 shrink-0" />
              Al guardar con 100% la actividad quedará como Cumplida.
            </p>
          )}

          <label className="flex flex-col gap-2">
            <span className="text-sm font-medium text-neutral-primary">Comentario del avance</span>
            <textarea
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={2}
              placeholder="Describe qué se realizó en este avance"
              className="w-full resize-none rounded-lg border border-grey-300 px-3 py-2.5 text-base text-neutral-primary outline-none placeholder:text-neutral-tertiary focus:border-secondary"
              required
            />
          </label>

          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-neutral-primary">Evidencias (Opcional)</span>
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragging(false);
                addFiles(e.dataTransfer.files);
              }}
              className={clsx(
                "flex flex-col items-center gap-2 rounded-xl border-2 border-dashed px-4 py-6 text-center transition",
                dragging ? "border-secondary bg-teal-50" : "border-grey-300"
              )}
            >
              <LuCloudUpload className="size-7 text-secondary" />
              <p className="text-base font-medium text-neutral-primary">Arrastra tu(s) archivo(s) aquí</p>
              <p className="text-sm text-neutral-secondary">
                o{" "}
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="cursor-pointer text-secondary underline underline-offset-2"
                >
                  haz clic para buscar en tu computador
                </button>
              </p>
              <input
                ref={inputRef}
                type="file"
                multiple
                accept={ACCEPT}
                className="hidden"
                onChange={(e) => {
                  addFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </div>
            <p className="text-center text-xs text-neutral-tertiary">
              Formatos soportados: .xlsx, .xls, .pdf, .png, .jpeg · Tamaño máximo 10 MB
            </p>
            {fileError && (
              <p className="flex items-start gap-1.5 text-xs text-red-error-600">
                <LuInfo className="mt-0.5 size-3.5 shrink-0" />
                {fileError}
              </p>
            )}
            <ul className="flex flex-col gap-2">
              {kept.map((ev) => (
                <FileRow
                  key={ev.id}
                  name={ev.name}
                  size={formatBytes(ev.fileSize)}
                  onRemove={() => setKept((k) => k.filter((x) => x !== ev))}
                />
              ))}
              {files.map((f, i) => (
                <FileRow
                  key={`${f.name}-${i}`}
                  name={f.name}
                  size={formatBytes(f.size)}
                  onRemove={() => setFiles((list) => list.filter((x) => x !== f))}
                />
              ))}
            </ul>
          </div>
        </div>
        <div className="flex justify-end gap-4 px-6 pb-6">
          <button type="button" onClick={onClose} disabled={saving} className={buttonClass("outline", "lg")}>
            Cancelar
          </button>
          <button type="submit" disabled={!canSave} className={buttonClass("teal", "lg")}>
            {saving ? "Guardando…" : isEdit ? "Guardar cambios" : "Registrar avance"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function FileRow({ name, size, onRemove }: { name: string; size: string; onRemove: () => void }) {
  return (
    <li className="flex items-center gap-4 rounded-xl border border-grey-300 px-4 py-3">
      <FileTypeIcon name={name} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-base text-neutral-primary">{name}</p>
        <p className="text-xs text-neutral-secondary">{size ? `${size} · ` : ""}Listo para guardar</p>
      </div>
      <LuCircleCheck className="size-5 shrink-0 text-green-600" aria-hidden />
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Quitar ${name}`}
        className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-grey-300 text-neutral-secondary hover:bg-grey-100"
      >
        <LuTrash2 className="size-4" />
      </button>
    </li>
  );
}
