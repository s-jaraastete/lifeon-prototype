import type {
  DocBlock,
  DocSectionNode,
  DocumentSection,
  StructuredDocument,
  StructuredDocumentV2,
  TechnicalDocumentContent,
  TechnicalTemplateFile,
  TemplateBlock,
  TemplateSection,
} from "@/types/technicalDocs";

export interface WorkCenterHint {
  name: string;
  address?: string;
}

export interface AutofillContext {
  organizationName?: string;
  workCenters: WorkCenterHint[];
  areas: string[];
  processes: string[];
  positions: string[];
  people: string[];
}

export interface PendingField {
  sectionId: string;
  sectionTitle: string;
  label: string;
}

export interface SuggestionOption {
  group: string;
  value: string;
}

export interface PersonalizationStats {
  pending: number;
  initial: number;
  percent: number;
  sectionsPending: number;
  instructionNotes: number;
}

const PLACEHOLDER_RE = /\[[^\[\]\n]{2,180}\]|X{5,}|_{3,}/g;

const COMPANY_TOKENS = new Set(["NOMBRE DE LA EMPRESA"]);

const SITE_TOKENS = new Set([
  "NOMBRE DEL CENTRO DE TRABAJO",
  "ÁREA, INSTALACIÓN O FAENA",
  "AREA, INSTALACION O FAENA",
  "INSTALACIÓN, FAENA O SUCURSAL",
  "LUGAR / ÁREA / FAENA",
  "LUGAR / AREA / FAENA",
]);

const ADDRESS_TOKENS = new Set(["DIRECCIÓN", "DIRECCION"]);

export function isStructuredDocument(content: unknown): content is StructuredDocument {
  if (!content || typeof content !== "object" || Array.isArray(content)) return false;
  return (content as StructuredDocument).format === "structured-v1" && Array.isArray((content as StructuredDocument).sections);
}

export function isStructuredV2Content(content: unknown): content is StructuredDocumentV2 {
  return (
    !!content &&
    typeof content === "object" &&
    !Array.isArray(content) &&
    (content as StructuredDocumentV2).format === "structured-v2"
  );
}

export function readTechnicalContent(raw: unknown): TechnicalDocumentContent {
  if (isStructuredDocument(raw) || isStructuredV2Content(raw)) return raw;
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const record: Record<string, string> = {};
    for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof value === "string") record[key] = value;
    }
    return record;
  }
  return {};
}

export function asLegacyContent(content: TechnicalDocumentContent | undefined): Record<string, string> {
  if (!content || isStructuredDocument(content) || isStructuredV2Content(content)) return {};
  return content;
}

export function parseTemplateFile(raw: unknown): TechnicalTemplateFile {
  if (!raw || typeof raw !== "object") {
    throw new Error("La plantilla no tiene un formato reconocible.");
  }
  const file = raw as TechnicalTemplateFile;
  if (!file.documentType || typeof file.version !== "number" || !Array.isArray(file.sections)) {
    throw new Error("La plantilla no tiene un formato reconocible.");
  }
  return file;
}

export function findPlaceholders(text: string): string[] {
  return text.match(PLACEHOLDER_RE) ?? [];
}

