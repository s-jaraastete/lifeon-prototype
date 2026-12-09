"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import clsx from "clsx";
import {
  LuArrowDown,
  LuArrowUp,
  LuChevronDown,
  LuChevronLeft,
  LuChevronRight,
  LuEllipsis,
  LuEraser,
  LuEye,
  LuFilter,
  LuListFilter,
  LuPencil,
  LuSearch,
  LuTrash2,
  LuTrendingUp,
  LuX,
} from "react-icons/lu";
import { daysFromToday, effectiveStatus, todayYmd } from "@/lib/preventive/activityStatus";
import type { ActivityStatus, ProgramActivity } from "@/types/preventiveProgram";
import { DUE_SOON_DAYS, type TableShortcut } from "./PlanningDashboard";
import { ActionMenu, EmptyState, formatYmd, ProgressBar, buttonClass } from "../shared/ui";
import { StatusBadge } from "./StatusBadge";

const PAGE_SIZE = 10;

const STATUS_TABS: { label: string; value: ActivityStatus | "Todas" }[] = [
  { label: "Todas", value: "Todas" },
  { label: "Atrasadas", value: "Atrasada" },
  { label: "En curso", value: "En curso" },
  { label: "Pendientes", value: "Pendiente" },
  { label: "Cumplidas", value: "Cumplida" },
];

const SORTS = {
  endDate: { label: "Plazo más próximo", get: (a: ProgramActivity) => a.endDate },
  code: { label: "Código", get: (a: ProgramActivity) => a.code || "" },
  name: { label: "Nombre de la actividad", get: (a: ProgramActivity) => a.name },
  progress: { label: "Avance", get: (a: ProgramActivity) => a.progress },
} as const;

type SortKey = keyof typeof SORTS;

const EMPTY_FILTERS = { category: "", area: "", position: "", periodicity: "", user: "" };
type Filters = typeof EMPTY_FILTERS;

interface Props {
  activities: ProgramActivity[];
  shortcut: TableShortcut;
  onClearShortcut: () => void;
  onOpen: (id: string) => void;
  onEdit: (activity: ProgramActivity) => void;
  onRegisterProgress: (activity: ProgramActivity) => void;
  onDelete: (activity: ProgramActivity) => void;
}

function unique(values: (string | undefined)[]): string[] {
  return Array.from(new Set(values.filter((v): v is string => Boolean(v)))).sort((a, b) => a.localeCompare(b, "es"));
}

