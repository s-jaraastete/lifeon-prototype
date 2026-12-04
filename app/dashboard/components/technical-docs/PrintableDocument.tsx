import clsx from "clsx";
import { Fragment, useEffect, useRef, useState } from "react";
import { LuBadgeCheck } from "react-icons/lu";
import { computeLabels } from "@/lib/technicalDocs/numbering";
import { richPlainText } from "@/lib/technicalDocs/richText";
import { buildIndex } from "@/lib/technicalDocs/toc";
import { variableResolver } from "@/lib/technicalDocs/variables";
import type { DocNode, DocNodeKind, DocumentSignature, DocumentStatus, SignatureRole, StructuredDocumentV2 } from "@/types/technicalDocs";
import { HEADING_CLASSES } from "./NodeBlock";
import { paginate } from "./paginate";
import RichView from "./RichView";
import { TYPE_STYLES } from "./typeStyles";

/** Datos que no viven en el contenido del documento pero salen impresos. */
export interface PrintExtras {
  status?: DocumentStatus;
  /** Logo de la organización; el del documento (`meta.logoUrl`) tiene prioridad. */
  logoUrl?: string | null;
  signatures?: DocumentSignature[];
}

interface PrintableDocumentProps extends PrintExtras {
  doc: StructuredDocumentV2;
  name: string;
  typeLabel: string;
  /** Se llama cuando todas las hojas están armadas (la impresión espera esta señal). */
  onReady?: () => void;
}

/** Hoja A4. Las fuentes son fijas para que la vista previa y el PDF corten las páginas igual. */
const SHEET_CLASSES =
  "relative h-[297mm] w-[210mm] shrink-0 overflow-hidden bg-white font-[Arial,Helvetica,sans-serif] text-gray-900 shadow-md ring-1 ring-gray-200 print:h-[296mm] print:shadow-none print:ring-0";
const DISPLAY_FONT = "font-[family-name:var(--font-poppins),Arial,sans-serif]";
const ACCENT_BAR = "bg-linear-to-r from-secondary-700 via-secondary-400 to-[#ADF2D3]";

const SIGNATURE_SLOTS: { role: SignatureRole; title: string }[] = [
  { role: "elaborado", title: "Elaborado por" },
  { role: "revisado", title: "Revisado por" },
  { role: "aprobado", title: "Aprobado por" },
];

/** Títulos del cuerpo con el acento de la marca; los niveles menores quedan sobrios. */
const PRINT_HEADING: Partial<Record<DocNodeKind, string>> = {
  preamble: "text-secondary-800!",
  chapter: "text-secondary-800!",
  title: "text-secondary-800!",
  section: "border-l-[1.2mm] border-secondary-500 pl-[2.5mm] text-secondary-900!",
  changelog: "border-l-[1.2mm] border-secondary-500 pl-[2.5mm] text-secondary-900!",
  approval: "border-l-[1.2mm] border-secondary-500 pl-[2.5mm] text-secondary-900!",
  annex: "border-l-[1.2mm] border-secondary-500 pl-[2.5mm] text-secondary-900!",
  record: "text-secondary-800!",
};

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? iso
    : date.toLocaleString("es-CL", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
}

interface HeaderProps {
  logoUrl?: string | null;
  company: string;
  typeLabel: string;
  name: string;
  meta: StructuredDocumentV2["meta"];
  status?: DocumentStatus;
  /** Fecha en que el documento quedó vigente (firma del aprobador). */
  date: string;
}

