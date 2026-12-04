import { createRoot } from "react-dom/client";
import type { StructuredDocumentV2 } from "@/types/technicalDocs";
import PrintableDocument, { type PrintExtras } from "./PrintableDocument";

/** Las hojas ya traen su tamaño, márgenes, encabezado y pie: la impresora solo las pone una por página. */
const PRINT_CSS = `
  @page { size: A4; margin: 0; }
  html, body { background: #fff; margin: 0; }
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  [data-sheet]:not([data-first]) { break-before: page; }
`;

/**
 * Abre el diálogo de impresión con las mismas hojas A4 de la vista previa. Usa un iframe fuera de
 * pantalla (no un popup) para que no lo bloquee el navegador, y copia los estilos de la página.
 */
export function printTechnicalDocument(doc: StructuredDocumentV2, name: string, typeLabel: string, extras: PrintExtras = {}): void {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.tabIndex = -1;
  // Con tamaño real para que las hojas se midan igual que en pantalla.
  frame.style.cssText = "position:fixed;left:-10000px;top:0;width:1000px;height:1200px;border:0;";
  document.body.appendChild(frame);
  const win = frame.contentWindow;
  const target = win?.document;
  if (!target || !win) {
    frame.remove();
    throw new Error("No se pudo preparar la impresión.");
  }
  const styles = Array.from(document.querySelectorAll('link[rel="stylesheet"], style')).map((el) => el.outerHTML).join(" ");
  target.open();
  target.write(
    `<!doctype html><html lang="es" class="${document.documentElement.className}"><head><meta charset="utf-8"><title>${name.replace(/</g, "&lt;")}</title>${styles}<style>${PRINT_CSS}</style></head><body class="${document.body.className}"><div id="root"></div></body></html>`
  );
  target.close();
  const root = createRoot(target.getElementById("root")!);
  const cleanup = () =>
    window.setTimeout(() => {
      root.unmount();
      frame.remove();
    }, 1000);
  win.addEventListener("afterprint", cleanup);
  const print = () => {
    win.focus();
    win.print();
  };
  // Las hojas se arman después de cargar estilos, fuentes e imágenes; se imprime cuando avisan que están listas.
  const start = () => root.render(<PrintableDocument doc={doc} name={name} typeLabel={typeLabel} {...extras} onReady={print} />);
  if (target.readyState === "complete") start();
  else win.addEventListener("load", start, { once: true });
}
