"use client";

import { LuLoader, LuSparkles } from "react-icons/lu";
import Modal, { ModalActionButtons, ModalBody, ModalTitle } from "@/components/reusable/Modal";
import ActionButton from "./ActionButton";

export interface AiNodeState {
  nodeId: string;
  heading: string;
  status: "loading" | "ready" | "error";
  text?: string;
  disclaimer?: string;
  error?: string;
  hasExistingText: boolean;
}

interface AiNodeModalProps {
  state: AiNodeState | null;
  onClose: () => void;
  onRetry: () => void;
  onApply: (mode: "replace" | "append") => void;
}

/** Resultado de APR Virtual para una sola parte del documento: se revisa antes de aplicar. */
export default function AiNodeModal({ state, onClose, onRetry, onApply }: AiNodeModalProps) {
  return (
    <Modal open={Boolean(state)} onClose={onClose} size="sm">
      <ModalTitle>
        <span className="flex items-center gap-2">
          <LuSparkles className="size-5 text-secondary-700" /> APR Virtual
        </span>
      </ModalTitle>
      <ModalBody>
        <p className="mb-3 text-xs text-gray-500">
          Propuesta de redacción para <strong className="text-gray-800">{state?.heading}</strong>
        </p>
        {state?.status === "loading" && (
          <p role="status" className="flex items-center gap-2 py-8 text-sm text-gray-600">
            <LuLoader className="size-4 animate-spin" /> Redactando una propuesta…
          </p>
        )}
        {state?.status === "error" && (
          <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {state.error}
          </p>
        )}
        {state?.status === "ready" && (
          <>
            <div className="max-h-80 overflow-y-auto whitespace-pre-wrap rounded-xl border border-gray-200 bg-gray-50 p-4 text-[13px] leading-6 text-gray-800">
              {state.text}
            </div>
            {state.disclaimer && <p className="mt-2 text-[11px] text-gray-500">{state.disclaimer}</p>}
          </>
        )}
      </ModalBody>
      <ModalActionButtons>
        <ActionButton tone="outline" onClick={onClose}>
          Descartar
        </ActionButton>
        {state?.status === "error" && <ActionButton onClick={onRetry}>Reintentar</ActionButton>}
        {state?.status === "ready" && (
          <>
            {state.hasExistingText && (
              <ActionButton tone="outline" onClick={() => onApply("append")}>
                Agregar al final
              </ActionButton>
            )}
            <ActionButton onClick={() => onApply("replace")}>{state.hasExistingText ? "Reemplazar el texto actual" : "Aplicar"}</ActionButton>
          </>
        )}
      </ModalActionButtons>
    </Modal>
  );
}
