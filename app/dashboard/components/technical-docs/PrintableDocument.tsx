import clsx from "clsx";
import { Fragment, useEffect, useRef, useState } from "react";
import { computeLabels } from "@/lib/technicalDocs/numbering";
import { buildIndex } from "@/lib/technicalDocs/toc";
import { variableResolver } from "@/lib/technicalDocs/variables";
import type { DocNode, StructuredDocumentV2 } from "@/types/technicalDocs";
import { HEADING_CLASSES } from "./NodeBlock";
import { paginate } from "./paginate";
import RichView from "./RichView";

interface PrintableDocumentProps {
  doc: StructuredDocumentV2;
  name: string;
  typeLabel: string;
  /** Se llama cuando todas las hojas están armadas (la impresión espera esta señal). */
  onReady?: () => void;
}

/** Hoja A4. La fuente es fija para que la vista previa y el PDF corten las páginas igual. */
const SHEET_CLASSES =
  "relative h-[297mm] w-[210mm] shrink-0 overflow-hidden bg-white font-[Arial,Helvetica,sans-serif] text-gray-900 shadow-md ring-1 ring-gray-200 print:h-[296mm] print:shadow-none print:ring-0";

function createSheet(owner: Document, header: { left: string; right: string }): { sheet: HTMLElement; content: HTMLElement } {
  const sheet = owner.createElement("div");
  sheet.setAttribute("data-sheet", "");
  sheet.className = SHEET_CLASSES;
  const top = owner.createElement("div");
  top.className = "absolute inset-x-[18mm] top-[10mm] flex justify-between gap-4 border-b border-gray-300 pb-1 text-[9px] text-gray-500";
  [header.left, header.right].forEach((text) => {
    const span = owner.createElement("span");
    span.className = "truncate";
    span.textContent = text;
    top.appendChild(span);
  });
  const content = owner.createElement("div");
  content.className = "absolute inset-x-[18mm] top-[22mm] h-[253mm] overflow-hidden [contain:strict]";
  const bottom = owner.createElement("div");
  bottom.setAttribute("data-page-number", "");
  bottom.className = "absolute inset-x-[18mm] bottom-[9mm] text-right text-[9px] text-gray-500";
  sheet.append(top, content, bottom);
  return { sheet, content };
}

