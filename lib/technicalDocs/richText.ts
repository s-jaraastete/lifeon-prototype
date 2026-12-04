import type { RichDoc, RichMark, RichNode, TemplateBlockV2, TemplateRun } from "@/types/technicalDocs";
import { variableKeyFor } from "./variableDefs.ts";

export function emptyRich(): RichDoc {
  return { type: "doc", content: [{ type: "paragraph" }] };
}

export function richFromParagraphs(paragraphs: string[]): RichDoc {
  const content = paragraphs
    .filter((text) => text.trim().length > 0)
    .map((text): RichNode => ({ type: "paragraph", content: inlineFromText(text) }));
  return content.length ? { type: "doc", content } : emptyRich();
}

function inlineFromText(text: string, marks?: RichMark[]): RichNode[] {
  const nodes: RichNode[] = [];
  text.split("\n").forEach((line, index) => {
    if (index > 0) nodes.push({ type: "hardBreak" });
    if (line) nodes.push({ type: "text", text: line, ...(marks?.length ? { marks } : {}) });
  });
  return nodes;
}

function marksOf(run: TemplateRun): RichMark[] {
  const marks: RichMark[] = [];
  if (run.bold) marks.push({ type: "bold" });
  if (run.italic) marks.push({ type: "italic" });
  if (run.underline) marks.push({ type: "underline" });
  return marks;
}

function inlineFromRuns(runs: TemplateRun[]): RichNode[] {
  const out: RichNode[] = [];
  for (const run of runs) {
    const marks = marksOf(run);
    if (!run.field) {
      out.push(...inlineFromText(run.text, marks));
      continue;
    }
    const key = variableKeyFor(run.field);
    const node: RichNode = key
      ? { type: "variable", attrs: { key, fallback: run.text, kind: run.field.kind } }
      : {
          type: "field",
          attrs: {
            kind: run.field.kind,
            hint: run.field.hint,
            text: run.text,
            ...(run.field.options ? { options: run.field.options } : {}),
          },
        };
    if (marks.length) node.marks = marks;
    // "(" quedó en el run anterior: se pasa al campo para que al elegir un valor no queden paréntesis sueltos.
    const prev = out[out.length - 1];
    if (run.field.kind === "choice" && !run.text.startsWith("(") && prev?.type === "text" && prev.text?.endsWith("(")) {
      prev.text = prev.text.slice(0, -1);
      if (!prev.text) out.pop();
      if (node.attrs) {
        node.attrs.fallback = `(${run.text}`;
        node.attrs.text = `(${run.text}`;
      }
    }
    out.push(node);
  }
  return out;
}

function withAlign(node: RichNode, value?: string): RichNode {
  if (value) node.attrs = { ...node.attrs, textAlign: value };
  return node;
}

/** Los colores del .docx vienen como `1F3864`; CSS necesita `#1F3864`. */
export function normalizeShade(shade: string): string {
  return /^[0-9a-f]{6}$/i.test(shade) ? `#${shade}` : shade;
}

function blockToRich(block: TemplateBlockV2): RichNode {
  switch (block.type) {
    case "paragraph": {
      const content = inlineFromRuns(block.runs);
      return withAlign({ type: "paragraph", ...(content.length ? { content } : {}) }, block.align);
    }
    case "list":
      return {
        type: block.ordered ? "orderedList" : "bulletList",
        ...(block.ordered && block.start && block.start > 1 ? { attrs: { start: block.start } } : {}),
        content: block.items.map(
          (item): RichNode => ({
            type: "listItem",
            content: [
              { type: "paragraph", ...(item.runs.length ? { content: inlineFromRuns(item.runs) } : {}) },
              ...(item.children ?? []).map(blockToRich),
            ],
          })
        ),
      };
    case "table":
      return {
        type: "table",
        attrs: {
          ...(block.role ? { role: block.role } : {}),
          ...(block.colWidths ? { colWidths: block.colWidths } : {}),
        },
        content: block.rows.map(
          (row, rowIndex): RichNode => ({
            type: "tableRow",
            ...(row.minHeight ? { attrs: { minHeight: row.minHeight } } : {}),
            content: row.cells.map(
              (cell): RichNode => ({
                type: rowIndex < block.headerRows ? "tableHeader" : "tableCell",
                attrs: {
                  ...(cell.colSpan ? { colspan: cell.colSpan } : {}),
                  ...(cell.shade ? { background: normalizeShade(cell.shade) } : {}),
                },
                content: cell.blocks.length ? cell.blocks.map(blockToRich) : [{ type: "paragraph" }],
              })
            ),
          })
        ),
      };
    case "image":
      return { type: "image", attrs: { src: block.src } };
    case "box":
      return { type: "box", content: block.blocks.length ? block.blocks.map(blockToRich) : [{ type: "paragraph" }] };
    case "pageBreak":
      return { type: "pageBreak" };
  }
}

