import type { DocNode, RichNode, StructuredDocumentV2 } from "@/types/technicalDocs";
import { mapRichInline } from "./richText.ts";
import { allNodes, updateNode } from "./tree.ts";

/**
 * Rótulo visible de cada nodo. Los nodos `fixed` conservan el rótulo original; los `auto`
 * (plantillas PTS, Instructivo, Política y Plan de Emergencias) se numeran por posición y
 * se recalculan al agregar, mover o excluir. Los excluidos no consumen número.
 */
export function computeLabels(doc: StructuredDocumentV2): Map<string, string> {
  const labels = new Map<string, string>();
  let top = 0;
  let annex = 0;

  const visit = (nodes: DocNode[], parentNumber: string | null, isRoot: boolean) => {
    let sub = 0;
    for (const node of nodes) {
      if (node.excluded) {
        labels.set(node.id, "");
        markExcluded(node);
        continue;
      }
      let number: string | null = null;
      if (node.numbering === "fixed") {
        labels.set(node.id, node.label);
      } else if (node.kind === "annex") {
        annex += 1;
        labels.set(node.id, `Anexo ${annex}.`);
      } else if (isRoot && (node.kind === "section" || node.kind === "changelog" || node.kind === "approval")) {
        top += 1;
        number = String(top);
        labels.set(node.id, `${number}.`);
      } else if (node.kind === "subsection") {
        sub += 1;
        number = parentNumber ? `${parentNumber}.${sub}` : `${sub}.`;
        labels.set(node.id, number);
      } else {
        labels.set(node.id, node.label);
      }
      visit(node.children, number, false);
    }
  };

  const markExcluded = (node: DocNode) => {
    node.children.forEach((child) => {
      labels.set(child.id, "");
      markExcluded(child);
    });
  };

  visit(doc.front, null, true);
  visit(doc.body, null, true);
  visit(doc.back, null, true);
  return labels;
}

/** "5.1 Antes de usar", "CAPÍTULO I: NORMAS DE ORDEN", "Artículo Nº 3:" … */
export function headingText(node: DocNode, labels: Map<string, string>): string {
  return [labels.get(node.id) ?? node.label, node.title].filter(Boolean).join(" ");
}

// ---------------------------------------------------------------------------
// RIOHS: artículos con numeración original preservada
// ---------------------------------------------------------------------------

const BIS_WORDS = ["bis", "ter", "quáter", "quinquies"];

export interface ArticleEntry {
  id: string;
  number: number;
  bis: boolean;
  label: string;
  excluded: boolean;
}

export function articleSequence(doc: StructuredDocumentV2): ArticleEntry[] {
  return allNodes(doc)
    .filter((node) => node.kind === "article")
    .map((node) => ({
      id: node.id,
      number: Number(node.meta?.number ?? parseArticleNumber(node.label) ?? 0),
      bis: Boolean(node.meta?.bis),
      label: node.label,
      excluded: Boolean(node.excluded),
    }));
}

export function parseArticleNumber(label: string): number | null {
  const m = /(\d+)/.exec(label);
  return m ? Number(m[1]) : null;
}

function replaceFirstNumber(label: string, number: number, suffix?: string): string {
  const withoutSuffix = label.replace(/(\d+)(\s*[º°])?(\s*(?:bis|ter|quáter|quinquies))?/i, `${number}$2${suffix ? ` ${suffix}` : ""}`);
  return withoutSuffix;
}

/**
 * Rótulo propuesto para un artículo nuevo insertado después de `afterId` (o al final si es null).
 * En medio del documento propone "N bis/ter…" para no mover los siguientes; al final, el máximo + 1.
 */
export function proposeArticleLabel(doc: StructuredDocumentV2, afterId: string | null): string {
  const articles = articleSequence(doc);
  const last = articles[articles.length - 1];
  const index = afterId ? articles.findIndex((a) => a.id === afterId) : articles.length - 1;
  const prev = index >= 0 ? articles[index] : last;
  const template = prev?.label ?? "Artículo Nº 1:";
  const isLast = !prev || prev.id === last?.id;
  if (isLast) {
    const max = Math.max(0, ...articles.filter((a) => !a.bis).map((a) => a.number));
    return replaceFirstNumber(template, max + 1);
  }
  const base = prev.number;
  const used = articles.filter((a) => a.number === base && a.bis).length;
  return replaceFirstNumber(template, base, BIS_WORDS[Math.min(used, BIS_WORDS.length - 1)]);
}

export interface RenumberChange {
  id: string;
  from: string;
  to: string;
}

export interface ArticleReference {
  nodeId: string;
  text: string;
  from: number;
  to: number | null;
  /** Solo se reescriben las referencias que dicen "de este Reglamento" y cuyo número es único. */
  internal: boolean;
}