/** Mismo render para la vista previa y para el PDF: sin marcas de campo, notas ni nodos excluidos. */
export default function PrintableDocument({ doc, name, typeLabel, onReady }: PrintableDocumentProps) {
  const sourceRef = useRef<HTMLDivElement>(null);
  const pagesRef = useRef<HTMLDivElement>(null);
  const readyRef = useRef(onReady);
  useEffect(() => {
    readyRef.current = onReady;
  }, [onReady]);
  const [paginating, setPaginating] = useState(true);

  const labels = computeLabels(doc);
  const resolve = variableResolver(doc);
  const index = buildIndex(doc);
  const visibleFront = doc.front.filter((n) => !n.excluded);
  // La portada de la plantilla (sin tablas) se usa en la hoja de portada; una ficha con tabla va en el cuerpo.
  const templateCover = visibleFront.find((n) => n.kind === "cover" && !n.body.content.some((b) => b.type === "table"));
  const company = resolve("empresa") || resolve("razonSocial");
  const headerRight = [doc.meta.code, doc.meta.version && `Versión ${doc.meta.version}`].filter(Boolean).join(" · ");
  const coverRows = [
    ["Empresa", company],
    ["Documento", name],
    ["Código", doc.meta.code],
    ["Versión", doc.meta.version],
    ["Fecha", doc.meta.date],
  ].filter((row): row is [string, string] => Boolean(row[1]));

  useEffect(() => {
    const source = sourceRef.current;
    const out = pagesRef.current;
    if (!source || !out) return;
    let cancelled = false;
    const owner = out.ownerDocument;
    const run = async () => {
      await owner.fonts?.ready;
      await Promise.all(Array.from(source.querySelectorAll("img")).map((img) => img.decode().catch(() => undefined)));
      if (cancelled) return;
      out.replaceChildren();
      const sheets: HTMLElement[] = [];
      paginate(source, () => {
        const { sheet, content } = createSheet(owner, { left: name, right: headerRight });
        out.appendChild(sheet);
        sheets.push(sheet);
        return content;
      });
      // La portada es la página 1 y no lleva número.
      const total = sheets.length + 1;
      const pageOf = new Map<string, number>();
      sheets.forEach((sheet, i) => {
        sheet.querySelector("[data-page-number]")!.textContent = `Página ${i + 2} de ${total}`;
        sheet.querySelectorAll("[data-node-id]").forEach((el) => {
          const id = el.getAttribute("data-node-id")!;
          if (!pageOf.has(id)) pageOf.set(id, i + 2);
        });
      });
      out.querySelectorAll("[data-toc]").forEach((li) => {
        const page = pageOf.get(li.getAttribute("data-toc")!);
        const slot = li.querySelector("[data-toc-page]");
        if (slot && page) slot.textContent = String(page);
      });
      setPaginating(false);
      readyRef.current?.();
    };
    // Deja pintar el aviso de carga antes de medir: en documentos largos el reparto toma un momento.
    const timer = window.setTimeout(() => void run(), 30);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [doc, name, headerRight]);

  const renderNode = (node: DocNode): React.ReactNode => {
    if (node.excluded || node === templateCover) return null;
    const label = labels.get(node.id) ?? node.label;
    const heading = [label, node.title].filter(Boolean).join(" ");
    const inline = node.inlineLabel && label;
    return (
      <Fragment key={node.id}>
        <section data-break-before={node.kind === "annex" || node.kind === "record" ? "" : undefined}>
          {node.kind !== "article" && heading && (
            <h2 data-keep-next="" data-node-id={node.id} className={HEADING_CLASSES[node.kind]}>
              {heading}
            </h2>
          )}
          <div className={clsx(inline && "[&_p:first-of-type]:mt-0")}>
            {inline && (
              <span data-keep-next="" className="float-left mr-1.5 text-[13px] font-bold">
                {label}
              </span>
            )}
            <RichView doc={node.body} resolve={resolve} mode="print" />
          </div>
        </section>
        {node.children.map(renderNode)}
      </Fragment>
    );
  };

  return (
    <div className="overflow-x-auto print:overflow-visible">
      <div className="flex w-max flex-col items-center gap-6 px-2 pb-6 print:block print:gap-0 print:p-0">
        <div data-sheet="" data-first="" className={SHEET_CLASSES}>
          <div className="absolute inset-[20mm] flex flex-col">
            <div className="flex items-start justify-between gap-6">
              {doc.meta.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={doc.meta.logoUrl} alt={company || "Logo"} className="max-h-[22mm] max-w-[60mm] object-contain" />
              ) : (
                <p className="text-sm font-bold uppercase tracking-[0.15em] text-gray-800">{company}</p>
              )}
              {doc.meta.code && <p className="text-xs text-gray-500">{doc.meta.code}</p>}
            </div>

            <div className="flex flex-1 flex-col justify-center">
              <span className="mb-6 block h-1.5 w-20 rounded-full bg-secondary" />
              {templateCover ? (
                <RichView
                  doc={templateCover.body}
                  resolve={resolve}
                  mode="print"
                  className="[&_[data-box]]:border-0! [&_[data-box]]:px-0! [&_p]:text-[26px] [&_p]:leading-tight"
                />
              ) : (
                <>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gray-500">{typeLabel}</p>
                  <h1 className="mt-3 text-[34px] font-bold leading-tight">{name}</h1>
                </>
              )}
            </div>

            {coverRows.length > 0 && (
              <table className="w-full border-collapse text-[11px]">
                <tbody>
                  {coverRows.map(([label, value]) => (
                    <tr key={label} className="border-t border-gray-300">
                      <th className="w-32 py-1.5 pr-3 text-left font-semibold text-gray-600">{label}</th>
                      <td className="py-1.5 text-gray-900">{value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {paginating && (
          <p role="status" className="py-6 text-sm text-gray-600 print:hidden">
            Preparando las páginas…
          </p>
        )}
        <div ref={pagesRef} className="contents" />
      </div>

      {/* Flujo completo sin paginar: es la fuente que se reparte en hojas. */}
      <div ref={sourceRef} hidden>
        {index.length > 0 && (
          <>
            <nav aria-label="Índice">
              <h2 data-keep-next="" className="mb-3 text-base font-bold uppercase tracking-wide">
                Índice
              </h2>
              <ul className="text-[12px]">
                {index.map((entry) => (
                  <li key={entry.id} data-toc={entry.id} className={clsx("flex gap-3 py-px", entry.level === 1 ? "font-semibold" : "pl-4")}>
                    <span className="min-w-0 flex-1">{entry.text}</span>
                    <span data-toc-page="" className="w-8 shrink-0 text-right tabular-nums" />
                  </li>
                ))}
              </ul>
            </nav>
            <div data-force-break="" />
          </>
        )}
        {visibleFront.map(renderNode)}
        {doc.body.map(renderNode)}
        {doc.back.map(renderNode)}
      </div>
    </div>
  );
}
