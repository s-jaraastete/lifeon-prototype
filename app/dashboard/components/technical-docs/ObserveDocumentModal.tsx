"use client";

import { LuMessageSquareWarning } from "react-icons/lu";
import Modal, { ModalActionButtons, ModalBody, ModalTitle } from "@/components/reusable/Modal";
import ActionButton from "./ActionButton";

interface ObserveDocumentModalProps {
  open: boolean;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (observation: string) => void;
}

/** Devuelve el documento al elaborador con un comentario; las firmas puestas quedan anuladas. */
export default function ObserveDocumentModal({ open, busy, error, onClose, onSubmit }: ObserveDocumentModalProps) {
  return (
    <Modal open={open} onClose={onClose} size="sm">
      <ModalTitle>
        <span className="flex items-center gap-2">
          <LuMessageSquareWarning className="size-5 text-amber-600" /> Observar documento
        </span>
      </ModalTitle>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const text = String(new FormData(event.currentTarget).get("observation") ?? "").trim();
          if (text && !busy) onSubmit(text);
        }}
      >
        <ModalBody>
          <p className="text-xs text-gray-600">
            El documento vuelve al elaborador en estado <strong>Observado</strong> y las firmas puestas se anulan. Cuando lo
            corrija, deberá enviarlo de nuevo a revisión.
          </p>
          <label className="mt-3 block text-xs font-semibold text-gray-700">
            Observación para el elaborador *
            <textarea
              name="observation"
              required
              minLength={3}
              rows={5}
              autoFocus
              placeholder="Ej: Falta detallar las medidas de control de la etapa 3 y actualizar el responsable del área."
              className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-normal outline-none focus:border-secondary"
            />
          </label>
          {error && (
            <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {error}
            </p>
          )}
        </ModalBody>
        <ModalActionButtons>
          <ActionButton tone="outline" onClick={onClose}>
            Cancelar
          </ActionButton>
          <ActionButton type="submit" tone="danger" loading={busy}>
            Devolver con observación
          </ActionButton>
        </ModalActionButtons>
      </form>
    </Modal>
  );
}
