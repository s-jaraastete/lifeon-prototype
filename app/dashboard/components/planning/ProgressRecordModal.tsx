"use client";

import { useState } from "react";
import { LuCircleCheck, LuPencil, LuTrendingUp } from "react-icons/lu";
import Modal from "@/components/reusable/Modal";
import type { ActivityEvidence, ProgramActivity, ProgressRecord } from "@/types/preventiveProgram";
import FileDropzone, { FileRow } from "../shared/FileDropzone";
import { buttonClass, formatBytes, ModalHeader } from "../shared/ui";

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
  const [saving, setSaving] = useState(false);

  const delta = progress - base;
  const canSave = comment.trim().length > 0 && (isEdit || progress > base) && !saving;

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
            <FileDropzone
              extensions={ACCEPTED_EXT}
              maxBytes={MAX_BYTES}
              files={files}
              onChange={setFiles}
              hasExisting={kept.length > 0}
              existing={kept.map((ev) => (
                <FileRow
                  key={ev.id}
                  name={ev.name}
                  size={formatBytes(ev.fileSize)}
                  onRemove={() => setKept((k) => k.filter((x) => x !== ev))}
                />
              ))}
            />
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

