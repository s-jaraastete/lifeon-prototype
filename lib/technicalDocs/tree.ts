import type { DocNode, DocNodeKind, RichDoc, StructuredDocumentV2 } from "@/types/technicalDocs";
import { emptyRich } from "./richText.ts";
import { canPlace, defaultNumbering, type Zone } from "./schema.ts";

export const ZONES: Zone[] = ["front", "body", "back"];

export interface NodeLocation {
  node: DocNode;
  parent: DocNode | null;
  zone: Zone;
  index: number;
  depth: number;
}

export type TreeResult = { ok: true; doc: StructuredDocumentV2; id?: string } | { ok: false; error: string };

export function* walkNodes(doc: StructuredDocumentV2): Generator<NodeLocation> {
  function* visit(nodes: DocNode[], parent: DocNode | null, zone: Zone, depth: number): Generator<NodeLocation> {
    for (let index = 0; index < nodes.length; index += 1) {
      yield { node: nodes[index], parent, zone, index, depth };
      yield* visit(nodes[index].children, nodes[index], zone, depth + 1);
    }
  }
  for (const zone of ZONES) yield* visit(doc[zone], null, zone, 0);
}

export function allNodes(doc: StructuredDocumentV2): DocNode[] {
  return Array.from(walkNodes(doc), (loc) => loc.node);
}

export function findNode(doc: StructuredDocumentV2, id: string): NodeLocation | null {
  for (const loc of walkNodes(doc)) if (loc.node.id === id) return loc;
  return null;
}

function mapTree(nodes: DocNode[], fn: (node: DocNode) => DocNode): DocNode[] {
  let changed = false;
  const next = nodes.map((node) => {
    const children = mapTree(node.children, fn);
    const base = children === node.children ? node : { ...node, children };
    const result = fn(base);
    if (result !== node) changed = true;
    return result;
  });
  return changed ? next : nodes;
}

function mapDoc(doc: StructuredDocumentV2, fn: (node: DocNode) => DocNode): StructuredDocumentV2 {
  return { ...doc, front: mapTree(doc.front, fn), body: mapTree(doc.body, fn), back: mapTree(doc.back, fn) };
}

export function updateNode(doc: StructuredDocumentV2, id: string, patch: Partial<DocNode>): StructuredDocumentV2 {
  return mapDoc(doc, (node) => (node.id === id ? { ...node, ...patch } : node));
}

export function setBody(doc: StructuredDocumentV2, id: string, body: RichDoc): StructuredDocumentV2 {
  return updateNode(doc, id, { body });
}

/** Excluir no borra: el nodo sigue en el documento y se puede restaurar. */
export function setExcluded(doc: StructuredDocumentV2, id: string, excluded: boolean): StructuredDocumentV2 {
  return updateNode(doc, id, { excluded });
}

let counter = 0;
export function newNodeId(kind: DocNodeKind): string {
  counter += 1;
  return `${kind}-u${Date.now().toString(36)}${counter.toString(36)}${Math.random().toString(36).slice(2, 5)}`;
}

function insertAt(list: DocNode[], index: number | undefined, node: DocNode): DocNode[] {
  const at = index === undefined || index < 0 || index > list.length ? list.length : index;
  return [...list.slice(0, at), node, ...list.slice(at)];
}

function withChildren(doc: StructuredDocumentV2, parentId: string | null, zone: Zone, update: (list: DocNode[]) => DocNode[]): StructuredDocumentV2 {
  if (!parentId) return { ...doc, [zone]: update(doc[zone]) };
  return mapDoc(doc, (node) => (node.id === parentId ? { ...node, children: update(node.children) } : node));
}

export interface AddNodeInput {
  kind: DocNodeKind;
  parentId: string | null;
  zone: Zone;
  index?: number;
  title?: string;
  label?: string;
  body?: RichDoc;
  id?: string;
}

