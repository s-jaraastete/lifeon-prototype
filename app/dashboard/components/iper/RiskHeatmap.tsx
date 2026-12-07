"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import { LuSquareDashed } from "react-icons/lu";
import { GRID_3X3_VEP, SIGNIFICANCE_GRID_5X5, type HeatmapColor } from "@/lib/riskEngine/riskMatrixHeatmap";

export interface HeatmapPoint {
  id: string;
  prob: number;
  sev: number;
  title: string;
  matrixName?: string;
  workCenter?: string;
  processTask?: string;
  score: number;
}

interface Cell {
  key: string;
  prob: number;
  sev: number;
  label: number;
  color: HeatmapColor;
}

const LEVEL: Record<HeatmapColor, string> = { green: "Bajo", yellow: "Medio", orange: "Alto", red: "Crítico" };

const CELL_BG: Record<HeatmapColor, string> = {
  green: "bg-emerald-400",
  yellow: "bg-yellow-400",
  orange: "bg-orange-400",
  red: "bg-red-error-500",
};
const BADGE_TEXT: Record<HeatmapColor, string> = {
  green: "text-emerald-600",
  yellow: "text-yellow-600",
  orange: "text-orange-500",
  red: "text-red-error-600",
};
const DOT: Record<HeatmapColor, string> = {
  green: "bg-emerald-400",
  yellow: "bg-yellow-400",
  orange: "bg-orange-400",
  red: "bg-red-error-500",
};

const SCALES = {
  "5x5": {
    rows: SIGNIFICANCE_GRID_5X5.map((row) => row.map((c) => ({ key: `${c.prob}-${c.impact}`, prob: c.prob, sev: c.impact, label: c.val, color: c.color }))),
    yLabel: "IMPACTO",
    legend: ["Bajo (1-5)", "Medio (6-12)", "Alto (13-19)", "Crítico (20-25)"],
  },
  "3x3": {
    rows: GRID_3X3_VEP.map((row) => row.map((c) => ({ key: `${c.prob}-${c.severidad}`, prob: c.prob, sev: c.severidad, label: c.vep, color: c.color }))),
    yLabel: "SEVERIDAD",
    legend: ["Bajo (1-2)", "Medio (4)", "Alto (8)", "Crítico (16)"],
  },
} satisfies Record<string, { rows: Cell[][]; yLabel: string; legend: string[] }>;

const LEGEND_COLORS: HeatmapColor[] = ["green", "yellow", "orange", "red"];

