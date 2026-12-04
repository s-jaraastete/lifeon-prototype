import type {
  DocBlock,
  DocNode,
  DocNodeKind,
  DocSectionNode,
  DocumentSection,
  DocumentType,
  RichNode,
  StructuredDocument,
  StructuredDocumentV2,
  TechnicalDocumentContent,
} from "@/types/technicalDocs";
import { isStructuredDocument, isStructuredV2Content } from "./documentModel.ts";
import { listPending } from "./progress.ts";
import { dropCoverApproval } from "./schema.ts";
import { emptyRich } from "./richText.ts";
import { variableKeyFor } from "./variableDefs.ts";
import { ensureVariables } from "./variables.ts";

const PLACEHOLDER = /\[[^\[\]\n]{2,180}\]|X{5,}|_{3,}/g;
const ARTICLE_START = /^\s*art[íi]culo\s+(?:n[º°o]\s*)?(\d+)\s*(bis|ter|quáter|quinquies)?\s*:/i;
const NUMBER_PREFIX = /^\s*\d+(?:\.\d+)*\.?\s+/;

/** Texto con marcadores `[...]` → nodos en línea con campos. */
export function inlineWithFields(text: string): RichNode[] {
  const out: RichNode[] = [];
  let last = 0;
  for (const match of text.matchAll(PLACEHOLDER)) {
    const at = match.index ?? 0;
    if (at > last) out.push({ type: "text", text: text.slice(last, at) });
    const raw = match[0];
    const hint = raw.startsWith("[") ? raw.slice(1, -1) : "DATO";
    const kind = /^\[\s*ej\./i.test(raw) ? "example" : "required";
    const key = variableKeyFor({ kind, hint });
    out.push(
      key
        ? { type: "variable", attrs: { key, fallback: raw, kind } }
        : { type: "field", attrs: { kind, hint, text: raw } }
    );
    last = at + raw.length;
  }
  if (last < text.length) out.push({ type: "text", text: text.slice(last) });
  return out;
}

function paragraph(text: string): RichNode {
  const content = inlineWithFields(text);
  return content.length ? { type: "paragraph", content } : { type: "paragraph" };
}

function blockToRich(block: DocBlock): RichNode | null {
  if (block.type === "instruction") return null;
  if (block.type === "p") return paragraph(block.text ?? "");
  if (block.type === "list") {
    return {
      type: "bulletList",
      content: (block.items ?? []).map((item) => ({ type: "listItem", content: [paragraph(item)] })),
    };
  }
  return {
    type: "table",
    content: (block.rows ?? []).map((row, index) => ({
      type: "tableRow",
      content: row.map((cell) => ({
        type: block.header && index === 0 ? "tableHeader" : "tableCell",
        content: [paragraph(cell)],
      })),
    })),
  };
}

function richOf(nodes: RichNode[]) {
  return nodes.length ? { type: "doc" as const, content: nodes } : emptyRich();
}

let seq = 0;
function id(prefix: string): string {
  seq += 1;
  return `${prefix}-m${seq.toString(36)}`;
}

function makeNode(partial: Partial<DocNode> & { kind: DocNodeKind; title: string }): DocNode {
  return { id: id(partial.kind), label: "", numbering: "fixed", body: emptyRich(), children: [], ...partial };
}

function guidanceOf(section: DocSectionNode): string[] | undefined {
  const notes = section.blocks
    .filter((b) => b.type === "instruction")
    .map((b) => (b.text ?? "").trim())
    .filter(Boolean);
  return notes.length ? notes : undefined;
}

function sectionBody(section: DocSectionNode): RichNode[] {
  return section.blocks.map(blockToRich).filter((n): n is RichNode => n !== null);
}

function finish(draft: StructuredDocumentV2): StructuredDocumentV2 {
  const withVars = ensureVariables(draft);
  return { ...withVars, initialFieldCount: listPending(withVars).length };
}

function emptyDoc(templateId: DocumentType | null, version: number | null): StructuredDocumentV2 {
  return {
    format: "structured-v2",
    templateId,
    templateVersion: version,
    initialFieldCount: 0,
    meta: {},
    variables: {},
    front: [],
    body: [],
    back: [],
  };
}

// ---------------------------------------------------------------------------
// structured-v1 → v2
// ---------------------------------------------------------------------------

function genericFromV1(v1: StructuredDocument): StructuredDocumentV2 {
  const doc = emptyDoc(v1.templateId, v1.templateVersion);
  let lastSection: DocNode | null = null;
  for (const section of v1.sections) {
    const title = section.title.replace(NUMBER_PREFIX, "").trim();
    const guidance = guidanceOf(section);
    const common = { title, body: richOf(sectionBody(section)), ...(guidance ? { guidance } : {}) };
    if (section.level === 2 && lastSection) {
      lastSection.children.push(makeNode({ kind: "subsection", numbering: "auto", ...common }));
      continue;
    }
    if (/^identificaci[oó]n/i.test(title) && !NUMBER_PREFIX.test(section.title)) {
      doc.front.push(makeNode({ kind: "cover", ...common }));
      lastSection = null;
      continue;
    }
    const annex = /^anexo\s*\d*[.:]?\s*/i.exec(title);
    let node: DocNode;
    if (/^control de cambios/i.test(title)) node = makeNode({ kind: "changelog", numbering: "auto", ...common });
    else if (/^aprobaci[oó]n/i.test(title)) node = makeNode({ kind: "approval", numbering: "auto", ...common });
    else if (annex) node = makeNode({ kind: "annex", numbering: "auto", ...common, title: title.slice(annex[0].length) });
    else node = makeNode({ kind: "section", numbering: "auto", ...common });
    (node.kind === "section" ? doc.body : doc.back).push(node);
    lastSection = node;
  }
  return doc;
}

function labelAndTitle(text: string): { label: string; title: string } {
  const cut = text.indexOf(":");
  if (cut < 0) return { label: "", title: text.trim() };
  return { label: text.slice(0, cut + 1).trim(), title: text.slice(cut + 1).trim() };
}

function articleNode(label: string, number: number, bis: boolean, firstText: string): DocNode {
  return makeNode({
    kind: "article",
    title: "",
    label,
    inlineLabel: true,
    body: richOf(firstText ? [paragraph(firstText)] : []),
    meta: { number, bis },
  });
}

function notEmptyParagraph(n: RichNode): boolean {
  return !(n.type === "paragraph" && !n.content?.length);
}

/** Parte los párrafos de un título en artículos. Lo anterior al primer artículo queda en el título. */
function fillWithArticles(host: DocNode, blocks: DocBlock[]): void {
  let current: DocNode | null = null;
  const lead: RichNode[] = [];
  for (const block of blocks) {
    const text = block.type === "p" ? block.text ?? "" : "";
    const match = block.type === "p" ? ARTICLE_START.exec(text) : null;
    if (match) {
      current = articleNode(match[0].trim(), Number(match[1]), Boolean(match[2]), text.slice(match[0].length).trim());
      host.children.push(current);
      continue;
    }
    const rich = blockToRich(block);
    if (!rich) continue;
    if (current) current.body = { type: "doc", content: [...current.body.content.filter(notEmptyParagraph), rich] };
    else lead.push(rich);
  }
  host.body = richOf(lead);
}

function riohsFromV1(v1: StructuredDocument): StructuredDocumentV2 {
  const doc = emptyDoc("RIOHS", v1.templateVersion);
  let chapter: DocNode | null = null;
  let title: DocNode | null = null;
  for (const section of v1.sections) {
    const text = section.title.trim();
    if (/comprobante|control de entrega/i.test(text)) {
      doc.back.push(makeNode({ kind: "record", title: text, body: richOf(sectionBody(section)) }));
      continue;
    }
    if (/^pre[aá]mbulo/i.test(text)) {
      doc.body.push(makeNode({ kind: "preamble", title: text, body: richOf(sectionBody(section)) }));
      continue;
    }
    if (/^cap[ií]tulo/i.test(text)) {
      const { label, title: rest } = labelAndTitle(text);
      chapter = makeNode({ kind: "chapter", label, title: rest, body: richOf(sectionBody(section)) });
      title = null;
      doc.body.push(chapter);
      continue;
    }
    const head = ARTICLE_START.exec(text);
    if (head && chapter) {
      const art = articleNode(head[0].trim(), Number(head[1]), Boolean(head[2]), text.slice(head[0].length).trim());
      art.body = richOf([...art.body.content.filter(notEmptyParagraph), ...sectionBody(section)]);
      (title ?? chapter).children.push(art);
      continue;
    }
    if (!chapter) {
      doc.body.push(makeNode({ kind: "section", title: text, body: richOf(sectionBody(section)) }));
      continue;
    }
    const { label, title: rest } = labelAndTitle(text);
    title = makeNode({ kind: "title", label, title: rest });
    chapter.children.push(title);
    fillWithArticles(title, section.blocks);
  }
  return doc;
}

export function fromStructuredV1(v1: StructuredDocument): StructuredDocumentV2 {
  return finish(v1.templateId === "RIOHS" ? riohsFromV1(v1) : genericFromV1(v1));
}

// ---------------------------------------------------------------------------
// formato plano (Record<clave, texto>) → v2
// ---------------------------------------------------------------------------

export function fromFlat(
  content: Record<string, string>,
  templateId: DocumentType,
  sections: DocumentSection[]
): StructuredDocumentV2 {
  const doc = emptyDoc(templateId, null);
  const known = new Set(sections.map((s) => s.key));
  const extra = Object.keys(content).filter((key) => !known.has(key) && content[key]?.trim());
  const entries = [...sections.map((s) => ({ key: s.key, label: s.label })), ...extra.map((key) => ({ key, label: key }))];
  for (const entry of entries) {
    const lines = (content[entry.key] ?? "").split(/\n+/).filter((line) => line.trim());
    doc.body.push(
      makeNode({ kind: "section", numbering: "auto", title: entry.label, body: richOf(lines.map(paragraph)) })
    );
  }
  return finish(doc);
}

/** Lee cualquier formato guardado y lo entrega como v2. La conversión es perezosa: solo se guarda al editar. */
export function toV2(
  content: TechnicalDocumentContent | undefined,
  templateId: DocumentType,
  sections: DocumentSection[]
): StructuredDocumentV2 {
  if (content && isStructuredV2Content(content)) return dropCoverApproval(content);
  if (isStructuredDocument(content)) return fromStructuredV1(content);
  return fromFlat((content ?? {}) as Record<string, string>, templateId, sections);
}
