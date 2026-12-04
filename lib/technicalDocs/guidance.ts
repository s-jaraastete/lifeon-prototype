import type { DocNode, DocumentType, StructuredDocumentV2 } from "@/types/technicalDocs";
import guidanceFile from "@/data/technicalDocTemplates/guidance.json";
import { pathTo } from "./tree.ts";

export interface NodeGuidance {
  section: string;
  summary: string;
  tips: string[];
}

interface GuidanceFile {
  templates: Partial<Record<DocumentType, { nodes: Record<string, { figmaSection: string; summary: string; tips: string[] }> }>>;
}

const FILE = guidanceFile as unknown as GuidanceFile;

/**
 * Guía de redacción del nodo o, si no tiene, la del ancestro más cercano que la tenga.
 * Las notas legales sin validar por un profesional SST no se muestran.
 */
export function guidanceFor(doc: StructuredDocumentV2, nodeId: string | null): NodeGuidance | null {
  if (!nodeId || !doc.templateId) return null;
  const nodes = FILE.templates[doc.templateId]?.nodes;
  if (!nodes) return null;
  const trail: DocNode[] = pathTo(doc, nodeId);
  for (let i = trail.length - 1; i >= 0; i -= 1) {
    const entry = nodes[trail[i].templateRef?.nodeId ?? trail[i].id];
    if (entry) return { section: entry.figmaSection, summary: entry.summary, tips: entry.tips };
  }
  return null;
}
