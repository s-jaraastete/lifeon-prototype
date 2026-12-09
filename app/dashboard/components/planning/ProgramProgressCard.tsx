"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { buildSCurveSeries, sCurveAt } from "@/lib/preventive/sCurve";
import { todayYmd } from "@/lib/preventive/activityStatus";
import type { ProgramActivity } from "@/types/preventiveProgram";
import ChartTooltip from "../ChartTooltip";
import { Card, CardHeader, formatYmd } from "../shared/ui";

const TEAL = "#008B74";
const PLANNED = "#A3A3A3";

function shortDate(ymd: string): string {
  return formatYmd(ymd).slice(0, 6);
}

export default function ProgramProgressCard({
  activities,
  title = "Avance del programa",
  showCategoryFilter = true,
}: {
  activities: ProgramActivity[];
  title?: string;
  /** El Inicio muestra el programa completo, sin filtro por categoría. */
  showCategoryFilter?: boolean;
}) {
  const [category, setCategory] = useState("Todas");
  const today = todayYmd();

  const categories = useMemo(
    () => Array.from(new Set(activities.map((a) => a.category))).sort((a, b) => a.localeCompare(b, "es")),
    [activities]
  );

  const { result, atToday, data } = useMemo(() => {
    const series = buildSCurveSeries(activities, category);
    const now = new Date();
    now.setHours(12, 0, 0, 0);
    const current = sCurveAt(activities, category, now);
    if (!series.ok) return { result: series, atToday: current, data: [] };

    // Real progress is known only up to today: hide it afterwards and anchor a point on today.
    const points = series.points.map((p) => ({ ...p, actual: p.date <= today ? p.actual : null }));
    if (current && today >= series.minDate && today <= series.maxDate && !points.some((p) => p.date === today)) {
      points.push({ date: today, planned: current.planned, actual: current.actual });
      points.sort((a, b) => a.date.localeCompare(b.date));
    }
    return { result: series, atToday: current, data: points };
  }, [activities, category, today]);

  const gap = atToday ? atToday.actual - atToday.planned : 0;
  const showToday = result.ok && today >= result.minDate && today <= result.maxDate;

  return (
    <Card className="flex flex-col gap-5">
      <CardHeader
        title={title}
        subtitle={
          result.ok
            ? `Avance real acumulado vs. planificado · ${formatYmd(result.minDate)} – ${formatYmd(result.maxDate)}`
            : "Avance real acumulado vs. planificado"
        }
        action={
          <div className="flex flex-wrap items-center justify-end gap-4">
            <div className="hidden items-center gap-4 text-xs text-neutral-secondary sm:flex">
              <span className="flex items-center gap-1.5">
                <span className="h-0.5 w-4 rounded bg-secondary" /> Real
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-4 border-t-2 border-dashed border-grey-400" /> Planificado
              </span>
            </div>
            {showCategoryFilter && (
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              aria-label="Filtrar por categoría"
              className="h-10 cursor-pointer rounded-lg border border-grey-300 bg-white px-3 text-sm text-neutral-secondary outline-none focus:border-secondary"
            >
              <option value="Todas">Todas las categorías</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            )}
          </div>
        }
      />

      {atToday && (
        <dl className="flex flex-wrap gap-y-2 divide-x divide-grey-300">
          {[
            { label: "Avance real a la fecha", value: `${atToday.actual}%`, tone: "text-neutral-primary" },
            { label: "Planificado a la fecha", value: `${atToday.planned}%`, tone: "text-neutral-primary" },
            {
              label: "Brecha",
              value: `${gap > 0 ? "+" : ""}${gap} pts`,
              tone: gap < 0 ? "text-red-error-600" : "text-green-700",
            },
          ].map((item) => (
            <div key={item.label} className="px-5 first:pl-0">
              <dt className="text-xs text-neutral-tertiary">{item.label}</dt>
              <dd className={clsx("text-base font-semibold", item.tone)}>{item.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {result.ok ? (
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 24, right: 16, left: -8, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="#EDEDED" />
              <XAxis
                dataKey="date"
                tickFormatter={shortDate}
                tick={{ fontSize: 11, fill: "#8D8D8D" }}
                tickLine={false}
                axisLine={{ stroke: "#EDEDED" }}
                minTickGap={24}
              />
              <YAxis
                domain={[0, 100]}
                ticks={[0, 25, 50, 75, 100]}
                tickFormatter={(v) => `${v}%`}
                tick={{ fontSize: 11, fill: "#8D8D8D" }}
                tickLine={false}
                axisLine={false}
              />
              <Tooltip
                cursor={{ stroke: "#D4D4D4", strokeDasharray: "3 3" }}
                content={({ active, payload, label }) =>
                  active && payload?.length ? (
                    <ChartTooltip
                      title={formatYmd(String(label))}
                      rows={payload.map((p) => ({
                        label: String(p.name),
                        value: p.value == null ? "—" : `${p.value}%`,
                        color: p.color,
                      }))}
                    />
                  ) : null
                }
              />
              {showToday && (
                <ReferenceLine
                  x={today}
                  stroke="#A3A3A3"
                  strokeDasharray="4 4"
                  label={({ viewBox }) => {
                    const { x = 0, y = 0 } = viewBox as { x?: number; y?: number };
                    const text = `Hoy · ${shortDate(today)}`;
                    return (
                      <g>
                        <rect x={x - 32} y={y - 22} width={64} height={18} rx={4} fill="#111111" />
                        <text x={x} y={y - 9} textAnchor="middle" fontSize={10} fill="#FFFFFF">
                          {text}
                        </text>
                      </g>
                    );
                  }}
                />
              )}
              <Line
                name="Planificado"
                type="monotone"
                dataKey="planned"
                stroke={PLANNED}
                strokeWidth={1.5}
                strokeDasharray="5 4"
                dot={false}
                isAnimationActive={false}
              />
              <Line
                name="Real"
                type="monotone"
                dataKey="actual"
                stroke={TEAL}
                strokeWidth={2}
                connectNulls={false}
                dot={(props) => {
                  const { cx, cy, payload, index } = props as { cx: number; cy: number; payload: { date: string }; index: number };
                  return payload.date === today ? (
                    <circle key={index} cx={cx} cy={cy} r={5} fill={TEAL} stroke="#FFFFFF" strokeWidth={2} />
                  ) : (
                    <g key={index} />
                  );
                }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <p className="rounded-xl bg-grey-100 p-6 text-center text-sm text-neutral-secondary">
          {result.reason === "no_activities"
            ? "No hay actividades en esta categoría."
            : "Las actividades no tienen fechas válidas para construir la curva."}
        </p>
      )}
    </Card>
  );
}