export function blocksToRich(blocks: TemplateBlockV2[]): RichDoc {
  return blocks.length ? { type: "doc", content: blocks.map(blockToRich) } : emptyRich();
}

// ---- lectura

export function walkRich(node: RichNode, visit: (node: RichNode) => void): void {
  visit(node);
  node.content?.forEach((child) => walkRich(child, visit));
}

/** Texto de un nodo en línea tal como se ve hoy: campos con su texto de plantilla. */
export function inlineText(node: RichNode, resolve?: (key: string) => string): string {
  if (node.type === "text") return node.text ?? "";
  if (node.type === "hardBreak") return "\n";
  if (node.type === "field") return String(node.attrs?.text ?? "");
  if (node.type === "variable") {
    const key = String(node.attrs?.key ?? "");
    return resolve?.(key) || String(node.attrs?.fallback ?? "");
  }
  return (node.content ?? []).map((child) => inlineText(child, resolve)).join("");
}

/** Un texto por párrafo (incluye listas, celdas de tablas y cajas), en orden de documento. */
export function paragraphTexts(doc: RichDoc, resolve?: (key: string) => string): string[] {
  const out: string[] = [];
  const visit = (node: RichNode) => {
    if (node.type === "paragraph") {
      out.push(inlineText(node, resolve));
      return;
    }
    node.content?.forEach(visit);
  };
  doc.content.forEach(visit);
  return out;
}

export function richPlainText(doc: RichDoc, resolve?: (key: string) => string): string {
  return paragraphTexts(doc, resolve).join("\n");
}

export function isRichEmpty(doc: RichDoc): boolean {
  let empty = true;
  doc.content.forEach((node) =>
    walkRich(node, (n) => {
      if (n.type === "image" || n.type === "table" || n.type === "pageBreak") empty = false;
      if ((n.type === "text" || n.type === "field" || n.type === "variable") && inlineText(n).trim()) empty = false;
    })
  );
  return empty;
}

// ---- transformación inmutable

/** Reemplaza nodos en línea. `fn` devuelve null para dejar el nodo como está y seguir con sus hijos. */
export function mapRichInline(doc: RichDoc, fn: (node: RichNode) => RichNode | RichNode[] | null): RichDoc {
  const visit = (node: RichNode): RichNode[] => {
    const replaced = fn(node);
    if (replaced === null) {
      return node.content ? [{ ...node, content: node.content.flatMap(visit) }] : [node];
    }
    return Array.isArray(replaced) ? replaced : [replaced];
  };
  return { type: "doc", content: doc.content.flatMap(visit) };
}

/** Reemplaza el nodo en `path` (índices de hijos desde la raíz del documento) por texto. */
export function replaceNodeWithText(doc: RichDoc, path: number[], text: string): RichDoc {
  const replace = (nodes: RichNode[], depth: number): RichNode[] =>
    nodes.flatMap((node, index) => {
      if (index !== path[depth]) return [node];
      if (depth === path.length - 1) {
        if (!text) return [];
        return [{ type: "text", text, ...(node.marks?.length ? { marks: node.marks } : {}) }];
      }
      return [{ ...node, content: replace(node.content ?? [], depth + 1) }];
    });
  return { type: "doc", content: replace(doc.content, 0) };
}
