"use client";

import type { FormEvent, ReactNode } from "react";
import { LuPencil } from "react-icons/lu";
import Modal from "@/components/reusable/Modal";
import { buttonClass, ModalHeader } from "../shared/ui";
import type { PersonalInfoValues } from "@/lib/profile/accountProfile";

const inputClass =
  "h-[50px] w-full rounded-lg border border-grey-300 px-3 text-base text-neutral-primary outline-none placeholder:text-neutral-tertiary focus:border-secondary disabled:bg-grey-400 disabled:text-neutral-disabled";

export default function EditPersonalInfoModal({
  initial,
  rut,
  email,
  saving,
  onClose,
  onSave,
}: {
  initial: PersonalInfoValues;
  rut: string;
  email: string;
  saving: boolean;
  onClose: () => void;
  onSave: (values: PersonalInfoValues) => void;
}) {
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const value = (key: keyof PersonalInfoValues) => String(data.get(key) ?? "").trim();
    onSave({ firstName: value("firstName"), lastName: value("lastName"), phone: value("phone") });
  };

  const field = (label: string, input: ReactNode, note?: string) => (
    <label className="flex flex-col gap-1">
      <span className="text-sm font-medium text-neutral-primary">{label}</span>
      {input}
      {note && <span className="text-sm text-neutral-tertiary">{note}</span>}
    </label>
  );

  return (
    <Modal open onClose={onClose} size="sm">
      <form onSubmit={submit}>
        <ModalHeader icon={<LuPencil />} title="Editar información personal" onClose={onClose} />
        <div className="flex flex-col gap-5 p-6">
          {field("Nombre", <input name="firstName" defaultValue={initial.firstName} required autoComplete="given-name" className={inputClass} />)}
          {field("Apellidos", <input name="lastName" defaultValue={initial.lastName} autoComplete="family-name" className={inputClass} />)}
          {field("RUT", <input value={rut} disabled readOnly className={inputClass} />)}
          {field("Teléfono", <input name="phone" type="tel" defaultValue={initial.phone} autoComplete="tel" className={inputClass} />)}
          {field(
            "Correo electrónico",
            <input value={email} disabled readOnly className={inputClass} />,
            "Para cambiarlo, contacta al administrador de tu empresa."
          )}
        </div>
        <div className="flex justify-end gap-3 px-6 pb-6">
          <button type="button" onClick={onClose} className={buttonClass("outline", "lg")}>
            Cancelar
          </button>
          <button type="submit" disabled={saving} className={buttonClass("teal", "lg")}>
            {saving ? "Guardando…" : "Guardar cambios"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
