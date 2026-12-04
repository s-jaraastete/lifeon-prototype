import type { DocumentSummary, FieldKind, StructuredDocumentV2 } from "@/types/technicalDocs";
import { walkRich } from "./richText.ts";
import { allNodes } from "./tree.ts";

export interface PendingItem {
  nodeId: string;
  kind: FieldKind | "variable";
  hint: string;
  /** Solo en variables: se pide una vez y se completa en todas sus apariciones. */
  key?: string;
}

/**
 * Pendientes en orden de documento. Una variable cuenta una sola vez aunque aparezca N veces.
 * Los ejemplos (`example`) no cuentan: son contenido sugerido que se puede dejar tal cual.
 */
export function listPending(doc: StructuredDocumentV2): PendingItem[] {
  const items: PendingItem[] = [];
  const seenVariables = new Set<string>();
  for (const node of allNodes(doc)) {
    if (node.excluded) continue;
    node.body.content.forEach((n) =>
      walkRich(n, (child) => {
        if (child.type === "field") {
          const kind = child.attrs?.kind as FieldKind;
          if (kind === "example") return;
          items.push({ nodeId: node.id, kind, hint: String(child.attrs?.hint ?? "") });
        } else if (child.type === "variable") {
          const key = String(child.attrs?.key ?? "");
          if (!key || seenVariables.has(key) || doc.variables[key]?.value) return;
          seenVariables.add(key);
          items.push({ nodeId: node.id, kind: "variable", hint: doc.variables[key]?.label ?? key, key });
        }
      })
    );
  }
  return items;
}

export function pendingByNode(doc: StructuredDocumentV2): Map<string, number> {
  const counts = new Map<string, number>();
  for (const item of listPending(doc)) counts.set(item.nodeId, (counts.get(item.nodeId) ?? 0) + 1);
  return counts;
}

/** Resumen guardado junto al documento para listarlo sin cargar su contenido. */
export function summarize(doc: StructuredDocumentV2): DocumentSummary {
  const pending = listPending(doc).length;
  const total = Math.max(doc.initialFieldCount, pending);
  const nodes = allNodes(doc);
  return {
    fieldsTotal: total,
    fieldsPending: pending,
    percent: total === 0 ? 100 : Math.round(((total - pending) / total) * 100),
    nodes: nodes.length,
    issues: nodes.reduce((sum, node) => sum + (node.issues?.length ?? 0), 0),
  };
}
