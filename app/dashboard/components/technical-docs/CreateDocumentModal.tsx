"use client";

import clsx from "clsx";
import { useState } from "react";
import { LuArrowLeft, LuCheck } from "react-icons/lu";
import Modal, { ModalActionButtons, ModalBody, ModalTitle } from "@/components/reusable/Modal";
import { DOCUMENT_TYPE_DEFINITIONS } from "@/hooks/useTechnicalDocs";
import type { DocumentType } from "@/types/technicalDocs";
import ActionButton from "./ActionButton";
import { TYPE_STYLES } from "./typeStyles";

export interface CreateDocumentInput {
  type: DocumentType;
  name: string;
  version: string;
  mode: "template" | "blank";
}

interface CreateDocumentModalProps {
  open: boolean;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onCreate: (input: CreateDocumentInput) => void;
  initialType?: DocumentType | null;
}

const NAME_EXAMPLES: Record<DocumentType, string> = {
  RIOHS: "Ej: RIOHS 2027",
  PTS: "Ej: PTS-001 Trabajo en altura",
  Instructivo: "Ej: ITS-001 Uso de amoladora angular",
  PlanEmergencia: "Ej: Plan de emergencia faena norte",
  PoliticaSST: "Ej: Política SST 2027",
};

export default function CreateDocumentModal({ open, busy, error, onClose, onCreate, initialType = null }: CreateDocumentModalProps) {
  const [type, setType] = useState<DocumentType | null>(initialType);
  const [mode, setMode] = useState<"template" | "blank">("template");
  const [name, setName] = useState("");
  const [version, setVersion] = useState("1.0");

  const definition = DOCUMENT_TYPE_DEFINITIONS.find((d) => d.type === type);

  return (
    <Modal open={open} onClose={onClose} size="sm">
      <ModalTitle>{type ? "Nuevo documento" : "Agregar documento"}</ModalTitle>
      {!type ? (
        <ModalBody>
          <p className="mb-4 text-sm text-gray-600">Elige el tipo de documento que quieres crear.</p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {DOCUMENT_TYPE_DEFINITIONS.map((def) => (
              <button
                key={def.type}
                type="button"
                onClick={() => setType(def.type)}
                className="flex flex-col items-start gap-2 rounded-xl border border-gray-200 p-4 text-left transition-colors hover:border-secondary hover:bg-secondary-50"
              >
                <span className={clsx("rounded-full border px-2.5 py-0.5 text-[11px] font-bold", TYPE_STYLES[def.type].chip)}>
                  {TYPE_STYLES[def.type].short}
                </span>
                <span className="text-sm font-semibold text-gray-900">{def.label}</span>
                <span className="text-xs text-gray-500">{def.description}</span>
              </button>
            ))}
          </div>
        </ModalBody>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (name.trim() && !busy) onCreate({ type, name: name.trim(), version: version.trim() || "1.0", mode });
          }}
        >
          <ModalBody>
            <button
              type="button"
              onClick={() => setType(null)}
              className="mb-3 flex items-center gap-1 text-xs font-medium text-gray-600 hover:text-gray-900"
            >
              <LuArrowLeft className="size-3.5" /> Cambiar tipo
            </button>
            <div className="mb-4 flex items-center gap-3 rounded-xl border border-gray-200 bg-gray-50 p-3">
              <span className={clsx("rounded-full border px-2.5 py-0.5 text-[11px] font-bold", TYPE_STYLES[type].chip)}>
                {TYPE_STYLES[type].short}
              </span>
              <div>
                <p className="text-sm font-semibold text-gray-900">{definition?.label}</p>
                <p className="text-xs text-gray-500">{definition?.description}</p>
              </div>
            </div>

            <fieldset className="mb-4">
              <legend className="mb-2 text-xs font-semibold text-gray-700">Modo</legend>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {(
                  [
                    ["template", "Usar plantilla LifeOn", "Parte con la estructura y los textos de referencia. Todo queda editable."],
                    ["blank", "Crear desde cero", "Mantiene la estructura del documento, sin los textos predefinidos."],
                  ] as const
                ).map(([value, title, hint]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={mode === value}
                    onClick={() => setMode(value)}
                    className={clsx(
                      "relative rounded-xl border p-3 text-left transition-colors",
                      mode === value ? "border-secondary bg-secondary-50 ring-2 ring-secondary/20" : "border-gray-200 hover:bg-gray-50"
                    )}
                  >
                    {mode === value && <LuCheck className="absolute right-2 top-2 size-4 text-secondary-700" />}
                    <p className="text-sm font-semibold text-gray-900">{title}</p>
                    <p className="mt-1 text-xs text-gray-500">{hint}</p>
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_140px]">
              <label className="block text-xs font-semibold text-gray-700">
                Nombre del documento *
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={NAME_EXAMPLES[type]}
                  required
                  autoFocus
                  className="mt-1 h-10 w-full rounded-lg border border-gray-300 px-3 text-sm font-normal outline-none focus:border-secondary"
                />
              </label>
              <label className="block text-xs font-semibold text-gray-700">
                Versión inicial
                <div className="mt-1 flex h-10 items-center rounded-lg border border-gray-300 px-3 focus-within:border-secondary">
                  <span className="text-sm text-gray-500">V</span>
                  <input
                    value={version}
                    onChange={(event) => setVersion(event.target.value)}
                    className="w-full bg-transparent pl-1 text-sm font-normal outline-none"
                  />
                </div>
              </label>
            </div>
            {error && <p role="alert" className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">{error}</p>}
          </ModalBody>
          <ModalActionButtons>
            <ActionButton tone="outline" onClick={onClose}>
              Cancelar
            </ActionButton>
            <ActionButton type="submit" disabled={!name.trim()} loading={busy}>
              Crear y editar
            </ActionButton>
          </ModalActionButtons>
        </form>
      )}
    </Modal>
  );
}
