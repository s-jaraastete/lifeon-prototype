"use client";

import clsx from "clsx";
import { useDeferredValue, useMemo, useState } from "react";
import { LuChevronRight, LuPlus, LuSearch, LuTriangleAlert } from "react-icons/lu";
import GenericMenu, { MenuGroup, MenuItem } from "@/components/reusable/GenericMenu";
import { headingText } from "@/lib/technicalDocs/numbering";
import { addableKindsFor, KIND_LABELS, type Zone } from "@/lib/technicalDocs/schema";
import { searchNodes } from "@/lib/technicalDocs/toc";
import { ZONES } from "@/lib/technicalDocs/tree";
import type { DocNode, DocNodeKind, StructuredDocumentV2 } from "@/types/technicalDocs";

interface OutlinePanelProps {
  doc: StructuredDocumentV2;
  labels: Map<string, string>;
  activeId: string | null;
  pendingByNode: Map<string, number>;
  onSelect: (id: string) => void;
  onAddRoot: (zone: Zone, kind: DocNodeKind) => void;
}

function subtreePending(node: DocNode, own: Map<string, number>, into: Map<string, number>): number {
  const total = (own.get(node.id) ?? 0) + node.children.reduce((sum, child) => sum + subtreePending(child, own, into), 0);
  into.set(node.id, node.excluded ? 0 : total);
  return total;
}

function ancestorsOf(doc: StructuredDocumentV2, id: string | null): Set<string> {
  const found = new Set<string>();
  if (!id) return found;
  const visit = (nodes: DocNode[], trail: string[]): boolean => {
    for (const node of nodes) {
      if (node.id === id) {
        trail.forEach((t) => found.add(t));
        return true;
      }
      if (visit(node.children, [...trail, node.id])) return true;
    }
    return false;
  };
  ZONES.some((zone) => visit(doc[zone], []));
  return found;
}

export default function OutlinePanel({ doc, labels, activeId, pendingByNode, onSelect, onAddRoot }: OutlinePanelProps) {
  const [query, setQuery] = useState("");
  const [onlyPending, setOnlyPending] = useState(false);
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const deferredQuery = useDeferredValue(query);

  const subtree = useMemo(() => {
    const map = new Map<string, number>();
    ZONES.forEach((zone) => doc[zone].forEach((node) => subtreePending(node, pendingByNode, map)));
    return map;
  }, [doc, pendingByNode]);

  const matches = useMemo(() => (deferredQuery.trim() ? new Set(searchNodes(doc, deferredQuery)) : null), [doc, deferredQuery]);
  const activeTrail = useMemo(() => ancestorsOf(doc, activeId), [doc, activeId]);

  // Con filtro activo, un nodo se muestra si él o alguno de sus descendientes cumple.
  const visible = useMemo(() => {
    if (!matches && !onlyPending) return null;
    const keep = new Set<string>();
    const visit = (node: DocNode): boolean => {
      const self = (!matches || matches.has(node.id)) && (!onlyPending || (subtree.get(node.id) ?? 0) > 0);
      const childHit = node.children.map(visit).some(Boolean);
      if (self || childHit) keep.add(node.id);
      return self || childHit;
    };
    ZONES.forEach((zone) => doc[zone].forEach(visit));
    return keep;
  }, [doc, matches, onlyPending, subtree]);

  const toggle = (id: string) =>
    setExpanded((current) => {
      const next = new Set(current);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const renderNodes = (nodes: DocNode[], depth: number) =>
    nodes.map((node) => {
      if (visible && !visible.has(node.id)) return null;
      const hasChildren = node.children.length > 0;
      const open = Boolean(visible) || expanded.has(node.id) || activeTrail.has(node.id);
      const pending = subtree.get(node.id) ?? 0;
      const text = headingText(node, labels) || KIND_LABELS[node.kind];
      return (
        <li key={node.id}>
          <div
            className={clsx(
              "flex items-center gap-1 rounded-lg pr-2 text-[13px]",
              activeId === node.id ? "bg-secondary-50 font-semibold text-secondary-800" : "text-gray-700 hover:bg-gray-100"
            )}
            style={{ paddingLeft: 4 + depth * 12 }}
          >
            <button
              type="button"
              aria-label={open ? "Contraer" : "Expandir"}
              aria-expanded={hasChildren ? open : undefined}
              onClick={() => toggle(node.id)}
              disabled={!hasChildren}
              className={clsx("flex size-5 shrink-0 items-center justify-center rounded", !hasChildren && "invisible")}
            >
              <LuChevronRight className={clsx("size-3.5 transition-transform", open && "rotate-90")} />
            </button>
            <button
              type="button"
              onClick={() => onSelect(node.id)}
              title={text}
              className={clsx("min-w-0 flex-1 truncate py-1 text-left", node.excluded && "text-gray-400 line-through")}
            >
              {text}
            </button>
            {node.issues?.length ? <LuTriangleAlert className="size-3.5 shrink-0 text-amber-500" aria-label="Requiere revisión" /> : null}
            {pending > 0 && (
              <span className="shrink-0 rounded-full bg-yellow-100 px-1.5 text-[10px] font-semibold text-yellow-800">{pending}</span>
            )}
          </div>
          {hasChildren && open && <ul>{renderNodes(node.children, depth + 1)}</ul>}
        </li>
      );
    });

  const rootKinds = (zone: Zone) => addableKindsFor(doc.templateId, null, zone);
  const nothingFound = visible && visible.size === 0;

  return (
    <nav aria-label="Estructura del documento" className="flex h-full min-h-0 flex-col">
      <div className="space-y-2 border-b border-gray-200 p-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-bold uppercase tracking-wider text-gray-500">Estructura</h2>
          <label className="flex cursor-pointer items-center gap-1.5 text-[11px] text-gray-600">
            <input type="checkbox" checked={onlyPending} onChange={(event) => setOnlyPending(event.target.checked)} />
            Solo pendientes
          </label>
        </div>
        <div className="relative">
          <LuSearch className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-gray-400" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar en el documento"
            aria-label="Buscar en el documento"
            className="h-9 w-full rounded-lg border border-gray-300 pl-8 pr-2 text-sm outline-none focus:border-secondary"
          />
        </div>
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto p-2">
        {ZONES.map((zone) => renderNodes(doc[zone], 0))}
        {nothingFound && <li className="p-3 text-xs text-gray-500">Sin resultados.</li>}
      </ul>
      <div className="border-t border-gray-200 p-2">
        <GenericMenu>
          {(["body", "back"] as Zone[]).map((zone) => {
            const kinds = rootKinds(zone);
            if (!kinds.length) return null;
            return (
              <MenuGroup key={zone}>
                {kinds.map((kind) => (
                  <MenuItem key={`${zone}-${kind}`} icon={<LuPlus />} onClick={() => onAddRoot(zone, kind)}>
                    Agregar {KIND_LABELS[kind].toLowerCase()}
                    {zone === "back" ? " al final" : ""}
                  </MenuItem>
                ))}
              </MenuGroup>
            );
          })}
        </GenericMenu>
      </div>
    </nav>
  );
}
