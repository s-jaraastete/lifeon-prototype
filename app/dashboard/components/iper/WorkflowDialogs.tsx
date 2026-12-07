"use client";

import { useState, type FormEvent } from "react";
import { LuDownload, LuMessageSquareDot } from "react-icons/lu";
import Modal from "@/components/reusable/Modal";
import type { IperWorkflowAction } from "@/lib/iper/workflow";
import type { IperAttachment, IperMatrixEvent } from "@/lib/repositories/iperWorkflowRepository";
import FileDropzone from "../shared/FileDropzone";
import { buttonClass, ConfirmDialog, formatBytes, ModalHeader } from "../shared/ui";
import { COMMENT_COPY, CONFIRM_COPY, EVIDENCE_EXTENSIONS, EVIDENCE_MAX_BYTES, type CommentAction } from "./workflowCopy";

export function WorkflowConfirmDialog({
  action,
  busy,
  onConfirm,
  onCancel,
}: {
  action: IperWorkflowAction | null;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  const copy = action ? CONFIRM_COPY[action] : undefined;
  return (
    <ConfirmDialog
      open={Boolean(copy)}
      title={copy?.title ?? ""}
      description={copy?.description ?? ""}
      confirmLabel={copy?.confirmLabel ?? ""}
      tone="teal"
      busy={busy}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}

const textareaClass =
  "w-full resize-none rounded-lg border border-grey-300 px-3 py-2.5 text-base text-neutral-primary outline-none placeholder:text-neutral-tertiary focus:border-secondary";

/** Observar, rechazar o solicitar actualización: comentario obligatorio y evidencias opcionales. */
export function WorkflowCommentModal({
  action,
  onClose,
  onSubmit,
}: {
  action: CommentAction;
  onClose: () => void;
  onSubmit: (comment: string, files: File[]) => Promise<boolean>;
}) {
  const copy = COMMENT_COPY[action];
  const [files, setFiles] = useState<File[]>([]);
  const [hasComment, setHasComment] = useState(false);
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const comment = String(new FormData(e.currentTarget).get("comment") ?? "").trim();
    if (!comment) return;
    setSaving(true);
    const ok = await onSubmit(comment, files);
    setSaving(false);
    if (ok) onClose();
  };

  return (
    <Modal open onClose={saving ? () => {} : onClose} size="md">
      <form onSubmit={(e) => void submit(e)}>
        <ModalHeader icon={<LuMessageSquareDot />} title={copy.title} onClose={onClose} />
        <div className="flex flex-col gap-6 px-6 py-6">
          <p className="text-base text-neutral-secondary">{copy.intro}</p>
          <label className="flex flex-col gap-2">
            <span className="text-sm font-medium text-neutral-primary">{copy.field}</span>
            <textarea
              name="comment"
              rows={3}
              required
              autoFocus
              placeholder={copy.placeholder}
              onChange={(e) => setHasComment(e.target.value.trim().length > 0)}
              className={textareaClass}
            />
          </label>
          <div className="flex flex-col gap-2">
            <span className="text-sm font-medium text-neutral-primary">{copy.files}</span>
            <FileDropzone
              extensions={EVIDENCE_EXTENSIONS}
              maxBytes={EVIDENCE_MAX_BYTES}
              files={files}
              onChange={setFiles}
              compactWhenFilled
            />
          </div>
        </div>
        <div className="flex justify-end gap-4 px-6 pb-6">
          <button type="button" onClick={onClose} disabled={saving} className={buttonClass("outline", "lg")}>
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!hasComment || saving}
            className={`${buttonClass("teal", "lg")} disabled:bg-grey-300 disabled:text-neutral-tertiary disabled:opacity-100`}
          >
            {saving ? "Enviando…" : copy.submit}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function Avatar({ name }: { name: string }) {
  return (
    <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-lavender-300 text-xs font-semibold text-white">
      {name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

export function formatEventDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso || "—";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function AttachmentRow({
  attachment,
  getUrl,
  onError,
}: {
  attachment: IperAttachment;
  getUrl: (path: string) => Promise<string | null>;
  onError: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    const url = await getUrl(attachment.path);
    setBusy(false);
    if (url) window.location.assign(url);
    else onError();
  };
  return (
    <li className="flex items-center gap-4 rounded-xl border border-grey-300 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-base text-neutral-primary">{attachment.name}</p>
        <p className="text-xs text-neutral-secondary">{formatBytes(attachment.size)}</p>
      </div>
      {attachment.path && (
        <button
          type="button"
          onClick={() => void download()}
          disabled={busy}
          aria-label={`Descargar ${attachment.name}`}
          className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-grey-300 text-neutral-secondary hover:bg-grey-100 disabled:opacity-50"
        >
          <LuDownload className="size-4" />
        </button>
      )}
    </li>
  );
}

/** Consulta de una observación, rechazo o solicitud ya registrada. */
export function WorkflowEventModal({
  event,
  onClose,
  getUrl,
  onDownloadError,
}: {
  event: IperMatrixEvent;
  onClose: () => void;
  getUrl: (path: string) => Promise<string | null>;
  onDownloadError: () => void;
}) {
  const copy = COMMENT_COPY[(event.action as CommentAction) in COMMENT_COPY ? (event.action as CommentAction) : "observar"];
  return (
    <Modal open onClose={onClose} size="md">
      <ModalHeader icon={<LuMessageSquareDot />} title={copy.title} onClose={onClose} />
      <dl className="grid gap-5 px-6 py-6 sm:grid-cols-2">
        <div className="flex flex-col gap-1">
          <dt className="text-sm text-neutral-tertiary">Enviado por</dt>
          <dd className="flex items-center gap-2 text-base text-neutral-primary">
            <Avatar name={event.actorName} />
            {event.actorName}
          </dd>
        </div>
        <div className="flex flex-col gap-1">
          <dt className="text-sm text-neutral-tertiary">Fecha y hora</dt>
          <dd className="text-base text-neutral-primary">{formatEventDate(event.createdAt)}</dd>
        </div>
        <div className="flex flex-col gap-1 sm:col-span-2">
          <dt className="text-sm text-neutral-tertiary">{copy.field}</dt>
          <dd className="whitespace-pre-line text-base text-neutral-primary">{event.comment || "—"}</dd>
        </div>
        <div className="flex flex-col gap-2 sm:col-span-2">
          <dt className="text-sm text-neutral-tertiary">Evidencia de respaldo</dt>
          <dd>
            {event.attachments.length === 0 ? (
              <span className="text-base text-neutral-primary">Sin evidencia adjunta</span>
            ) : (
              <ul className="flex flex-col gap-2">
                {event.attachments.map((a, i) => (
                  <AttachmentRow key={`${a.path}-${i}`} attachment={a} getUrl={getUrl} onError={onDownloadError} />
                ))}
              </ul>
            )}
          </dd>
        </div>
      </dl>
      <div className="flex justify-end px-6 pb-6">
        <button type="button" onClick={onClose} className={buttonClass("outline", "lg")}>
          Cerrar
        </button>
      </div>
    </Modal>
  );
}
