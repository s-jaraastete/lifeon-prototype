"use client";

import { useState } from "react";
import { LuCircleCheck, LuFingerprint } from "react-icons/lu";
import { useSignaturePin } from "@/hooks/useDocumentSignatures";
import { signErrorMessage } from "@/lib/technicalDocs/workflow";

const INPUT_CLASSES =
  "w-full border border-gray-200 rounded-xl p-2.5 text-xs text-gray-800 focus:ring-2 focus:ring-teal-500/20 focus:border-teal-500";

/** Mi cuenta → PIN para firmar documentos con firma electrónica simple. */
export default function SignaturePinSection() {
  const { hasPin, save } = useSignaturePin();
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  return (
    <div className="mt-6 pt-5 border-t border-gray-100">
      <div className="flex items-center gap-2 mb-1">
        <div className="w-7 h-7 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center">
          <LuFingerprint className="w-4 h-4" />
        </div>
        <h4 className="text-sm font-bold text-gray-900">PIN de firma</h4>
        {hasPin && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">Creado</span>}
      </div>
      <p className="mb-3 text-[11px] text-gray-500">
        Lo usas para firmar documentos técnicos (elaborar, revisar o aprobar). También puedes firmar con tu contraseña.
      </p>

      <form
        className="flex flex-col gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const data = new FormData(form);
          const pin = String(data.get("pin") ?? "");
          const confirm = String(data.get("confirm") ?? "");
          const password = String(data.get("password") ?? "");
          setError(null);
          setSuccess(null);
          if (!/^\d{4,6}$/.test(pin)) return setError(signErrorMessage("pin_formato"));
          if (pin !== confirm) return setError("Los PIN no coinciden.");
          save.mutate(
            { pin, password },
            {
              onSuccess: (result) => {
                if (!result.ok) {
                  setError(
                    result.error === "credencial_invalida"
                      ? "La contraseña no es correcta."
                      : signErrorMessage(result.error, { remaining: result.remaining, lockedUntil: result.lockedUntil })
                  );
                  return;
                }
                form.reset();
                setSuccess(hasPin ? "PIN actualizado." : "PIN creado. Ya puedes firmar documentos con él.");
              },
              onError: () => setError(signErrorMessage(undefined)),
            }
          );
        }}
      >
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <label className="text-[11px] font-semibold text-gray-700">
            {hasPin ? "Nuevo PIN" : "PIN (4 a 6 dígitos)"}
            <input name="pin" type="password" inputMode="numeric" pattern="[0-9]{4,6}" maxLength={6} required autoComplete="off" placeholder="••••" className={`mt-1 ${INPUT_CLASSES}`} />
          </label>
          <label className="text-[11px] font-semibold text-gray-700">
            Confirmar PIN
            <input name="confirm" type="password" inputMode="numeric" pattern="[0-9]{4,6}" maxLength={6} required autoComplete="off" placeholder="••••" className={`mt-1 ${INPUT_CLASSES}`} />
          </label>
          <label className="text-[11px] font-semibold text-gray-700">
            Contraseña de tu cuenta
            <input name="password" type="password" required autoComplete="current-password" placeholder="••••••••" className={`mt-1 ${INPUT_CLASSES}`} />
          </label>
        </div>

        {error && <p role="alert" className="text-xs text-red-600 bg-red-50 border border-red-200 rounded-xl p-2">{error}</p>}
        {success && (
          <p role="status" className="text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-xl p-2 flex items-center gap-1.5">
            <LuCircleCheck className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            <span>{success}</span>
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={save.isPending}
            className="px-4 py-2 text-xs font-semibold text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition cursor-pointer disabled:opacity-50"
          >
            {save.isPending ? "Guardando..." : hasPin ? "Cambiar PIN" : "Crear PIN"}
          </button>
        </div>
      </form>
    </div>
  );
}