/** Encabezado de todas las hojas: logo, documento y datos de control. */
function RunningHeader({ logoUrl, company, typeLabel, name, meta, status, date }: HeaderProps) {
  const rows = [
    ["Fecha", date],
    ["Código", meta.code],
    ["Versión", meta.version],
    ["Estado", status],
  ] as const;
  return (
    <div className="overflow-hidden rounded-[2.5mm] border border-gray-300 bg-white">
      <div className="grid h-[19mm] grid-cols-[40mm_1fr_46mm]">
        <div className="flex items-center justify-center border-r border-gray-300 px-[3mm]">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt={company || "Logo de la empresa"} className="max-h-[14mm] max-w-[34mm] object-contain" />
          ) : (
            <span className={clsx(DISPLAY_FONT, "text-center text-[9px] font-bold uppercase leading-tight tracking-wide text-gray-700")}>
              {company || "Logo empresa"}
            </span>
          )}
        </div>
        <div className="flex flex-col items-center justify-center px-[3mm] text-center">
          <span className="text-[7px] font-semibold uppercase tracking-[0.18em] text-secondary-700">{typeLabel}</span>
          <span className={clsx(DISPLAY_FONT, "mt-[1mm] line-clamp-2 text-[10.5px] font-bold uppercase leading-tight text-gray-900")}>{name}</span>
        </div>
        <dl className="grid grid-cols-[auto_1fr] content-center gap-x-[2mm] gap-y-[0.6mm] border-l border-gray-300 px-[3mm] text-[8px]">
          {rows.map(([label, value]) => (
            <Fragment key={label}>
              <dt className="text-gray-500">{label}:</dt>
              <dd className="truncate font-semibold text-gray-900">{value || "—"}</dd>
            </Fragment>
          ))}
        </dl>
      </div>
      <div className={clsx("h-[1.2mm]", ACCENT_BAR)} />
    </div>
  );
}

/** Pie de todas las hojas; el número de página se completa al terminar de paginar. */
function RunningFooter({ left }: { left: string }) {
  return (
    <div className="flex items-center gap-[3mm] text-[8px] text-gray-500">
      <span className="max-w-[90mm] truncate">{left}</span>
      <span className={clsx("h-[0.8mm] flex-1 rounded-full", ACCENT_BAR)} />
      <span data-page-number="" className="font-semibold tabular-nums text-gray-700" />
    </div>
  );
}

