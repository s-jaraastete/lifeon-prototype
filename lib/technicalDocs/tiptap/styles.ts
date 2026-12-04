import type { FieldKind } from "@/types/technicalDocs";

/** Aspecto de los campos dentro del texto. Lo comparten el editor y el render estático. */
export const FIELD_CLASSES: Record<FieldKind | "variable" | "resolved", string> = {
  required: "rounded-sm bg-yellow-100 px-0.5 text-gray-900 cursor-pointer",
  choice: "rounded-sm bg-yellow-100 px-0.5 text-gray-900 cursor-pointer",
  review: "rounded-sm bg-amber-50 px-0.5 text-gray-900 underline decoration-amber-500 decoration-wavy underline-offset-2 cursor-pointer",
  example: "italic text-gray-500 cursor-pointer",
  variable: "rounded-sm bg-emerald-50 px-0.5 text-emerald-800 cursor-pointer",
  resolved: "text-inherit cursor-pointer",
};

/** Tipografía y tablas del cuerpo de un documento (hoja A4). */
export const DOC_PROSE_CLASSES = [
  "text-[13px] leading-6 text-gray-900",
  "[&_p]:my-1.5 [&_p:empty]:min-h-4",
  "[&_ul]:my-1.5 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-0.5 [&_li>p]:my-0",
  "[&_table]:my-2 [&_table]:w-full [&_table]:border-collapse [&_table]:table-fixed",
  "[&_td]:border [&_td]:border-gray-400 [&_td]:px-2 [&_td]:py-1 [&_td]:align-top [&_td]:break-words",
  "[&_th]:border [&_th]:border-gray-400 [&_th]:bg-gray-100 [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_th]:font-semibold [&_th]:align-top [&_th]:break-words",
  "[&_td_p]:my-0.5 [&_th_p]:my-0.5",
  "[&_img]:my-2 [&_img]:max-w-full",
  "[&_[data-box]]:my-2 [&_[data-box]]:rounded-sm [&_[data-box]]:border [&_[data-box]]:border-gray-400 [&_[data-box]]:px-3 [&_[data-box]]:py-1",
  "[&_[data-page-break]]:my-3 [&_[data-page-break]]:border-t [&_[data-page-break]]:border-dashed [&_[data-page-break]]:border-gray-400 [&_[data-page-break]]:pt-0.5 [&_[data-page-break]]:text-center [&_[data-page-break]]:text-[10px] [&_[data-page-break]]:uppercase [&_[data-page-break]]:tracking-wider [&_[data-page-break]]:text-gray-400",
].join(" ");

/** Estilo de una celda con fondo: si el fondo es oscuro el texto pasa a blanco para que se lea. */
export function cellShadeStyle(background: string): { backgroundColor: string; color?: string } {
  const m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(background);
  if (!m) return { backgroundColor: background };
  const [r, g, b] = [m[1], m[2], m[3]].map((h) => parseInt(h, 16));
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance < 0.5 ? { backgroundColor: background, color: "#ffffff" } : { backgroundColor: background };
}
