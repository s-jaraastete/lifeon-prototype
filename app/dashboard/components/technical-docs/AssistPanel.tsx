"use client";

import clsx from "clsx";
import { LuCheck, LuCircleHelp, LuSparkles, LuTriangleAlert, LuWandSparkles } from "react-icons/lu";
import type { NodeGuidance } from "@/lib/technicalDocs/guidance";
import type { PendingItem } from "@/lib/technicalDocs/progress";
import type { DocumentSummary, DocVariable, DocNode } from "@/types/technicalDocs";

interface AssistPanelProps {
  summary: DocumentSummary;
  pending: PendingItem[];
  nodesById: Map<string, DocNode>;
  labels: Map<string, string>;
  /** Variables usadas en el documento y cuántas veces aparecen. */
  variableUses: Map<string, number>;
  variables: Record<string, DocVariable>;
  guidance: NodeGuidance | null;
  onSetVariable: (key: string, value: string) => void;
  onAutofill: () => void;
  canAutofill: boolean;
  onSelect: (id: string) => void;
  onAskAi?: () => void;
}

function Card({ title, children, className }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={clsx("rounded-xl border border-gray-200 bg-white p-4", className)}>
      <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
      <div className="mt-2">{children}</div>
    </section>
  );
}

function cleanHint(hint: string): string {
  return !hint.trim() || /^[_\sX.]+$/.test(hint) ? "Dato por completar" : hint;
}

export default function AssistPanel({
  summary,
  pending,
  nodesById,
  labels,
  variableUses,
  variables,
  guidance,
  onSetVariable,
  onAutofill,
  canAutofill,
  onSelect,
  onAskAi,
}: AssistPanelProps) {
  const done = summary.fieldsTotal - summary.fieldsPending;
  const variableKeys = [...variableUses.keys()];
  const shown = pending.slice(0, 40);

  return (
    <div className="flex flex-col gap-3">
      <Card title="Progreso del documento">
        <div className="flex items-baseline justify-between">
          <span className="text-2xl font-bold text-gray-900">{summary.percent}%</span>
          <span className="text-xs text-gray-500">
            {done} de {summary.fieldsTotal} campos
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={summary.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Avance del documento"
          className="mt-2 h-2 overflow-hidden rounded-full bg-gray-100"
        >
          <div className="h-full rounded-full bg-secondary transition-all" style={{ width: `${summary.percent}%` }} />
        </div>
        {summary.issues > 0 && (
          <p className="mt-2 flex items-center gap-1.5 text-xs text-amber-700">
            <LuTriangleAlert className="size-3.5" /> {summary.issues} punto{summary.issues > 1 ? "s" : ""} de la plantilla por revisar
          </p>
        )}
        <p className="mt-2 text-[11px] text-gray-500">
          Personalizar el documento no equivale a cumplir la normativa: revisa el contenido con tu área de prevención.
        </p>
      </Card>

      {variableKeys.length > 0 && (
        <Card title="Datos de la organización">
          <p className="text-[11px] text-gray-500">Se completan una vez y se actualizan en todo el documento.</p>
          <div className="mt-2 space-y-2.5">
            {variableKeys.map((key) => {
              const variable = variables[key];
              if (!variable) return null;
              const uses = variableUses.get(key) ?? 0;
              return (
                <label key={key} className="block">
                  <span className="flex items-center justify-between text-xs font-medium text-gray-700">
                    {variable.label}
                    <span className="flex items-center gap-1.5 text-[10px] font-normal text-gray-400">
                      {variable.source === "org" && variable.value && <span className="text-emerald-700">desde la organización</span>}×{uses}
                    </span>
                  </span>
                  {variable.options?.length ? (
                    <select
                      value={variable.value}
                      onChange={(event) => onSetVariable(key, event.target.value)}
                      className="mt-1 h-9 w-full rounded-lg border border-gray-300 bg-white px-2 text-sm outline-none focus:border-secondary"
                    >
                      <option value="">Seleccionar…</option>
                      {variable.options.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      value={variable.value}
                      onChange={(event) => onSetVariable(key, event.target.value)}
                      className="mt-1 h-9 w-full rounded-lg border border-gray-300 px-2 text-sm outline-none focus:border-secondary"
                    />
                  )}
                </label>
              );
            })}
          </div>
          {canAutofill && (
            <button
              type="button"
              onClick={onAutofill}
              className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-secondary-700 hover:underline"
            >
              <LuWandSparkles className="size-3.5" /> Completar con datos de la organización
            </button>
          )}
        </Card>
      )}

      <Card title={`Pendientes (${pending.length})`}>
        {pending.length === 0 ? (
          <p className="flex items-center gap-1.5 text-xs text-emerald-700">
            <LuCheck className="size-4" /> No quedan campos por completar.
          </p>
        ) : (
          <ul className="max-h-56 space-y-1 overflow-y-auto">
            {shown.map((item, index) => {
              const node = nodesById.get(item.nodeId);
              const where = node ? [labels.get(node.id) ?? node.label, node.title].filter(Boolean).join(" ") : "";
              return (
                <li key={`${item.nodeId}-${index}`}>
                  <button
                    type="button"
                    onClick={() => onSelect(item.nodeId)}
                    className="w-full rounded-lg px-2 py-1 text-left hover:bg-gray-100"
                  >
                    <span className="block truncate text-xs font-medium text-gray-800">{cleanHint(item.hint)}</span>
                    <span className="block truncate text-[11px] text-gray-500">{where}</span>
                  </button>
                </li>
              );
            })}
            {pending.length > shown.length && <li className="px-2 text-[11px] text-gray-500">y {pending.length - shown.length} más…</li>}
          </ul>
        )}
      </Card>

      <Card title="Sección actual">
        {guidance ? (
          <div className="text-xs text-gray-700">
            <p className="font-semibold text-gray-900">{guidance.section}</p>
            <p className="mt-1">{guidance.summary}</p>
            <ul className="mt-2 list-disc space-y-1 pl-4">
              {guidance.tips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-xs text-gray-500">Selecciona una parte del documento para ver su guía de redacción.</p>
        )}
      </Card>

      <Card title="Cómo crear tu documento">
        <ol className="list-decimal space-y-1 pl-4 text-xs text-gray-700">
          <li>Completa los datos de la organización.</li>
          <li>Haz clic en cualquier parte del texto para editarla.</li>
          <li>Excluye lo que no aplique a tu empresa; siempre se puede recuperar.</li>
          <li>Revisa la vista previa antes de finalizar.</li>
        </ol>
      </Card>

      {onAskAi && (
        <section className="rounded-xl bg-gradient-to-br from-[#BDE7FF] to-[#ADF2D3] p-4">
          <h3 className="flex items-center gap-1.5 text-sm font-semibold text-gray-900">
            <LuCircleHelp className="size-4" /> ¿Tienes dudas?
          </h3>
          <p className="mt-1 text-xs text-gray-700">APR Virtual te ayuda a redactar la parte que estás editando.</p>
          <button
            type="button"
            onClick={onAskAi}
            className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-gray-900 shadow-xs hover:bg-gray-50"
          >
            <LuSparkles className="size-3.5" /> Preguntar a APR Virtual
          </button>
        </section>
      )}
    </div>
  );
}
