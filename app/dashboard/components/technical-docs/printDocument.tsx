import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import type { StructuredDocumentV2 } from "@/types/technicalDocs";
import PrintableDocument from "./PrintableDocument";

const escapeCss = (value: string) => value.replace(/[\\"]/g, "\$&").replace(/\s+/g, " ");

function pageCss(name: string, meta: StructuredDocumentV2["meta"]): string {
  const right = [meta.code, meta.version && `V${meta.version}`].filter(Boolean).join(" · ");
  return `
    @page {
      size: A4;
      margin: 22mm 16mm 20mm 16mm;
      @top-left { content: "${escapeCss(name)}"; font: 9px sans-serif; color: #555; }
      @top-right { content: "${escapeCss(right)}"; font: 9px sans-serif; color: #555; }
      @bottom-right { content: "Página " counter(page) " de " counter(pages); font: 9px sans-serif; color: #555; }
    }
    html, body { background: #fff; margin: 0; }
    * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .print-doc { font-family: Poppins, Arial, sans-serif; }
    table, tr, img { break-inside: avoid; }
  `;
}

/**
 * Abre el diálogo de impresión con el documento terminado. Usa un iframe oculto (no un popup)
 * para que no lo bloquee el navegador, y copia los estilos de la página para conservar el aspecto.
 */
export function printTechnicalDocument(doc: StructuredDocumentV2, name: string, typeLabel: string): void {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;";
  document.body.appendChild(frame);
  const target = frame.contentWindow?.document;
  if (!target || !frame.contentWindow) {
    frame.remove();
    throw new Error("No se pudo preparar la impresión.");
  }
  const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style')).map((el) => el.outerHTML).join(" ");
  target.open();
  target.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>${name.replace(/</g, "&lt;")}</title>${styles}<style>${pageCss(name, doc.meta)}</style></head><body><div id="root"></div></body></html>`);
  target.close();
  const root = createRoot(target.getElementById("root")!);
  flushSync(() => root.render(<PrintableDocument doc={doc} name={name} typeLabel={typeLabel} />));
  const win = frame.contentWindow;
  const finish = () =>
    window.setTimeout(() => {
      root.unmount();
      frame.remove();
    }, 1000);
  win.addEventListener("afterprint", finish);
  // Da tiempo a que carguen estilos e imágenes antes de abrir el diálogo.
  window.setTimeout(() => {
    win.focus();
    win.print();
  }, 500);
}