/** Cuadro de firmas de la portada. Sin firma registrada queda con líneas para firmar a mano. */
function SignatureBlock({ signatures }: { signatures: DocumentSignature[] }) {
  return (
    <div className="grid grid-cols-3 overflow-hidden rounded-[2.5mm] border border-gray-300">
      {SIGNATURE_SLOTS.map(({ role, title }) => {
        const signature = signatures.find((s) => s.role === role);
        return (
          <div key={role} className="flex flex-col border-l border-gray-300 first:border-l-0">
            <p className="bg-secondary-800 py-[1.6mm] text-center text-[8px] font-semibold uppercase tracking-[0.16em] text-white">{title}</p>
            <div className="flex h-[34mm] flex-col justify-between p-[3mm]">
              {signature ? (
                <>
                  <div>
                    <p className={clsx(DISPLAY_FONT, "text-[10.5px] font-bold leading-tight text-gray-900")}>{signature.name}</p>
                    <p className="mt-[0.6mm] text-[8.5px] text-gray-600">{signature.position}</p>
                  </div>
                  <div className="rounded-[1.5mm] border border-secondary-200 bg-secondary-50 px-[2mm] py-[1.4mm] text-[7px] leading-snug text-secondary-900">
                    <p className="flex items-center gap-1 font-semibold">
                      <LuBadgeCheck className="size-[3mm] shrink-0" /> Firma electrónica simple
                    </p>
                    <p>{formatDateTime(signature.signedAt)}</p>
                    <p className="font-mono">Cód. {signature.code}</p>
                  </div>
                </>
              ) : (
                ["Nombre", "Cargo", "Firma y fecha"].map((label) => (
                  <p key={label} className="border-b border-dashed border-gray-300 pb-[0.8mm] text-[7.5px] text-gray-400">
                    {label}
                  </p>
                ))
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Mismo render para la vista previa y para el PDF: sin marcas de campo, notas ni nodos excluidos. */
export default function PrintableDocument({ doc, name, typeLabel, onReady, status, logoUrl, signatures = [] }: PrintableDocumentProps) {
  const sourceRef = useRef<HTMLDivElement>(null);
  const pagesRef = useRef<HTMLDivElement>(null);
  const chromeRef = useRef<HTMLDivElement>(null);
  const readyRef = useRef(onReady);
  useEffect(() => {
    readyRef.current = onReady;
  }, [onReady]);
  const [paginating, setPaginating] = useState(true);

  const labels = computeLabels(doc);
  const resolve = variableResolver(doc);
  const index = buildIndex(doc);
  const visibleFront = doc.front.filter((n) => !n.excluded);
  // La portada de la plantilla (sin tablas) se resume en la portada; una ficha con tabla va en el cuerpo.
  const templateCover = visibleFront.find((n) => n.kind === "cover" && !n.body.content.some((b) => b.type === "table"));
  const coverNote = templateCover ? richPlainText(templateCover.body, resolve).split("\n").filter(Boolean).join(" · ") : "";
  const company = resolve("empresa") || resolve("razonSocial");
  const workCenter = resolve("centroTrabajo");
  const shortType = doc.templateId ? TYPE_STYLES[doc.templateId].short : null;
  const logo = doc.meta.logoUrl || logoUrl || null;
  // La fecha del documento es la del día en que quedó vigente, es decir, la firma del aprobador.
  const approval = signatures.find((s) => s.role === "aprobado");
  const date = approval ? new Date(approval.signedAt).toLocaleDateString("es-CL") : status === "Vigente" ? "—" : "Pendiente";
  const header: HeaderProps = { logoUrl: logo, company, typeLabel, name, meta: doc.meta, status, date };
  const footerLeft = [company, name].filter(Boolean).join(" · ");

  useEffect(() => {
    const source = sourceRef.current;
    const out = pagesRef.current;
    const chrome = chromeRef.current;
    if (!source || !out || !chrome) return;
    let cancelled = false;
    const owner = out.ownerDocument;
    const [headerTpl, footerTpl] = Array.from(chrome.children);
    const run = async () => {
      await owner.fonts?.ready;
      // Solo las imágenes del documento, y sin esperar indefinidamente a una que no carga.
      const images = [...Array.from(source.querySelectorAll("img")), ...Array.from(chrome.querySelectorAll("img"))];
      const loaded = Promise.all(images.map((img) => img.decode().catch(() => undefined)));
      await Promise.race([loaded, new Promise((resolve) => window.setTimeout(resolve, 4000))]);
      if (cancelled) return;
      out.replaceChildren();
      const sheets: HTMLElement[] = [];
      paginate(source, () => {
        const sheet = owner.createElement("div");
        sheet.setAttribute("data-sheet", "");
        sheet.className = SHEET_CLASSES;
        const top = owner.createElement("div");
        top.className = "absolute inset-x-[16mm] top-[10mm]";
        top.appendChild(headerTpl.cloneNode(true));
        const content = owner.createElement("div");
        content.className = "absolute inset-x-[16mm] top-[37mm] h-[238mm] overflow-hidden [contain:strict]";
        const bottom = owner.createElement("div");
        bottom.className = "absolute inset-x-[16mm] bottom-[9mm]";
        bottom.appendChild(footerTpl.cloneNode(true));
        sheet.append(top, content, bottom);
        out.appendChild(sheet);
        sheets.push(sheet);
        return content;
      });
      // La portada es la página 1.
      const total = sheets.length + 1;
      out.parentElement!.querySelectorAll("[data-sheet] [data-page-number]").forEach((slot, i) => {
        slot.textContent = `Página ${i + 1} de ${total}`;
      });
      const pageOf = new Map<string, number>();
      sheets.forEach((sheet, i) =>
        sheet.querySelectorAll("[data-node-id]").forEach((el) => {
          const id = el.getAttribute("data-node-id")!;
          if (!pageOf.has(id)) pageOf.set(id, i + 2);
        })
      );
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
  }, [doc, name, typeLabel, status, logo, company, date]);

  const renderNode = (node: DocNode): React.ReactNode => {
    if (node.excluded || node === templateCover) return null;
    const label = labels.get(node.id) ?? node.label;
    const heading = [label, node.title].filter(Boolean).join(" ");
    const inline = node.inlineLabel && label;
    return (
      <Fragment key={node.id}>
        <section data-break-before={node.kind === "annex" || node.kind === "record" ? "" : undefined}>
          {node.kind !== "article" && heading && (
            <h2 data-keep-next="" data-node-id={node.id} className={clsx(HEADING_CLASSES[node.kind], DISPLAY_FONT, PRINT_HEADING[node.kind])}>
              {heading}
            </h2>
          )}
          <div className={clsx(inline && "[&_p:first-of-type]:mt-0")}>
            {inline && (
              <span data-keep-next="" className="float-left mr-1.5 text-[13px] font-bold text-secondary-900">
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
      <div className="mx-auto flex w-max flex-col items-center gap-6 px-2 pb-6 print:block print:gap-0 print:p-0">
        <div data-sheet="" data-first="" className={SHEET_CLASSES}>
          <div className="absolute inset-x-[16mm] top-[10mm]">
            <RunningHeader {...header} />
          </div>

          <div className="absolute inset-x-[16mm] top-[37mm] bottom-[22mm] flex flex-col gap-[9mm]">
            <div className="relative flex flex-1 flex-col justify-center overflow-hidden rounded-[5mm] bg-linear-to-br from-secondary-600 via-secondary-700 to-secondary-950 px-[14mm] text-white">
              <span aria-hidden className="absolute -right-[28mm] -top-[34mm] size-[95mm] rounded-full bg-white/10" />
              <span aria-hidden className="absolute -bottom-[30mm] right-[22mm] size-[60mm] rounded-full bg-[#ADF2D3]/15" />
              <span aria-hidden className="absolute -left-[18mm] bottom-[18mm] size-[36mm] rounded-full border-[0.6mm] border-white/15" />
              <p className="relative w-fit rounded-full bg-white/15 px-[3mm] py-[1.2mm] text-[8.5px] font-semibold uppercase tracking-[0.2em] ring-1 ring-white/30">
                {[shortType, typeLabel].filter(Boolean).join(" · ")}
              </p>
              <h1 className={clsx(DISPLAY_FONT, "relative mt-[7mm] text-[30px] font-bold uppercase leading-[1.15] tracking-tight")}>{name}</h1>
              {coverNote && <p className="relative mt-[3mm] text-[11px] uppercase tracking-wide text-white/75">{coverNote}</p>}
              <span aria-hidden className="relative mt-[9mm] block h-[0.8mm] w-[34mm] rounded-full bg-linear-to-r from-[#ADF2D3] to-transparent" />
              {company && <p className={clsx(DISPLAY_FONT, "relative mt-[4mm] text-[14px] font-semibold")}>{company}</p>}
              {workCenter && <p className="relative mt-[1mm] text-[10.5px] text-white/75">{workCenter}</p>}
            </div>
            <SignatureBlock signatures={signatures} />
          </div>

          <div className="absolute inset-x-[16mm] bottom-[9mm]">
            <RunningFooter left={footerLeft} />
          </div>
        </div>

        {paginating && (
          <p role="status" className="py-6 text-sm text-gray-600 print:hidden">
            Preparando las páginas…
          </p>
        )}
        <div ref={pagesRef} className="contents" />
      </div>

      {/* Encabezado y pie que se copian en cada hoja paginada. */}
      <div ref={chromeRef} hidden>
        <RunningHeader {...header} />
        <RunningFooter left={footerLeft} />
      </div>

      {/* Flujo completo sin paginar: es la fuente que se reparte en hojas. */}
      <div ref={sourceRef} hidden>
        {index.length > 0 && (
          <>
            <nav aria-label="Índice">
              <h2
                data-keep-next=""
                className={clsx(DISPLAY_FONT, "mb-3 border-l-[1.2mm] border-secondary-500 pl-[2.5mm] text-base font-bold uppercase tracking-wide text-secondary-900")}
              >
                Índice
              </h2>
              <ul className="text-[12px]">
                {index.map((entry) => (
                  <li
                    key={entry.id}
                    data-toc={entry.id}
                    className={clsx("flex gap-3 border-b border-dotted border-gray-200 py-[1.2mm]", entry.level === 1 ? "font-semibold" : "pl-4 text-gray-700")}
                  >
                    <span className="min-w-0 flex-1">{entry.text}</span>
                    <span data-toc-page="" className="w-8 shrink-0 text-right tabular-nums text-secondary-800" />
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
