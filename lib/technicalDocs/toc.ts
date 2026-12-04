import type { DocNode, DocNodeKind, StructuredDocumentV2 } from "@/types/technicalDocs";
import { computeLabels, headingText } from "./numbering.ts";
import { richPlainText } from "./richText.ts";
import { allNodes, walkNodes } from "./tree.ts";

export interface IndexEntry {
  id: string;
  kind: DocNodeKind;
  level: number;
  text: string;
}

const INDEX_LEVEL: Partial<Record<DocNodeKind, number>> = {
  preamble: 1,
  chapter: 1,
  title: 2,
  section: 1,
  subsection: 2,
  changelog: 1,
  approval: 1,
  annex: 1,
  record: 1,
};

/** Índice generado desde el árbol: no se guarda, así nunca queda desactualizado. */
export function buildIndex(doc: StructuredDocumentV2): IndexEntry[] {
  const labels = computeLabels(doc);
  const entries: IndexEntry[] = [];
  for (const { node } of walkNodes(doc)) {
    const level = INDEX_LEVEL[node.kind];
    if (!level || node.excluded || labels.get(node.id) === "" ) continue;
    const text = headingText(node, labels);
    if (text) entries.push({ id: node.id, kind: node.kind, level, text });
  }
  return entries;
}

function fold(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Busca en rótulos, títulos y texto. Devuelve los ids en orden de documento. */
export function searchNodes(doc: StructuredDocumentV2, query: string): string[] {
  const q = fold(query.trim());
  if (!q) return [];
  const resolve = (key: string) => doc.variables[key]?.value ?? "";
  return allNodes(doc)
    .filter((node: DocNode) => fold(`${node.label} ${node.title} ${richPlainText(node.body, resolve)}`).includes(q))
    .map((node) => node.id);
}