export function addNode(doc: StructuredDocumentV2, input: AddNodeInput): TreeResult {
  const parent = input.parentId ? findNode(doc, input.parentId)?.node ?? null : null;
  if (input.parentId && !parent) return { ok: false, error: "El elemento padre no existe." };
  if (!canPlace(doc.templateId, parent, input.zone, input.kind)) {
    return { ok: false, error: "Este tipo de elemento no puede ir en esa posición del documento." };
  }
  const numbering = defaultNumbering(doc.templateId, input.kind);
  const node: DocNode = {
    id: input.id ?? newNodeId(input.kind),
    kind: input.kind,
    label: input.label ?? "",
    numbering,
    title: input.title ?? "",
    ...(input.kind === "article" ? { inlineLabel: true } : {}),
    body: input.body ?? emptyRich(),
    children: [],
  };
  return { ok: true, id: node.id, doc: withChildren(doc, input.parentId, input.zone, (list) => insertAt(list, input.index, node)) };
}

export function removeNode(doc: StructuredDocumentV2, id: string): TreeResult {
  const loc = findNode(doc, id);
  if (!loc) return { ok: false, error: "El elemento no existe." };
  return { ok: true, doc: withChildren(doc, loc.parent?.id ?? null, loc.zone, (list) => list.filter((n) => n.id !== id)) };
}

export interface MoveTarget {
  parentId: string | null;
  zone: Zone;
  index?: number;
}

export function moveNode(doc: StructuredDocumentV2, id: string, target: MoveTarget): TreeResult {
  const loc = findNode(doc, id);
  if (!loc) return { ok: false, error: "El elemento no existe." };
  const parent = target.parentId ? findNode(doc, target.parentId) : null;
  if (target.parentId && !parent) return { ok: false, error: "El destino no existe." };
  if (parent && (parent.node.id === id || findInSubtree(loc.node, parent.node.id))) {
    return { ok: false, error: "Un elemento no puede moverse dentro de sí mismo." };
  }
  if (!canPlace(doc.templateId, parent?.node ?? null, target.zone, loc.node.kind)) {
    return { ok: false, error: "Este elemento no puede ir en esa posición del documento." };
  }
  const sameList = (loc.parent?.id ?? null) === target.parentId && loc.zone === target.zone;
  let index = target.index;
  if (sameList && index !== undefined && index > loc.index) index -= 1;
  const removed = withChildren(doc, loc.parent?.id ?? null, loc.zone, (list) => list.filter((n) => n.id !== id));
  return { ok: true, doc: withChildren(removed, target.parentId, target.zone, (list) => insertAt(list, index, loc.node)) };
}

function findInSubtree(node: DocNode, id: string): boolean {
  return node.children.some((child) => child.id === id || findInSubtree(child, id));
}

/** Sube o baja un elemento entre sus hermanos (botones de reordenar). */
export function moveBy(doc: StructuredDocumentV2, id: string, delta: -1 | 1): TreeResult {
  const loc = findNode(doc, id);
  if (!loc) return { ok: false, error: "El elemento no existe." };
  const siblings = loc.parent ? loc.parent.children : doc[loc.zone];
  const next = loc.index + delta;
  if (next < 0 || next >= siblings.length) return { ok: false, error: "Ya está en el extremo." };
  return moveNode(doc, id, { parentId: loc.parent?.id ?? null, zone: loc.zone, index: delta > 0 ? next + 1 : next });
}

export function descendantCount(node: DocNode): number {
  return node.children.reduce((total, child) => total + 1 + descendantCount(child), 0);
}

/** Camino desde la raíz hasta el nodo (incluido). Vacío si no existe. */
export function pathTo(doc: StructuredDocumentV2, id: string): DocNode[] {
  const visit = (nodes: DocNode[], trail: DocNode[]): DocNode[] | null => {
    for (const node of nodes) {
      const next = [...trail, node];
      if (node.id === id) return next;
      const found = visit(node.children, next);
      if (found) return found;
    }
    return null;
  };
  for (const zone of ZONES) {
    const found = visit(doc[zone], []);
    if (found) return found;
  }
  return [];
}
