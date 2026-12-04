import clsx from "clsx";
import { Fragment } from "react";
import { computeLabels } from "@/lib/technicalDocs/numbering";
import { buildIndex } from "@/lib/technicalDocs/toc";
import { variableResolver } from "@/lib/technicalDocs/variables";
import type { DocNode, StructuredDocumentV2 } from "@/types/technicalDocs";
import { HEADING_CLASSES } from "./NodeBlock";
import RichView from "./RichView";

interface PrintableDocumentProps {
  doc: StructuredDocumentV2;
  name: string;
  typeLabel: string;
}

/** Mismo render para la vista previa y para el PDF: sin marcas de campo, notas ni nodos excluidos. */
export default function PrintableDocument({ doc, name, typeLabel }: PrintableDocumentProps) {
  const labels = computeLabels(doc);
  const resolve = variableResolver(doc);
  const index = buildIndex(doc);
  const hasCover = doc.front.some((n) => !n.excluded);

  const renderNode = (node: DocNode): React.ReactNode => {
    if (node.excluded) return null;
    const label = labels.get(node.id) ?? node.label;
    const heading = [label, node.title].filter(Boolean).join(" ");
    const inline = node.inlineLabel && label;
    return (
      <Fragment key={node.id}>
        <section className={clsx(node.kind === "annex" && "break-before-page", node.kind === "record" && "break-before-page")}>
          {node.kind !== "article" && heading && (
            <h2 className={clsx(HEADING_CLASSES[node.kind], "break-after-avoid")}>{heading}</h2>
          )}
          <div className={clsx(inline && "[&_p:first-of-type]:mt-0")}>
            {inline && <span className="float-left mr-1.5 text-[13px] font-bold">{label}</span>}
            <RichView doc={node.body} resolve={resolve} mode="print" />
          </div>
        </section>
        {node.children.map(renderNode)}
      </Fragment>
    );
  };

  return (
    <div className="print-doc mx-auto w-full max-w-[794px] bg-white px-6 py-8 text-gray-900 print:max-w-none print:p-0">
      <header className="mb-6 border-b border-gray-300 pb-3">
        <p className="text-[11px] uppercase tracking-wider text-gray-500">{typeLabel}</p>
        <h1 className="text-xl font-bold">{name}</h1>
        <p className="mt-1 text-[11px] text-gray-600">
          {[doc.meta.code && `Código: ${doc.meta.code}`, doc.meta.version && `Versión: ${doc.meta.version}`, doc.meta.date && `Fecha: ${doc.meta.date}`]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </header>

      {hasCover && <div className={clsx("mb-6", index.length > 0 && "break-after-page")}>{doc.front.map(renderNode)}</div>}

      {index.length > 0 && (
        <nav aria-label="Índice" className="mb-8 break-after-page">
          <h2 className="mb-3 text-base font-bold uppercase tracking-wide">Índice</h2>
          <ul className="space-y-0.5 text-[12px]">
            {index.map((entry) => (
              <li key={entry.id} style={{ paddingLeft: (entry.level - 1) * 16 }} className={entry.level === 1 ? "font-semibold" : ""}>
                {entry.text}
              </li>
            ))}
          </ul>
        </nav>
      )}

      {doc.body.map(renderNode)}
      {doc.back.map(renderNode)}
    </div>
  );
}
