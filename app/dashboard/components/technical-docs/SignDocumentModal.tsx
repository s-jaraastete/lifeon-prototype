"use client";

import clsx from "clsx";
import { useState } from "react";
import { LuKeyRound, LuLock, LuShieldCheck } from "react-icons/lu";
import Modal, { ModalActionButtons, ModalBody, ModalTitle } from "@/components/reusable/Modal";
import type { SignMethod } from "@/lib/repositories/technicalDocSignaturesRepository";
import type { SignStep } from "@/lib/technicalDocs/workflow";
import ActionButton from "./ActionButton";

const ROLE_TITLES = { elaborado: "Elaborado por", revisado: "Revisado por", aprobado: "Aprobado por" } as const;

interface SignDocumentModalProps {
  open: boolean;
  step: SignStep | null;
  documentName: string;
  hasPin: boolean;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (method: SignMethod, secret: string) => void;
}

/** Firma electrónica simple: quien firma confirma su identidad con su PIN o con su contraseña. */
export default function SignDocumentModal({ open, step, documentName, hasPin, busy, error, onClose, onSubmit }: SignDocumentModalProps) {
  const [method, setMethod] = useState<SignMethod>(hasPin ? "pin" : "password");

  return (
    <Modal open={open} onClose={onClose} size="sm">
      <ModalTitle>
        <span className="flex items-center gap-2">
          <LuShieldCheck className="size-5 text-secondary-700" /> {step?.action ?? "Firmar documento"}
        </span>
      </ModalTitle>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const secret = String(new FormData(event.currentTarget).get("secret") ?? "");
          if (secret && !busy) onSubmit(method, secret);
        }}
      >
        <ModalBody>
          <div className="rounded-xl border border-secondary-200 bg-secondary-50 p-3 text-xs text-secondary-900">
            <p className="font-semibold">{documentName}</p>
            {step && (
              <p className="mt-1">
                Firmarás en <strong>{ROLE_TITLES[step.role]}</strong>. {step.effect}
              </p>
            )}
          </div>

          <fieldset className="mt-4">
            <legend className="mb-2 text-xs font-semibold text-gray-700">¿Cómo quieres firmar?</legend>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ["pin", "Con mi PIN", <LuKeyRound key="pin" className="size-4" />],
                  ["password", "Con mi contraseña", <LuLock key="password" className="size-4" />],
                ] as const
              ).map(([value, label, icon]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={method === value}
                  disabled={value === "pin" && !hasPin}
                  onClick={() => setMethod(value)}
                  className={clsx(
                    "flex items-center justify-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                    method === value ? "border-secondary bg-secondary-50 text-secondary-800 ring-2 ring-secondary/20" : "border-gray-200 text-gray-700 hover:bg-gray-50"
                  )}
                >
                  {icon} {label}
                </button>
              ))}
            </div>
            {!hasPin && <p className="mt-1.5 text-[11px] text-gray-500">Puedes crear tu PIN de firma en Mi cuenta → PIN de firma.</p>}
          </fieldset>

          <label className="mt-4 block text-xs font-semibold text-gray-700">
            {method === "pin" ? "PIN de firma" : "Contraseña de tu cuenta"}
            <input
              key={method}
              name="secret"
              type="password"
              required
              autoFocus
              autoComplete={method === "pin" ? "off" : "current-password"}
              inputMode={method === "pin" ? "numeric" : undefined}
              pattern={method === "pin" ? "[0-9]{4,6}" : undefined}
              maxLength={method === "pin" ? 6 : undefined}
              className={clsx(
                "mt-1 h-11 w-full rounded-lg border border-gray-300 px-3 font-normal outline-none focus:border-secondary",
                method === "pin" ? "text-center text-lg tracking-[0.5em]" : "text-sm"
              )}
            />
          </label>

          {error && (
            <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800">
              {error}
            </p>
          )}
          <p className="mt-3 text-[11px] leading-relaxed text-gray-500">
            Se registrará una firma electrónica simple con tu nombre, cargo, fecha y hora, junto con una huella del contenido
            firmado. Después de firmar, el documento no se puede editar hasta que sea observado o se cree una nueva edición.
          </p>
        </ModalBody>
        <ModalActionButtons>
          <ActionButton tone="outline" onClick={onClose}>
            Cancelar
          </ActionButton>
          <ActionButton type="submit" loading={busy}>
            Firmar
          </ActionButton>
        </ModalActionButtons>
      </form>
    </Modal>
  );
}
