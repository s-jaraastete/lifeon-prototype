import type { StructuredDocumentV2 } from "@/types/technicalDocs";

/** Borrador de recuperación del documento abierto. Vive solo en este navegador. */
export interface DocumentDraft {
  name: string;
  content: StructuredDocumentV2;
  baseRevision: number;
  savedAt: string;
}

const key = (orgId: string, docId: string) => `lifeon_technical_doc_draft:${orgId}:${docId}`;

export function readDraft(orgId: string, docId: string): DocumentDraft | null {
  try {
    const raw = window.localStorage.getItem(key(orgId, docId));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DocumentDraft;
    return parsed?.content?.format === "structured-v2" ? parsed : null;
  } catch {
    return null;
  }
}

export function writeDraft(orgId: string, docId: string, draft: DocumentDraft): void {
  try {
    window.localStorage.setItem(key(orgId, docId), JSON.stringify(draft));
  } catch {
    // shortcut: cuota de localStorage agotada, el guardado en servidor sigue siendo la fuente de verdad.
  }
}

export function clearDraft(orgId: string, docId: string): void {
  try {
    window.localStorage.removeItem(key(orgId, docId));
  } catch {
    // sin acceso a localStorage: nada que limpiar
  }
}