function uid(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}${Date.now().toString(36).slice(-3)}`;
}

function copyBlock(block: TemplateBlock | DocBlock): DocBlock {
  return {
    id: uid("b"),
    type: block.type,
    text: block.text,
    items: block.items ? [...block.items] : undefined,
    rows: block.rows ? block.rows.map((row) => [...row]) : undefined,
    header: block.header,
  };
}

function sectionToNode(section: TemplateSection): DocSectionNode {
  return {
    id: uid("s"),
    templateSectionId: section.templateSectionId,
    title: section.title,
    level: section.level,
    optional: section.optional,
    normative: section.normative,
    normativeNote: section.normativeNote,
    blocks: section.blocks.map(copyBlock),
  };
}

function blankSection(level: 1 | 2, title: string): DocSectionNode {
  return {
    id: uid("s"),
    title,
    level,
    optional: true,
    normative: false,
    blocks: [{ id: uid("b"), type: "p", text: "" }],
  };
}

export function instantiateTemplate(
  file: TechnicalTemplateFile,
  context: AutofillContext
): StructuredDocument {
  const draft: StructuredDocument = {
    format: "structured-v1",
    origin: "template",
    templateId: file.documentType,
    templateVersion: file.version,
    initialPlaceholderCount: 0,
    sections: file.sections.map(sectionToNode),
  };
  const before = countPlaceholders(draft);
  const filled = applyKnownAutofill(draft, context);
  return { ...filled, initialPlaceholderCount: before };
}

function normalizeToken(raw: string): string {
  const inner = raw.startsWith("[") && raw.endsWith("]") ? raw.slice(1, -1) : raw;
  return inner.normalize("NFC").replace(/\s+/g, " ").toUpperCase().trim();
}

function replaceKnown(text: string, context: AutofillContext): string {
  const organizationName = context.organizationName?.trim();
  const centers = context.workCenters.filter((center) => center.name.trim());
  const onlyCenter = centers.length === 1 ? centers[0] : null;
  return text.replace(PLACEHOLDER_RE, (match) => {
    const token = normalizeToken(match);
    if (organizationName && (COMPANY_TOKENS.has(token) || /^X{5,}$/.test(match))) {
      return organizationName;
    }
    if (onlyCenter && SITE_TOKENS.has(token)) return onlyCenter.name;
    if (onlyCenter?.address?.trim() && ADDRESS_TOKENS.has(token)) return onlyCenter.address.trim();
    return match;
  });
}

function mapBlockText(block: DocBlock, mapText: (text: string) => string): DocBlock {
  if (block.type === "instruction") return block;
  if (block.type === "p") return { ...block, text: mapText(block.text ?? "") };
  if (block.type === "list") return { ...block, items: (block.items ?? []).map(mapText) };
  if (block.type === "table") {
    return { ...block, rows: (block.rows ?? []).map((row) => row.map(mapText)) };
  }
  return block;
}

export function applyKnownAutofill(document: StructuredDocument, context: AutofillContext): StructuredDocument {
  return {
    ...document,
    sections: document.sections.map((section) => ({
      ...section,
      blocks: section.blocks.map((block) => mapBlockText(block, (text) => replaceKnown(text, context))),
    })),
  };
}

function contentStrings(block: DocBlock, includeInstructions = false): string[] {
  if (block.type === "instruction") return includeInstructions ? [block.text ?? ""] : [];
  if (block.type === "p") return [block.text ?? ""];
  if (block.type === "list") return block.items ?? [];
  return (block.rows ?? []).flat();
}

export function countPlaceholders(document: StructuredDocument): number {
  let total = 0;
  for (const section of document.sections) {
    for (const block of section.blocks) {
      for (const text of contentStrings(block)) total += findPlaceholders(text).length;
    }
  }
  return total;
}

export function stripInstructionNotes(document: StructuredDocument): StructuredDocument {
  return {
    ...document,
    sections: document.sections.map((section) => ({
      ...section,
      blocks: section.blocks.filter((block) => block.type !== "instruction"),
    })),
  };
}

export function countInstructionNotes(document: StructuredDocument): number {
  return document.sections.reduce(
    (total, section) => total + section.blocks.filter((block) => block.type === "instruction").length,
    0
  );
}

export function sectionPlaceholderCount(section: DocSectionNode): number {
  return section.blocks.reduce(
    (total, block) => total + contentStrings(block).reduce((sum, text) => sum + findPlaceholders(text).length, 0),
    0
  );
}

export function personalizationStats(document: StructuredDocument): PersonalizationStats {
  const pending = countPlaceholders(document);
  const baseline = Math.max(document.initialPlaceholderCount, pending);
  const percent = baseline === 0 ? 100 : Math.round(((baseline - pending) / baseline) * 100);
  return {
    pending,
    initial: document.initialPlaceholderCount,
    percent: Math.max(0, Math.min(100, percent)),
    sectionsPending: document.sections.filter((section) => sectionPlaceholderCount(section) > 0).length,
    instructionNotes: countInstructionNotes(document),
  };
}

export function listPendingFields(document: StructuredDocument): PendingField[] {
  const pending: PendingField[] = [];
  for (const section of document.sections) {
    for (const block of section.blocks) {
      for (const text of contentStrings(block)) {
        for (const label of findPlaceholders(text)) {
          pending.push({ sectionId: section.id, sectionTitle: section.title, label });
        }
      }
    }
  }
  return pending;
}

export function legacyMissingRequired(
  content: Record<string, string>,
  sections: DocumentSection[]
): DocumentSection[] {
  return sections.filter((section) => section.required && !content[section.key]?.trim());
}

export function suggestionsForPlaceholder(label: string, context: AutofillContext): SuggestionOption[] {
  const token = normalizeToken(label);
  const options: SuggestionOption[] = [];
  const push = (group: string, values: Array<string | undefined>) => {
    const seen = new Set(options.map((option) => option.value));
    for (const value of values) {
      const trimmed = value?.trim();
      if (!trimmed || seen.has(trimmed)) continue;
      seen.add(trimmed);
      options.push({ group, value: trimmed });
    }
  };

  if (/^EJ[\s.:]/.test(token)) return options;
  if (/EMPRESA|RAZ[ÓO]N SOCIAL/.test(token) || /^X{5,}$/.test(label)) {
    push("Empresa", [context.organizationName]);
    return options;
  }
  if (/CENTRO|FAENA|INSTALACI|DIRECCI|LUGAR|SUCURSAL/.test(token)) {
    push("Centros de trabajo", context.workCenters.map((center) => center.name));
    if (/DIRECCI/.test(token)) push("Direcciones", context.workCenters.map((center) => center.address));
    return options;
  }
  if (/[ÁA]REA|PROCESO/.test(token)) {
    push("Áreas", context.areas);
    push("Procesos", context.processes);
    return options;
  }
  const asksForName = /NOMBRE/.test(token) && !/EQUIPO|ACTIVIDAD|TAREA|DOCUMENTO|CURSO|MATRIZ|ARCHIVO/.test(token);
  if (/CARGO|RESPONSABLE|JEFATURA|GERENTE|REPRESENTANTE|SUPERVIS/.test(token) || asksForName) {
    push("Cargos", context.positions);
    push("Personas", context.people);
    return options;
  }
  return options;
}

function replaceFirst(text: string, label: string, value: string): string {
  const index = text.indexOf(label);
  if (index < 0) return text;
  return `${text.slice(0, index)}${value}${text.slice(index + label.length)}`;
}

export function replacePlaceholderInBlock(
  document: StructuredDocument,
  sectionId: string,
  blockId: string,
  label: string,
  value: string,
  target?: { itemIndex?: number; row?: number; column?: number }
): StructuredDocument {
  return mapBlocks(document, sectionId, (block) => {
    if (block.id !== blockId || block.type === "instruction") return block;
    if (block.type === "p") return { ...block, text: replaceFirst(block.text ?? "", label, value) };
    if (block.type === "list") {
      const items = [...(block.items ?? [])];
      const index = target?.itemIndex ?? items.findIndex((item) => item.includes(label));
      if (index >= 0 && items[index] !== undefined) items[index] = replaceFirst(items[index], label, value);
      return { ...block, items };
    }
    const rows = (block.rows ?? []).map((row) => [...row]);
    if (target?.row !== undefined && target.column !== undefined && rows[target.row]?.[target.column] !== undefined) {
      rows[target.row][target.column] = replaceFirst(rows[target.row][target.column], label, value);
      return { ...block, rows };
    }
    for (let row = 0; row < rows.length; row += 1) {
      for (let column = 0; column < rows[row].length; column += 1) {
        if (rows[row][column].includes(label)) {
          rows[row][column] = replaceFirst(rows[row][column], label, value);
          return { ...block, rows };
        }
      }
    }
    return block;
  });
}

function mapSections(
  document: StructuredDocument,
  sectionId: string,
  update: (section: DocSectionNode) => DocSectionNode
): StructuredDocument {
  return {
    ...document,
    sections: document.sections.map((section) => (section.id === sectionId ? update(section) : section)),
  };
}

function mapBlocks(
  document: StructuredDocument,
  sectionId: string,
  update: (block: DocBlock) => DocBlock
): StructuredDocument {
  return mapSections(document, sectionId, (section) => ({
    ...section,
    blocks: section.blocks.map(update),
  }));
}

export function renameSection(document: StructuredDocument, sectionId: string, title: string): StructuredDocument {
  return mapSections(document, sectionId, (section) => ({ ...section, title }));
}

export function setParagraphText(
  document: StructuredDocument,
  sectionId: string,
  blockId: string,
  text: string
): StructuredDocument {
  return mapBlocks(document, sectionId, (block) =>
    block.id === blockId && (block.type === "p" || block.type === "instruction") ? { ...block, text } : block
  );
}

export function setListItem(
  document: StructuredDocument,
  sectionId: string,
  blockId: string,
  itemIndex: number,
  text: string
): StructuredDocument {
  return mapBlocks(document, sectionId, (block) => {
    if (block.id !== blockId || block.type !== "list") return block;
    const items = [...(block.items ?? [])];
    items[itemIndex] = text;
    return { ...block, items };
  });
}

export function addListItem(document: StructuredDocument, sectionId: string, blockId: string): StructuredDocument {
  return mapBlocks(document, sectionId, (block) =>
    block.id === blockId && block.type === "list" ? { ...block, items: [...(block.items ?? []), ""] } : block
  );
}

export function removeListItem(
  document: StructuredDocument,
  sectionId: string,
  blockId: string,
  itemIndex: number
): StructuredDocument {
  return mapBlocks(document, sectionId, (block) => {
    if (block.id !== blockId || block.type !== "list") return block;
    return { ...block, items: (block.items ?? []).filter((_, index) => index !== itemIndex) };
  });
}

export function setTableCell(
  document: StructuredDocument,
  sectionId: string,
  blockId: string,
  rowIndex: number,
  columnIndex: number,
  text: string
): StructuredDocument {
  return mapBlocks(document, sectionId, (block) => {
    if (block.id !== blockId || block.type !== "table") return block;
    const rows = (block.rows ?? []).map((row) => [...row]);
    if (!rows[rowIndex]) return block;
    rows[rowIndex][columnIndex] = text;
    return { ...block, rows };
  });
}

export function addTableRow(document: StructuredDocument, sectionId: string, blockId: string): StructuredDocument {
  return mapBlocks(document, sectionId, (block) => {
    if (block.id !== blockId || block.type !== "table") return block;
    const width = block.rows?.[0]?.length ?? 2;
    return { ...block, rows: [...(block.rows ?? []), Array.from({ length: width }, () => "")] };
  });
}

export function removeTableRow(
  document: StructuredDocument,
  sectionId: string,
  blockId: string,
  rowIndex: number
): StructuredDocument {
  return mapBlocks(document, sectionId, (block) => {
    if (block.id !== blockId || block.type !== "table" || (block.rows ?? []).length <= 1) return block;
    return { ...block, rows: (block.rows ?? []).filter((_, index) => index !== rowIndex) };
  });
}

export function moveBlock(
  document: StructuredDocument,
  sectionId: string,
  blockId: string,
  direction: -1 | 1
): StructuredDocument {
  return mapSections(document, sectionId, (section) => {
    const index = section.blocks.findIndex((block) => block.id === blockId);
    const nextIndex = index + direction;
    if (index < 0 || nextIndex < 0 || nextIndex >= section.blocks.length) return section;
    const blocks = [...section.blocks];
    const [block] = blocks.splice(index, 1);
    blocks.splice(nextIndex, 0, block);
    return { ...section, blocks };
  });
}

export function addBlock(
  document: StructuredDocument,
  sectionId: string,
  type: "p" | "list" | "table"
): StructuredDocument {
  const block: DocBlock =
    type === "list"
      ? { id: uid("b"), type: "list", items: [""] }
      : type === "table"
        ? { id: uid("b"), type: "table", header: true, rows: [["Columna 1", "Columna 2"], ["", ""]] }
        : { id: uid("b"), type: "p", text: "" };
  return mapSections(document, sectionId, (section) => ({ ...section, blocks: [...section.blocks, block] }));
}

export function removeBlock(document: StructuredDocument, sectionId: string, blockId: string): StructuredDocument {
  return mapSections(document, sectionId, (section) => ({
    ...section,
    blocks: section.blocks.filter((block) => block.id !== blockId),
  }));
}

function isNumberedChild(title: string): boolean {
  return /^\d+\.\d+/.test(title.trim());
}

function groupOf(sections: DocSectionNode[], index: number): [number, number] {
  let cursor = index;
  if (isNumberedChild(sections[cursor]?.title ?? "")) {
    while (cursor > 0 && isNumberedChild(sections[cursor].title)) cursor -= 1;
  }
  if (sections[cursor]?.level !== 1) return [index, index + 1];
  let end = cursor + 1;
  while (end < sections.length && isNumberedChild(sections[end].title)) end += 1;
  return [cursor, end];
}

export function moveSection(
  document: StructuredDocument,
  sectionId: string,
  direction: -1 | 1
): StructuredDocument {
  const sections = document.sections;
  const index = sections.findIndex((section) => section.id === sectionId);
  if (index < 0) return document;
  const current = sections[index];

  if (isNumberedChild(current.title)) {
    let parent = index;
    while (parent > 0 && isNumberedChild(sections[parent].title)) parent -= 1;
    let end = parent + 1;
    while (end < sections.length && isNumberedChild(sections[end].title)) end += 1;
    const next = index + direction;
    if (next <= parent || next >= end) return document;
    const reordered = [...sections];
    [reordered[index], reordered[next]] = [reordered[next], reordered[index]];
    return { ...document, sections: reordered };
  }

  const [start, end] = groupOf(sections, index);
  if (direction < 0) {
    if (start === 0) return document;
    const [previousStart] = groupOf(sections, start - 1);
    return {
      ...document,
      sections: [
        ...sections.slice(0, previousStart),
        ...sections.slice(start, end),
        ...sections.slice(previousStart, start),
        ...sections.slice(end),
      ],
    };
  }
  if (end >= sections.length) return document;
  const [, nextEnd] = groupOf(sections, end);
  return {
    ...document,
    sections: [
      ...sections.slice(0, start),
      ...sections.slice(end, nextEnd),
      ...sections.slice(start, end),
      ...sections.slice(nextEnd),
    ],
  };
}

export function removeSection(document: StructuredDocument, sectionId: string): StructuredDocument {
  const index = document.sections.findIndex((section) => section.id === sectionId);
  if (index < 0) return document;
  const current = document.sections[index];
  if (current.level !== 1 || isNumberedChild(current.title)) {
    return { ...document, sections: document.sections.filter((section) => section.id !== sectionId) };
  }
  const [, end] = groupOf(document.sections, index);
  const removeIds = new Set(document.sections.slice(index, end).map((section) => section.id));
  return { ...document, sections: document.sections.filter((section) => !removeIds.has(section.id)) };
}

export function addSection(document: StructuredDocument, afterSectionId: string | null): StructuredDocument {
  const section = blankSection(1, "Nueva sección");
  if (!afterSectionId) return { ...document, sections: [...document.sections, section] };
  const index = document.sections.findIndex((item) => item.id === afterSectionId);
  if (index < 0) return { ...document, sections: [...document.sections, section] };
  const [, end] = groupOf(document.sections, index);
  const insertAt = document.sections[index].level === 1 ? end : index + 1;
  const sections = [...document.sections];
  sections.splice(insertAt, 0, section);
  return { ...document, sections };
}

export function addSubsection(document: StructuredDocument, afterSectionId: string): StructuredDocument {
  const index = document.sections.findIndex((section) => section.id === afterSectionId);
  if (index < 0) return document;
  const sections = [...document.sections];
  sections.splice(index + 1, 0, blankSection(2, "Nueva subsección"));
  return { ...document, sections };
}

export function resetSectionFromTemplate(
  document: StructuredDocument,
  template: TechnicalTemplateFile,
  sectionId: string
): StructuredDocument {
  const current = document.sections.find((section) => section.id === sectionId);
  if (!current?.templateSectionId) return document;
  const source = template.sections.find((section) => section.templateSectionId === current.templateSectionId);
  if (!source) return document;
  const restored = sectionToNode(source);
  restored.id = current.id;
  return {
    ...document,
    sections: document.sections.map((section) => (section.id === sectionId ? restored : section)),
  };
}

export function descendantCount(document: StructuredDocument, sectionId: string): number {
  const index = document.sections.findIndex((section) => section.id === sectionId);
  if (index < 0) return 0;
  const [, end] = groupOf(document.sections, index);
  return Math.max(0, end - index - 1);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildExportHtml(title: string, typeLabel: string, document: StructuredDocument): string {
  const parts: string[] = [];
  for (const section of document.sections) {
    const heading = section.level === 2 ? "h3" : "h2";
    parts.push(`<${heading}>${escapeHtml(section.title)}</${heading}>`);
    for (const block of section.blocks) {
      if (block.type === "instruction") continue;
      if (block.type === "p" && block.text?.trim()) {
        parts.push(`<p>${escapeHtml(block.text).replace(/\n/g, "<br />")}</p>`);
      }
      if (block.type === "list") {
        const items = (block.items ?? []).filter((item) => item.trim());
        if (items.length) {
          parts.push(`<ul>${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>`);
        }
      }
      if (block.type === "table" && block.rows?.length) {
        const [first, ...rest] = block.rows;
        const bodyRows = block.header ? rest : block.rows;
        const head = block.header
          ? `<thead><tr>${first.map((cell) => `<th>${escapeHtml(cell)}</th>`).join("")}</tr></thead>`
          : "";
        const body = bodyRows
          .map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell).replace(/\n/g, "<br />")}</td>`).join("")}</tr>`)
          .join("");
        parts.push(`<table>${head}<tbody>${body}</tbody></table>`);
      }
    }
  }

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)}</title>
<style>
  body { font-family: "Segoe UI", sans-serif; color: #111; max-width: 820px; margin: 32px auto; padding: 0 20px; line-height: 1.45; }
  h1 { font-size: 22px; margin-bottom: 4px; }
  h2 { font-size: 16px; margin: 22px 0 8px; }
  h3 { font-size: 14px; margin: 16px 0 6px; }
  p, li, td, th { font-size: 13px; }
  .meta { color: #545454; font-size: 12px; margin-top: 0; }
  table { border-collapse: collapse; width: 100%; margin: 8px 0 14px; }
  td, th { border: 1px solid #ccc; padding: 6px 8px; vertical-align: top; text-align: left; }
  th { background: #f7f7f7; }
</style>
</head>
<body>
<p class="meta">${escapeHtml(typeLabel)}</p>
<h1>${escapeHtml(title)}</h1>
${parts.join("\n")}
</body>
</html>`;
}

export function documentProgressLabel(
  content: TechnicalDocumentContent,
  sections: DocumentSection[]
): string {
  if (isStructuredDocument(content)) {
    const stats = personalizationStats(content);
    return `Personalización ${stats.percent}% · ${stats.pending} pendientes`;
  }
  const legacy = asLegacyContent(content);
  const filled = sections.filter((section) => legacy[section.key]?.trim()).length;
  return `${filled}/${sections.length} secciones completadas`;
}
