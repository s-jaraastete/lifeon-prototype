"use client";

import type { FormEvent } from "react";
import { LuPencil } from "react-icons/lu";
import Modal from "@/components/reusable/Modal";
import { buttonClass, ModalHeader } from "../shared/ui";

export interface MatrixDataValues {
  code: string;
  name: string;
  workCenter: string;
  responsible: string;
}

const inputClass =
  "h-12 w-full rounded-lg border border-grey-300 px-3 text-base text-neutral-primary outline-none placeholder:text-neutral-tertiary focus:border-secondary";

const FIELDS: { name: keyof MatrixDataValues; label: string }[] = [
  { name: "code", label: "Código" },
  { name: "name", label: "Nombre de la matriz" },
  { name: "workCenter", label: "Centro de trabajo" },
  { name: "responsible", label: "Responsable" },
];

export default function EditMatrixModal({
  initial,
  onClose,
  onSave,
}: {
  initial: MatrixDataValues;
  onClose: () => void;
  onSave: (values: MatrixDataValues) => void;
}) {
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const value = (key: keyof MatrixDataValues) => String(data.get(key) ?? "").trim();
    onSave({ code: value("code"), name: value("name"), workCenter: value("workCenter"), responsible: value("responsible") });
  };

  return (
    <Modal open onClose={onClose} size="md">
      <form onSubmit={submit}>
        <ModalHeader icon={<LuPencil />} title="Editar datos de la matriz" onClose={onClose} />
        <div className="flex flex-col gap-5 px-6 py-6">
          {FIELDS.map((f) => (
            <label key={f.name} className="flex flex-col gap-2">
              <span className="text-sm font-medium text-neutral-primary">{f.label}</span>
              <input name={f.name} defaultValue={initial[f.name]} required className={inputClass} />
            </label>
          ))}
        </div>
        <div className="flex justify-end gap-4 px-6 pb-6">
          <button type="button" onClick={onClose} className={buttonClass("outline", "lg")}>
            Cancelar
          </button>
          <button type="submit" className={buttonClass("teal", "lg")}>
            Guardar cambios
          </button>
        </div>
      </form>
    </Modal>
  );
}
