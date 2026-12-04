export type DocumentType =
  | "RIOHS"
  | "PTS"
  | "Instructivo"
  | "PlanEmergencia"
  | "PoliticaSST";

export type DocumentStatus = "Borrador" | "En Revisión" | "Vigente" | "Archivado";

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

export type TechnicalDocumentContent = Record<string, string> | StructuredDocument;

export interface TechnicalDocument {
  id: string;
  organizationId: string;
  documentType: DocumentType;
  name: string;
  status: DocumentStatus;
  content: TechnicalDocumentContent;
  createdBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TechnicalDocsStorageData {
  documents: TechnicalDocument[];
  lastUpdated?: string;
}