export interface RenumberPlan {
  changes: RenumberChange[];
  references: ArticleReference[];
}

const INTERNAL_REF = /art[íi]culo\s+(?:N[º°]\s*)?(\d+)(?=\s*[º°]?\s*(?:de|del)\s+(?:este|presente|el\s+presente)\s+reglamento)/gi;
const ANY_REF = /art[íi]culo\s+(?:N[º°]\s*)?(\d+)/gi;

function textNodes(node: DocNode): RichNode[] {
  const found: RichNode[] = [];
  const visit = (n: RichNode) => {
    if (n.type === "text") found.push(n);
    n.content?.forEach(visit);
  };
  node.body.content.forEach(visit);
  return found;
}

/** Plan para numerar los artículos de forma correlativa sin tocar el texto: solo muestra el efecto. */
export function planArticleRenumber(doc: StructuredDocumentV2): RenumberPlan {
  const articles = articleSequence(doc).filter((a) => !a.excluded);
  const changes: RenumberChange[] = [];
  const mapping = new Map<number, number[]>();
  let next = 1;
  let lastMain = 0;
  const bisCount = new Map<number, number>();
  for (const article of articles) {
    let label: string;
    if (article.bis) {
      const used = bisCount.get(lastMain) ?? 0;
      bisCount.set(lastMain, used + 1);
      label = replaceFirstNumber(article.label, lastMain, BIS_WORDS[Math.min(used, BIS_WORDS.length - 1)]);
    } else {
      lastMain = next;
      mapping.set(article.number, [...(mapping.get(article.number) ?? []), next]);
      label = replaceFirstNumber(article.label, next);
      next += 1;
    }
    if (label !== article.label) changes.push({ id: article.id, from: article.label, to: label });
  }
  const references: ArticleReference[] = [];
  for (const node of allNodes(doc)) {
    if (node.excluded) continue;
    for (const text of textNodes(node)) {
      const content = text.text ?? "";
      const internalSpans = new Set<number>();
      for (const m of content.matchAll(INTERNAL_REF)) internalSpans.add(m.index ?? 0);
      for (const m of content.matchAll(ANY_REF)) {
        const from = Number(m[1]);
        const internal = internalSpans.has(m.index ?? 0);
        const targets = mapping.get(from);
        const to = internal && targets?.length === 1 ? targets[0] : null;
        references.push({ nodeId: node.id, text: m[0], from, to, internal });
      }
    }
  }
  return { changes, references };
}

export function applyArticleRenumber(
  doc: StructuredDocumentV2,
  plan: RenumberPlan,
  options: { rewriteReferences: boolean }
): StructuredDocumentV2 {
  let next = doc;
  for (const change of plan.changes) {
    const number = parseArticleNumber(change.to) ?? undefined;
    const bis = /bis|ter|quáter|quinquies/i.test(change.to);
    const node = allNodes(next).find((n) => n.id === change.id);
    next = updateNode(next, change.id, { label: change.to, meta: { ...node?.meta, number, bis } });
  }
  if (!options.rewriteReferences) return next;
  const rewrites = plan.references.filter((ref) => ref.internal && ref.to !== null && ref.to !== ref.from);
  const byNode = new Map<string, ArticleReference[]>();
  for (const ref of rewrites) byNode.set(ref.nodeId, [...(byNode.get(ref.nodeId) ?? []), ref]);
  for (const [nodeId, refs] of byNode) {
    const node = allNodes(next).find((n) => n.id === nodeId);
    if (!node) continue;
    const body = mapRichInline(node.body, (n) => {
      if (n.type !== "text" || !n.text) return null;
      const text = n.text.replace(INTERNAL_REF, (match, num: string) => {
        const ref = refs.find((r) => r.from === Number(num));
        return ref && ref.to !== null ? match.replace(/\d+/, String(ref.to)) : match;
      });
      return text === n.text ? null : { ...n, text };
    });
    next = updateNode(next, nodeId, { body });
  }
  return next;
}

/**
 * Artículo inmediatamente anterior al punto de inserción: lo que viene justo después del nodo
 * `referenceId` y de todo su contenido. Sirve para proponer el rótulo del artículo nuevo.
 */
export function articleBeforeInsertion(doc: StructuredDocumentV2, referenceId: string): string | null {
  const nodes = allNodes(doc);
  const start = nodes.findIndex((n) => n.id === referenceId);
  if (start < 0) return null;
  const countDescendants = (node: DocNode): number => node.children.reduce((sum, c) => sum + 1 + countDescendants(c), 0);
  const end = start + countDescendants(nodes[start]);
  for (let i = end; i >= 0; i -= 1) if (nodes[i].kind === "article") return nodes[i].id;
  return null;
}
