export type DocumentType =
  | "RIOHS"
  | "PTS"
  | "Instructivo"
  | "PlanEmergencia"
  | "PoliticaSST";

export type DocumentStatus = "Borrador" | "Observado" | "En Revisión" | "Revisado" | "Vigente" | "Archivado";

export interface DocumentSection {
  key: string;
  label: string;
  placeholder?: string;
  required?: boolean;
  multiline?: boolean;
  rows?: number;
}

export interface DocumentTypeDefinition {
  type: DocumentType;
  label: string;
  description: string;
  colorClass: string;
  sections: DocumentSection[];
}

export interface TemplateBlock {
  type: "p" | "instruction" | "list" | "table";
  text?: string;
  items?: string[];
  rows?: string[][];
  header?: boolean;
}

export interface TemplateSection {
  templateSectionId: string;
  title: string;
  level: 1 | 2;
  optional: boolean;
  normative: boolean;
  normativeNote?: string;
  blocks: TemplateBlock[];
}

export interface TechnicalTemplateFile {
  documentType: DocumentType;
  version: number;
  sourceFile: string;
  sections: TemplateSection[];
}

export interface DocBlock {
  id: string;
  type: "p" | "instruction" | "list" | "table";
  text?: string;
  items?: string[];
  rows?: string[][];
  header?: boolean;
}

export interface DocSectionNode {
  id: string;
  templateSectionId?: string;
  title: string;
  level: 1 | 2;
  optional: boolean;
  normative: boolean;
  normativeNote?: string;
  blocks: DocBlock[];
}

/** Instancia editable. No es la plantilla base: cada documento guarda su propia copia. */
export interface StructuredDocument {
  format: "structured-v1";
  origin: "template";
  templateId: DocumentType;
  templateVersion: number;
  initialPlaceholderCount: number;
  sections: DocSectionNode[];
}

// ---------------------------------------------------------------------------
// structured-v2: árbol jerárquico + cuerpo de texto enriquecido (JSON compatible con Tiptap/ProseMirror)
// ---------------------------------------------------------------------------

export type DocNodeKind =
  | "cover"
  | "preamble"
  | "chapter"
  | "title"
  | "article"
  | "section"
  | "subsection"
  | "subheading"
  | "changelog"
  | "approval"
  | "annex"
  | "record";

export type FieldKind = "required" | "review" | "example" | "choice";

export interface RichMark {
  type: "bold" | "italic" | "underline";
}

/** Nodo de ProseMirror/Tiptap serializado. Los tipos propios son `field`, `variable`, `pageBreak` y `box`. */
export interface RichNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: RichNode[];
  text?: string;
  marks?: RichMark[];
}

export interface RichDoc {
  type: "doc";
  content: RichNode[];
}

export interface DocIssue {
  code: string;
  message: string;
}

export interface DocNode {
  id: string;
  kind: DocNodeKind;
  /** Rótulo tal como se tipeó en la fuente ("CAPÍTULO I:", "Artículo Nº 10 bis:", "5.1"). */
  label: string;
  /** `fixed` preserva el rótulo; `auto` se recalcula según la posición en el árbol. */
  numbering: "fixed" | "auto";
  title: string;
  /** El rótulo se muestra en línea antes del primer párrafo (artículos). */
  inlineLabel?: boolean;
  body: RichDoc;
  /** Notas de instrucción de la plantilla. Se muestran como ayuda y nunca se exportan. */
  guidance?: string[];
  children: DocNode[];
  excluded?: boolean;
  /** Anomalías detectadas en la fuente. Se conservan y se señalan, no se corrigen. */
  issues?: DocIssue[];
  meta?: { number?: number | string; bis?: boolean };
  templateRef?: { nodeId: string };
}

export interface DocVariable {
  label: string;
  value: string;
  source?: "org" | "user";
  /** Valores posibles cuando la fuente pide elegir uno (p. ej. ACHS, IST, Mutual). */
  options?: string[];
}

export interface StructuredDocumentMeta {
  code?: string;
  version?: string;
  date?: string;
  logoUrl?: string;
  guidance?: string[];
  header?: RichDoc;
  footer?: RichDoc;
}

export interface StructuredDocumentV2 {
  format: "structured-v2";
  templateId: DocumentType | null;
  templateVersion: number | null;
  /** Cantidad de campos pendientes al crear el documento (base del indicador de avance). */
  initialFieldCount: number;
  meta: StructuredDocumentMeta;
  variables: Record<string, DocVariable>;
  front: DocNode[];
  body: DocNode[];
  back: DocNode[];
}

/** Bloques de la plantilla `template-v2` tal como los emite el extractor de .docx. */
export interface TemplateRun {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  field?: { kind: FieldKind; hint: string; options?: string[]; variable?: string };
}

export type TemplateBlockV2 =
  | { type: "paragraph"; runs: TemplateRun[]; align?: "center" | "right" | "justify" }
  | { type: "list"; ordered: boolean; start?: number; items: { runs: TemplateRun[]; children?: TemplateBlockV2[] }[] }
  | {
      type: "table";
      headerRows: number;
      role?: "frame" | "keyvalue";
      colWidths?: number[];
      rows: { minHeight?: number; cells: { blocks: TemplateBlockV2[]; colSpan?: number; vMerge?: string; shade?: string }[] }[];
    }
  | { type: "image"; src: string }
  | { type: "box"; blocks: TemplateBlockV2[] }
  | { type: "pageBreak" };

export interface TemplateNodeV2 {
  id: string;
  kind: DocNodeKind;
  label: string;
  numbering: "fixed" | "auto";
  title: string;
  inlineLabel?: boolean;
  body: TemplateBlockV2[];
  guidance?: string[];
  children: TemplateNodeV2[];
  issues?: DocIssue[];
  meta?: { number?: number | string; bis?: boolean };
}

export interface TemplateV2File {
  format: "template-v2";
  documentType: DocumentType;
  templateVersion: number;
  source: { file: string; sha256: string };
  meta: {
    code?: string;
    version?: string;
    date?: string;
    guidance?: string[];
    header?: TemplateBlockV2[];
    footer?: TemplateBlockV2[];
  };
  front: TemplateNodeV2[];
  body: TemplateNodeV2[];
  back: TemplateNodeV2[];
}

/** Resumen persistido junto al documento para listarlo sin cargar su contenido. */
export interface DocumentSummary {
  fieldsTotal: number;
  fieldsPending: number;
  percent: number;
  nodes: number;
  issues: number;
}

export type TechnicalDocumentContent = Record<string, string> | StructuredDocument | StructuredDocumentV2;

/** Etapa del flujo en la que se firma: quien elabora, quien revisa y quien aprueba. */
export type SignatureRole = "elaborado" | "revisado" | "aprobado";

/** Firma electrónica simple registrada en el servidor tras validar el PIN de quien firma. */
export interface DocumentSignature {
  role: SignatureRole;
  userId: string;
  name: string;
  /** Cargo de quien firma al momento de firmar. */
  position: string;
  signedAt: string;
  /** Código corto para verificar la firma. */
  code: string;
}

export interface TechnicalDocument {
  id: string;
  organizationId: string;
  documentType: DocumentType;
  name: string;
  status: DocumentStatus;
  content: TechnicalDocumentContent;
  /** Número de guardado del servidor. Sirve para detectar ediciones simultáneas. */
  revision?: number;
  summary?: DocumentSummary;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TechnicalDocsStorageData {
  documents: TechnicalDocument[];
  lastUpdated?: string;
}
