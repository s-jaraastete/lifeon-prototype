"use client";

import { useEffect, useRef, useState } from "react";
import type { FieldKind } from "@/types/technicalDocs";

export interface FieldEditTarget {
  /** Campo de un solo uso (`field`) o variable compartida (`variable`). */
  type: "field" | "variable";
  kind: FieldKind;
  hint: string;
  text: string;
  options?: string[];
  variableKey?: string;
  variableLabel?: string;
  /** Cuántas veces aparece la variable en el documento. */
  uses?: number;
  currentValue?: string;
  rect: { left: number; top: number; bottom: number };
}

interface FieldPopoverProps {
  target: FieldEditTarget;
  onApply: (value: string) => void;
  onCancel: () => void;
}

const KIND_HELP: Record<FieldKind, string> = {
  required: "Dato por completar",
  review: "Requiere revisión: ajusta el texto a la realidad de la organización",
  example: "Texto de ejemplo: reemplázalo o déjalo como está",
  choice: "Elige una opción",
};

export default function FieldPopover({ target, onApply, onCancel }: FieldPopoverProps) {
  const [value, setValue] = useState(target.type === "variable" ? target.currentValue ?? "" : "");
  const inputRef = useRef<HTMLInputElement>(null);
  const label = target.type === "variable" ? target.variableLabel ?? target.hint : target.hint || "Dato";

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onCancel]);

  const left = Math.max(8, Math.min(target.rect.left, window.innerWidth - 328));
  const below = target.rect.bottom + 8;
  const top = below + 190 > window.innerHeight ? Math.max(8, target.rect.top - 198) : below;

  return (
    <>
      <div className="fixed inset-0 z-[60]" onMouseDown={onCancel} aria-hidden />
      <form
        role="dialog"
        aria-label={`Completar ${label}`}
        className="fixed z-[61] w-80 rounded-xl border border-gray-200 bg-white p-3 shadow-[0_10px_24px_rgba(0,0,0,0.15)]"
        style={{ left, top }}
        onSubmit={(event) => {
          event.preventDefault();
          onApply(value.trim());
        }}
      >
        <p className="text-xs font-semibold text-gray-900">{label}</p>
        <p className="mt-0.5 text-[11px] text-gray-500">{KIND_HELP[target.kind]}</p>
        {target.type === "variable" && (
          <p className="mt-1 text-[11px] text-emerald-700">
            Se actualiza en todas sus apariciones{target.uses && target.uses > 1 ? ` (×${target.uses})` : ""}.
          </p>
        )}
        {target.options?.length ? (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {target.options.map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => onApply(option)}
                className="rounded-full border border-gray-300 px-3 py-1 text-xs hover:border-secondary hover:bg-secondary-50"
              >
                {option}
              </button>
            ))}
          </div>
        ) : null}
        <input
          ref={inputRef}
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder={target.options?.length ? "O escribe otro valor" : target.kind === "example" ? "Reemplazar el ejemplo por…" : "Escribe el dato"}
          className="mt-2 h-9 w-full rounded-lg border border-gray-300 px-3 text-sm outline-none focus:border-secondary"
        />
        <div className="mt-3 flex items-center justify-between gap-2">
          {target.kind === "example" && target.type === "field" ? (
            <button
              type="button"
              onClick={() => onApply(target.text)}
              className="text-[11px] font-medium text-gray-600 underline underline-offset-2"
            >
              Dejar el ejemplo
            </button>
          ) : (
            <span />
          )}
          <div className="flex gap-2">
            <button type="button" onClick={onCancel} className="rounded-lg px-3 py-1.5 text-xs text-gray-600 hover:bg-gray-100">
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!value.trim()}
              className="rounded-lg bg-secondary px-3 py-1.5 text-xs font-semibold text-white hover:bg-secondary-hover disabled:opacity-40"
            >
              Aplicar
            </button>
          </div>
        </div>
      </form>
    </>
  );
}
