"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { LuChevronLeft, LuChevronRight, LuChevronsLeft, LuChevronsRight, LuMaximize2, LuMinus, LuPlus } from "react-icons/lu";
import type { StructuredDocumentV2 } from "@/types/technicalDocs";
import PrintableDocument, { type PrintExtras } from "./PrintableDocument";

interface DocumentPreviewProps extends PrintExtras {
  doc: StructuredDocumentV2;
  name: string;
  typeLabel: string;
  /** Contenedor con scroll donde vive la vista previa. */
  scrollRef: RefObject<HTMLElement | null>;
}

/** Ancho de una hoja A4 (210 mm) en píxeles CSS. */
const SHEET_PX = (210 / 25.4) * 96;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 1.5;
const clampZoom = (value: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(value * 20) / 20));

const BUTTON = "grid size-8 place-items-center rounded-md text-gray-700 hover:bg-gray-100 disabled:pointer-events-none disabled:opacity-35";

/** Vista previa paginada con barra para recorrer las hojas y ajustar el zoom. */
export default function DocumentPreview({ scrollRef, ...printProps }: DocumentPreviewProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageInput, setPageInput] = useState("1");
  const [zoom, setZoom] = useState(1);

  const sheets = useCallback(() => Array.from(rootRef.current?.querySelectorAll<HTMLElement>("[data-sheet]") ?? []), []);

  const fitZoom = useCallback(() => {
    const container = scrollRef.current;
    return container ? clampZoom((container.clientWidth - 48) / SHEET_PX) : 1;
  }, [scrollRef]);

  // Las hojas se paginan con zoom 100 %; recién entonces se reduce si la pantalla es angosta.
  const handleReady = useCallback(() => {
    setTotal(sheets().length);
    setZoom((current) => Math.min(current, fitZoom()));
  }, [sheets, fitZoom]);

  // Página actual: la última hoja cuyo borde superior ya pasó el primer tercio de la pantalla.
  useEffect(() => {
    const container = scrollRef.current;
    if (!container || total === 0) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const line = container.getBoundingClientRect().top + container.clientHeight / 3;
      let current = 1;
      sheets().forEach((sheet, i) => {
        if (sheet.getBoundingClientRect().top <= line) current = i + 1;
      });
      setPage(current);
      setPageInput(String(current));
    };
    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    onScroll();
    container.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      container.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [scrollRef, sheets, total, zoom]);

  const goTo = (target: number) => {
    const container = scrollRef.current;
    const sheet = sheets()[Math.min(Math.max(target, 1), total) - 1];
    if (!container || !sheet) return;
    const offset = sheet.getBoundingClientRect().top - container.getBoundingClientRect().top - (barRef.current?.offsetHeight ?? 0) - 12;
    container.scrollTo({ top: container.scrollTop + offset, behavior: "smooth" });
  };

  const submitPage = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const value = Number(new FormData(event.currentTarget).get("page"));
    if (Number.isInteger(value) && value >= 1 && value <= total) goTo(value);
    else setPageInput(String(page));
  };

  return (
    <div ref={rootRef}>
      <div ref={barRef} className="sticky top-0 z-10 flex justify-center pb-4 print:hidden">
        <div
          role="toolbar"
          aria-label="Navegación de la vista previa"
          className="flex flex-wrap items-center justify-center gap-1 rounded-xl border border-gray-200 bg-white/95 px-2 py-1 text-sm shadow-sm backdrop-blur"
        >
          <button type="button" className={BUTTON} onClick={() => goTo(1)} disabled={page <= 1} aria-label="Primera página" title="Primera página">
            <LuChevronsLeft className="size-4" />
          </button>
          <button type="button" className={BUTTON} onClick={() => goTo(page - 1)} disabled={page <= 1} aria-label="Página anterior" title="Página anterior">
            <LuChevronLeft className="size-4" />
          </button>
          <form onSubmit={submitPage} className="flex items-center gap-1.5 px-1 text-gray-600">
            <label htmlFor="preview-page">Página</label>
            <input
              id="preview-page"
              name="page"
              inputMode="numeric"
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value.replace(/\D/g, ""))}
              onBlur={() => setPageInput(String(page))}
              disabled={total === 0}
              className="w-10 rounded-md border border-gray-300 px-1 py-0.5 text-center tabular-nums text-gray-900 focus:border-secondary-500 focus:outline-none"
            />
            <span className="tabular-nums">de {total || "…"}</span>
          </form>
          <button type="button" className={BUTTON} onClick={() => goTo(page + 1)} disabled={page >= total} aria-label="Página siguiente" title="Página siguiente">
            <LuChevronRight className="size-4" />
          </button>
          <button type="button" className={BUTTON} onClick={() => goTo(total)} disabled={page >= total} aria-label="Última página" title="Última página">
            <LuChevronsRight className="size-4" />
          </button>
          <span aria-hidden className="mx-1 h-5 w-px bg-gray-200" />
          <button type="button" className={BUTTON} onClick={() => setZoom((z) => clampZoom(z - 0.1))} disabled={zoom <= MIN_ZOOM} aria-label="Alejar" title="Alejar">
            <LuMinus className="size-4" />
          </button>
          <button type="button" onClick={() => setZoom(1)} className="w-14 rounded-md py-1 text-center tabular-nums text-gray-700 hover:bg-gray-100" title="Volver a 100 %">
            {Math.round(zoom * 100)} %
          </button>
          <button type="button" className={BUTTON} onClick={() => setZoom((z) => clampZoom(z + 0.1))} disabled={zoom >= MAX_ZOOM} aria-label="Acercar" title="Acercar">
            <LuPlus className="size-4" />
          </button>
          <button type="button" className={BUTTON} onClick={() => setZoom(fitZoom())} aria-label="Ajustar al ancho" title="Ajustar al ancho">
            <LuMaximize2 className="size-4" />
          </button>
        </div>
      </div>
      {/* El zoom es un valor continuo; zoom (no transform) escala el diseño real, así el scroll y la navegación calzan. */}
      <div style={{ zoom }}>
        <PrintableDocument {...printProps} onReady={handleReady} />
      </div>
    </div>
  );
}
