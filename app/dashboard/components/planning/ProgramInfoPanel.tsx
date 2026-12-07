"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { LuPencil } from "react-icons/lu";
import Modal from "@/components/reusable/Modal";
import type { PreventivePlanInfo } from "@/lib/repositories/planningRepository";
import { buttonClass, ModalHeader } from "../shared/ui";

interface Props {
  info: PreventivePlanInfo;
  canEdit: boolean;
  onSave: (info: PreventivePlanInfo) => Promise<boolean>;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-0.5">
      <p className="text-sm text-neutral-tertiary">{label}</p>
      <div className="text-base text-neutral-primary">{children || "—"}</div>
    </div>
  );
}

const inputClass =
  "w-full rounded-lg border border-grey-300 bg-white px-3 text-base text-neutral-primary outline-none transition placeholder:text-neutral-tertiary focus:border-secondary";

/** "Información del programa" tab: general data shown in the exported document. */
export default function ProgramInfoPanel({ info, canEdit, onSave }: Props) {
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const read = (key: string) => String(data.get(key) ?? "").trim();
    setSaving(true);
    const ok = await onSave({
      name: read("name") || info.name,
      plannerName: read("plannerName"),
      objective: read("objective"),
      scope: read("scope"),
    });
    setSaving(false);
    if (ok) setEditing(false);
  };

  return (
    <section className="flex flex-col gap-8 rounded-2xl bg-white px-5 py-8 lg:flex-row lg:gap-10">
      <div className="flex flex-col items-start gap-1 lg:w-[300px] lg:shrink-0">
        <h2 className="text-lg font-medium text-neutral-primary">Información general</h2>
        <p className="text-sm text-neutral-tertiary">
          Datos que identifican al programa y que aparecerán en el documento exportado.
        </p>
        <button
          type="button"
          onClick={() => setEditing(true)}
          disabled={!canEdit}
          title={canEdit ? undefined : "Disponible al conectar la base de datos"}
          className={`${buttonClass("outlineBrand")} mt-2`}
        >
          <LuPencil className="size-4" />
          Editar información
        </button>
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-5">
        <div className="flex flex-col gap-5 sm:flex-row">
          <Field label="Nombre del programa">{info.name}</Field>
          <Field label="Planificador del programa">
            {info.plannerName && (
              <span className="flex items-center gap-2">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary-300 text-xs font-semibold text-white">
                  {info.plannerName.charAt(0).toUpperCase()}
                </span>
                {info.plannerName}
              </span>
            )}
          </Field>
        </div>
        <Field label="Objetivo">{info.objective}</Field>
        <Field label="Alcance">{info.scope}</Field>
      </div>

      {editing && (
        <Modal open onClose={saving ? () => {} : () => setEditing(false)} size="sm">
          <form onSubmit={(e) => void submit(e)}>
            <ModalHeader icon={<LuPencil />} title="Editar información" onClose={() => setEditing(false)} />
            <div className="flex flex-col gap-5 px-6 py-6">
              <label className="flex flex-col gap-2">
                <span className="text-sm font-medium text-neutral-primary">Nombre del programa</span>
                <input name="name" defaultValue={info.name} required className={`${inputClass} h-12`} />
              </label>
              <label className="flex flex-col gap-2">
                <span className="text-sm font-medium text-neutral-primary">Planificador del programa</span>
                <input name="plannerName" defaultValue={info.plannerName} className={`${inputClass} h-12`} />
              </label>
              <label className="flex flex-col gap-2">
                <span className="text-sm font-medium text-neutral-primary">Objetivo</span>
                <textarea name="objective" defaultValue={info.objective} rows={4} className={`${inputClass} resize-none py-2.5`} />
              </label>
              <label className="flex flex-col gap-2">
                <span className="text-sm font-medium text-neutral-primary">Alcance</span>
                <textarea name="scope" defaultValue={info.scope} rows={3} className={`${inputClass} resize-none py-2.5`} />
              </label>
            </div>
            <div className="flex justify-end gap-4 px-6 pb-6">
              <button type="button" onClick={() => setEditing(false)} disabled={saving} className={buttonClass("outline", "lg")}>
                Cancelar
              </button>
              <button type="submit" disabled={saving} className={buttonClass("teal", "lg")}>
                {saving ? "Guardando…" : "Guardar cambios"}
              </button>
            </div>
          </form>
        </Modal>
      )}
    </section>
  );
}
