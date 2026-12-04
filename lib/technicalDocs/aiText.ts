import type { RichDoc, RichNode } from "@/types/technicalDocs";
import { inlineWithFields } from "./legacy.ts";
import { emptyRich } from "./richText.ts";

const ORDERED = /^\s*\d+[.)]\s+(.*)$/;
const BULLET = /^\s*[-•*]\s+(.*)$/;

function paragraph(text: string): RichNode {
  const content = inlineWithFields(text.trim());
  return content.length ? { type: "paragraph", content } : { type: "paragraph" };
}

/**
 * Texto plano generado por la IA → cuerpo enriquecido. Detecta listas numeradas y con viñetas,
 * separa párrafos por línea en blanco y convierte los marcadores `[COMPLETAR]` en campos por llenar.
 */
export function richFromAiText(text: string): RichDoc {
  const nodes: RichNode[] = [];
  let list: { ordered: boolean; items: RichNode[] } | null = null;
  const flush = () => {
    if (!list) return;
    nodes.push({ type: list.ordered ? "orderedList" : "bulletList", content: list.items });
    list = null;
  };
  for (const line of text.replace(/\r/g, "").split("\n")) {
    if (!line.trim()) {
      flush();
      continue;
    }
    const ordered = ORDERED.exec(line);
    const bullet = ordered ? null : BULLET.exec(line);
    const match = ordered ?? bullet;
    if (match) {
      const isOrdered = Boolean(ordered);
      if (list && list.ordered !== isOrdered) flush();
      list ??= { ordered: isOrdered, items: [] };
      list.items.push({ type: "listItem", content: [paragraph(match[1])] });
      continue;
    }
    flush();
    nodes.push(paragraph(line));
  }
  flush();
  return nodes.length ? { type: "doc", content: nodes } : emptyRich();
}

/** Agrega el contenido nuevo después del texto existente, sin dejar un párrafo vacío en medio. */
export function appendRich(current: RichDoc, extra: RichDoc): RichDoc {
  const keep = current.content.filter((n) => !(n.type === "paragraph" && !n.content?.length));
  return { type: "doc", content: [...keep, ...extra.content] };
}