function FilterSelect({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (v: string) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs text-neutral-secondary">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-[35px] cursor-pointer rounded-lg border border-grey-300 bg-white px-2.5 text-sm text-neutral-primary outline-none focus:border-secondary"
      >
        <option value="">Todos</option>
        {options.map((o) => (
          <option key={o} value={o}>
            {o}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function ActivitiesTable({
  activities,
  shortcut,
  onClearShortcut,
  onOpen,
  onEdit,
  onRegisterProgress,
  onDelete,
}: Props) {
  const today = todayYmd();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<ActivityStatus | "Todas">(shortcut === "Atrasada" ? "Atrasada" : "Todas");
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [sort, setSort] = useState<{ key: SortKey; asc: boolean }>({ key: "endDate", asc: true });
  const [page, setPage] = useState(1);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filtersRef = useRef<HTMLDivElement>(null);
  const sectionRef = useRef<HTMLElement>(null);
  const [minHeight, setMinHeight] = useState(0);
  // Al filtrar o paginar la tarjeta no se achica: si lo hiciera, el scroll de la página saltaría bajo el mouse.
  const keepHeight = () => setMinHeight((h) => Math.max(h, sectionRef.current?.offsetHeight ?? 0));

  // Libera la altura reservada cuando el espacio en blanco sobrante queda fuera de la vista: así no hay salto.
  useEffect(() => {
    if (!minHeight) return;
    const onScroll = (e: Event) => {
      const section = sectionRef.current;
      const content = section?.lastElementChild;
      if (!section || !content) return;
      const scroller = e.target instanceof Element ? e.target : null;
      if (scroller && !scroller.contains(section)) return;
      const viewBottom = scroller ? scroller.getBoundingClientRect().bottom : window.innerHeight;
      const blankTop = content.getBoundingClientRect().bottom + parseFloat(getComputedStyle(section).paddingBottom);
      if (blankTop >= viewBottom) setMinHeight(0);
    };
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => document.removeEventListener("scroll", onScroll, { capture: true });
  }, [minHeight]);

  const dueSoonOnly = shortcut === "dueSoon";

  useEffect(() => {
    if (!filtersOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!filtersRef.current?.contains(e.target as Node)) setFiltersOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [filtersOpen]);

  const options = useMemo(
    () => ({
      category: unique(activities.map((a) => a.category)),
      area: unique(activities.map((a) => a.areaName)),
      position: unique(activities.map((a) => a.responsiblePositionName)),
      periodicity: unique(activities.map((a) => a.periodicity)),
      user: unique(activities.map((a) => a.responsibleUserName)),
    }),
    [activities]
  );

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = activities
      .map((a) => ({ a, status: effectiveStatus(a, today) }))
      .filter(({ a, status: s }) => {
        if (status !== "Todas" && s !== status) return false;
        if (dueSoonOnly && (s === "Cumplida" || s === "Atrasada" || daysFromToday(a.endDate, today) > DUE_SOON_DAYS)) {
          return false;
        }
        if (filters.category && a.category !== filters.category) return false;
        if (filters.area && a.areaName !== filters.area) return false;
        if (filters.position && a.responsiblePositionName !== filters.position) return false;
        if (filters.periodicity && a.periodicity !== filters.periodicity) return false;
        if (filters.user && a.responsibleUserName !== filters.user) return false;
        if (!q) return true;
        return [a.code, a.name, a.responsibleUserName, a.category].some((v) => v?.toLowerCase().includes(q));
      });
    const get = SORTS[sort.key].get;
    list.sort((x, y) => {
      const va = get(x.a);
      const vb = get(y.a);
      const cmp = typeof va === "number" && typeof vb === "number" ? va - vb : String(va).localeCompare(String(vb), "es");
      return sort.asc ? cmp : -cmp;
    });
    return list;
  }, [activities, today, status, dueSoonOnly, filters, query, sort]);

  const activeFilters = Object.values(filters).filter(Boolean).length;
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const currentPage = Math.min(page, pages);
  const visible = rows.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const clearAll = () => {
    setFilters(EMPTY_FILTERS);
    setQuery("");
    setStatus("Todas");
    setPage(1);
    onClearShortcut();
  };

  const setFilter = (key: keyof Filters) => (value: string) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  };

  return (
    <section
      ref={sectionRef}
      onPointerDownCapture={keepHeight}
      onKeyDownCapture={keepHeight}
      style={{ minHeight: minHeight || undefined }}
      className="flex flex-col gap-5 rounded-2xl bg-white p-5"
    >
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex h-[35px] min-w-[220px] flex-1 items-center gap-2.5 rounded-lg border border-grey-300 px-4">
          <LuSearch className="size-5 shrink-0 text-neutral-tertiary" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            placeholder="Buscar código, actividad o responsable"
            className="min-w-0 flex-1 bg-transparent text-base text-neutral-primary outline-none placeholder:text-neutral-tertiary"
          />
        </label>
        <div className="flex h-[35px] gap-1 overflow-x-auto rounded-lg border border-grey-300 bg-grey-200 p-[3px]" role="tablist">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.value}
              type="button"
              role="tab"
              aria-selected={status === tab.value}
              onClick={() => {
                setStatus(tab.value);
                setPage(1);
              }}
              className={clsx(
                "shrink-0 cursor-pointer rounded-md px-1.5 text-sm",
                status === tab.value ? "bg-white font-medium text-neutral-primary" : "text-neutral-secondary"
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <div ref={filtersRef} className="relative">
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            aria-expanded={filtersOpen}
            className="flex h-[35px] cursor-pointer items-center gap-2 rounded-lg border border-grey-300 px-4 text-sm text-neutral-primary hover:bg-grey-100"
          >
            <LuListFilter className="size-4" />
            Filtros
            {activeFilters > 0 && (
              <span className="flex size-4 items-center justify-center rounded-full bg-secondary text-[10px] font-medium text-white">
                {activeFilters}
              </span>
            )}
            <LuChevronDown className="size-4" />
          </button>
          {filtersOpen && (
            <div className="absolute right-0 top-full z-30 mt-1 flex w-[245px] flex-col gap-3 rounded-xl bg-white p-3 shadow-[0_8px_24px_-4px_rgba(0,0,0,0.12)]">
              <p className="flex items-center gap-1.5 text-sm text-neutral-primary">
                <LuFilter className="size-4 text-secondary" /> Filtros
              </p>
              <div className="flex flex-col gap-1">
                <span className="text-xs text-neutral-secondary">Ordenar por</span>
                <div className="flex gap-1.5">
                  <select
                    value={sort.key}
                    onChange={(e) => setSort((s) => ({ ...s, key: e.target.value as SortKey }))}
                    className="h-[35px] min-w-0 flex-1 cursor-pointer rounded-lg border border-grey-300 bg-white px-2.5 text-sm text-neutral-primary outline-none focus:border-secondary"
                  >
                    {(Object.keys(SORTS) as SortKey[]).map((k) => (
                      <option key={k} value={k}>
                        {SORTS[k].label}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => setSort((s) => ({ ...s, asc: !s.asc }))}
                    aria-label={sort.asc ? "Orden ascendente" : "Orden descendente"}
                    title={sort.asc ? "Ascendente" : "Descendente"}
                    className="flex size-[35px] shrink-0 cursor-pointer items-center justify-center rounded-lg border border-grey-300 text-secondary hover:bg-grey-100"
                  >
                    {sort.asc ? <LuArrowDown className="size-4" /> : <LuArrowUp className="size-4" />}
                  </button>
                </div>
              </div>
              <FilterSelect label="Categoría" value={filters.category} options={options.category} onChange={setFilter("category")} />
              <FilterSelect label="Área" value={filters.area} options={options.area} onChange={setFilter("area")} />
              <FilterSelect label="Responsable" value={filters.position} options={options.position} onChange={setFilter("position")} />
              <FilterSelect label="Periodicidad" value={filters.periodicity} options={options.periodicity} onChange={setFilter("periodicity")} />
              <FilterSelect label="Usuario asignado" value={filters.user} options={options.user} onChange={setFilter("user")} />
              <button
                type="button"
                onClick={() => {
                  setFilters(EMPTY_FILTERS);
                  setPage(1);
                }}
                className={clsx(buttonClass("outline"), "h-[35px] w-full")}
              >
                <LuEraser className="size-4" /> Limpiar filtros
              </button>
            </div>
          )}
        </div>
      </div>

      {dueSoonOnly && (
        <span className="flex w-fit items-center gap-1.5 rounded-full bg-teal-50 py-1 pl-3 pr-2 text-xs font-medium text-secondary">
          Próximas a vencer ({DUE_SOON_DAYS} días)
          <button type="button" onClick={onClearShortcut} aria-label="Quitar filtro" className="cursor-pointer">
            <LuX className="size-3.5" />
          </button>
        </span>
      )}

      {rows.length === 0 ? (
        <EmptyState
          title={activities.length === 0 ? "Aún no tienes actividades" : "No encontramos actividades"}
          description={
            activities.length === 0
              ? "Comienza creando tu primera actividad"
              : "Prueba con otra búsqueda o ajusta los filtros aplicados"
          }
        >
          {activities.length > 0 && (
            <button type="button" onClick={clearAll} className={buttonClass("outline")}>
              <LuEraser className="size-4" /> Limpiar filtros
            </button>
          )}
        </EmptyState>
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg border border-grey-300">
            <table className="w-full min-w-[960px] text-left">
              <thead>
                <tr className="border-b border-grey-300 text-sm font-medium text-neutral-primary">
                  {["Código", "Actividad", "Responsable", "Plazo", "Avance", "Estado"].map((h) => (
                    <th key={h} scope="col" className="px-5 py-3 font-medium">
                      {h}
                    </th>
                  ))}
                  <th scope="col" className="px-5 py-3 text-center font-medium">
                    Acciones
                  </th>
                </tr>
              </thead>
              <tbody>
                {visible.map(({ a, status: s }) => (
                  <tr
                    key={a.id}
                    onClick={() => onOpen(a.id)}
                    className="cursor-pointer border-b border-grey-300 text-sm last:border-b-0 hover:bg-grey-100"
                  >
                    <td className="whitespace-nowrap px-5 py-3 text-neutral-secondary">{a.code || "—"}</td>
                    <td className="max-w-[240px] px-5 py-3">
                      <p className="truncate text-neutral-primary" title={a.name}>
                        {a.name}
                      </p>
                      <p className="truncate text-neutral-tertiary">{a.category}</p>
                    </td>
                    <td className="max-w-[180px] px-5 py-3">
                      <p className="truncate text-neutral-secondary">{a.responsibleUserName || "Sin asignar"}</p>
                      <p className="truncate text-neutral-tertiary">{a.areaName || "—"}</p>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3">
                      <p className={s === "Atrasada" ? "text-red-error-600" : "text-neutral-secondary"}>
                        {formatYmd(a.endDate)}
                      </p>
                      <p className="text-neutral-tertiary">{a.periodicity}</p>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <ProgressBar value={a.progress} className="w-[100px]" />
                        <span className="w-9 text-xs text-neutral-primary">{a.progress}%</span>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <StatusBadge status={s} />
                    </td>
                    <td className="px-5 py-3" onClick={(e) => e.stopPropagation()}>
                      <div className="flex justify-center">
                        <ActionMenu
                          trigger={({ toggle, open }) => (
                            <button
                              type="button"
                              onClick={toggle}
                              aria-label={`Acciones de ${a.name}`}
                              aria-expanded={open}
                              className="flex size-8 cursor-pointer items-center justify-center rounded-lg border border-grey-300 text-neutral-primary hover:bg-grey-100"
                            >
                              <LuEllipsis className="size-4" />
                            </button>
                          )}
                          items={[
                            { label: "Ver detalles", icon: <LuEye />, onClick: () => onOpen(a.id) },
                            { label: "Editar", icon: <LuPencil />, onClick: () => onEdit(a) },
                            ...(a.progress < 100
                              ? [{ label: "Registrar avance", icon: <LuTrendingUp />, onClick: () => onRegisterProgress(a) }]
                              : []),
                            { label: "Eliminar", icon: <LuTrash2 />, onClick: () => onDelete(a), danger: true },
                          ]}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-neutral-secondary">
              Mostrando {(currentPage - 1) * PAGE_SIZE + 1}–{Math.min(currentPage * PAGE_SIZE, rows.length)} de {rows.length}{" "}
              actividades
            </p>
            {pages > 1 && (
              <nav className="flex items-center gap-1" aria-label="Paginación">
                <button
                  type="button"
                  onClick={() => setPage(currentPage - 1)}
                  disabled={currentPage === 1}
                  aria-label="Página anterior"
                  className="flex size-8 cursor-pointer items-center justify-center rounded-lg border border-grey-300 text-neutral-secondary disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <LuChevronLeft className="size-4" />
                </button>
                {Array.from({ length: pages }, (_, i) => i + 1).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setPage(n)}
                    aria-current={n === currentPage ? "page" : undefined}
                    className={clsx(
                      "flex size-8 cursor-pointer items-center justify-center rounded-lg text-sm",
                      n === currentPage ? "bg-teal-100 font-medium text-secondary" : "text-neutral-secondary hover:bg-grey-100"
                    )}
                  >
                    {n}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setPage(currentPage + 1)}
                  disabled={currentPage === pages}
                  aria-label="Página siguiente"
                  className="flex size-8 cursor-pointer items-center justify-center rounded-lg border border-grey-300 text-neutral-secondary disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <LuChevronRight className="size-4" />
                </button>
              </nav>
            )}
          </div>
        </>
      )}
    </section>
  );
}