/** Mapa de calor Probabilidad (residual) × Impacto con detalle de los riesgos de la casilla elegida. */
export default function RiskHeatmap({ points, scale }: { points: HeatmapPoint[]; scale: "5x5" | "3x3" }) {
  const config = SCALES[scale];
  const [selected, setSelected] = useState<Cell | null>(null);

  const byCell = useMemo(() => {
    const map = new Map<string, HeatmapPoint[]>();
    for (const p of points) {
      const key = `${p.prob}-${p.sev}`;
      map.set(key, [...(map.get(key) ?? []), p]);
    }
    return map;
  }, [points]);

  const xValues = config.rows[0].map((c) => c.prob);
  const selectedPoints = selected ? byCell.get(selected.key) ?? [] : [];

  return (
    <div className="grid gap-5 rounded-2xl border border-grey-300 p-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,340px)] xl:grid-cols-[minmax(0,1fr)_minmax(0,400px)]">
      <div className="flex flex-col gap-4">
        <div className="flex gap-3">
          <div className="flex w-10 shrink-0 items-center justify-center rounded-full bg-grey-100 py-4">
            <span className="-rotate-90 whitespace-nowrap text-xs font-semibold tracking-wide text-neutral-secondary">{config.yLabel}</span>
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            {config.rows.map((row) => (
              <div key={row[0].sev} className="flex items-center gap-2">
                <span className="w-5 shrink-0 text-center text-xs font-semibold text-neutral-tertiary">{row[0].sev}</span>
                {row.map((cell) => {
                  const count = byCell.get(cell.key)?.length ?? 0;
                  const isSelected = selected?.key === cell.key;
                  return (
                    <button
                      key={cell.key}
                      type="button"
                      onClick={() => setSelected(isSelected ? null : cell)}
                      aria-pressed={isSelected}
                      aria-label={`Casilla ${cell.label}, nivel ${LEVEL[cell.color]}, ${count} riesgos`}
                      className={clsx(
                        "relative flex aspect-square min-w-0 flex-1 cursor-pointer items-center justify-center rounded-lg transition",
                        CELL_BG[cell.color],
                        isSelected ? "ring-4 ring-secondary/40" : "hover:brightness-95"
                      )}
                    >
                      {count > 0 && (
                        <span className={clsx("flex size-7 items-center justify-center rounded-full bg-white text-sm font-semibold shadow-sm", BADGE_TEXT[cell.color])}>
                          {count}
                        </span>
                      )}
                      <span className="absolute bottom-1 right-1.5 text-xs font-semibold text-black/45">{cell.label}</span>
                    </button>
                  );
                })}
              </div>
            ))}
            <div className="flex gap-2 pl-7">
              {xValues.map((x) => (
                <span key={x} className="flex-1 text-center text-xs font-semibold text-neutral-tertiary">
                  {x}
                </span>
              ))}
            </div>
            <div className="ml-7 rounded-full bg-grey-100 py-2 text-center text-xs font-semibold tracking-wide text-neutral-secondary">
              PROBABILIDAD (RESIDUAL)
            </div>
          </div>
        </div>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 rounded-lg bg-grey-100 px-3 py-2">
          {config.legend.map((label, i) => (
            <li key={label} className="flex items-center gap-2 text-xs font-medium text-neutral-secondary">
              <span className={clsx("size-2.5 rounded-full", DOT[LEGEND_COLORS[i]])} aria-hidden />
              {label}
            </li>
          ))}
        </ul>
      </div>

      <aside className="flex min-h-[320px] flex-col rounded-xl bg-teal-50/60 p-4">
        {!selected ? (
          <div className="m-auto flex max-w-[300px] flex-col items-center gap-2 text-center">
            <LuSquareDashed className="size-7 text-secondary" aria-hidden />
            <p className="text-base font-medium text-neutral-primary">Sin selección</p>
            <p className="text-sm text-neutral-secondary">
              Selecciona una casilla de la matriz para ver los procesos y riesgos asociados a ese nivel
            </p>
          </div>
        ) : (
          <>
            <h3 className="text-lg font-medium text-neutral-primary">
              Casilla {selected.label} • Nivel de riesgo {LEVEL[selected.color]}
            </h3>
            <p className="text-sm text-neutral-secondary">
              {selectedPoints.length === 0
                ? "No hay riesgos vinculados a este nivel."
                : `Se encontraron ${selectedPoints.length} ${selectedPoints.length === 1 ? "riesgo vinculado" : "riesgos vinculados"} a este nivel.`}
            </p>
            <ul className="mt-4 flex max-h-[420px] flex-col gap-3 overflow-y-auto pr-1">
              {selectedPoints.map((p) => (
                <li key={p.id} className="flex flex-col gap-1 rounded-xl bg-white p-4 shadow-[0_6px_16px_-4px_rgba(0,0,0,0.04)]">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-base font-medium text-neutral-primary">{p.title}</p>
                    <span className="shrink-0 rounded-md bg-teal-50 px-2 py-0.5 text-[10px] font-medium text-teal-700">
                      Casilla {selected.label}
                    </span>
                  </div>
                  {p.matrixName && <Detail label="Matriz" value={p.matrixName} />}
                  {p.workCenter && <Detail label="Centro de trabajo" value={p.workCenter} />}
                  {p.processTask && <Detail label="Proceso/tarea" value={p.processTask} />}
                  <p className="mt-1 text-sm text-neutral-primary">
                    <span className="font-medium">Puntaje residual:</span> {p.score} pts.
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}
      </aside>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <p className="text-xs text-neutral-secondary">
      <span className="font-medium text-neutral-primary">{label}:</span> {value}
    </p>
  );
}
