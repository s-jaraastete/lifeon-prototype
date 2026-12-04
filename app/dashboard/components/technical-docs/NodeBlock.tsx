"use client";

import clsx from "clsx";
import { memo, type ReactNode } from "react";
import {
  LuArrowDown,
  LuArrowUp,
  LuEye,
  LuEyeOff,
  LuInfo,
  LuPlus,
  LuRotateCcw,
  LuTrash2,
  LuTriangleAlert,
} from "react-icons/lu";
import GenericMenu, { MenuGroup, MenuItem } from "@/components/reusable/GenericMenu";
import { addableKindsFor, KIND_LABELS, type Zone } from "@/lib/technicalDocs/schema";
import type { DocNode, DocNodeKind, DocumentType } from "@/types/technicalDocs";
import RichView, { type FieldClickHandler } from "./RichView";

export interface NodeActions {
  activate: (id: string) => void;
  addChild: (parentId: string, kind: DocNodeKind) => void;
  addAfter: (id: string, kind: DocNodeKind) => void;
  move: (id: string, delta: -1 | 1) => void;
  toggleExclude: (id: string) => void;
  reset: (id: string) => void;
  remove: (id: string) => void;
  rename: (id: string, patch: { title?: string; label?: string }) => void;
  fieldClick: FieldClickHandler;
}

interface NodeBlockProps {
  node: DocNode;
  label: string;
  zone: Zone;
  parentKind: DocNodeKind | null;
  docType: DocumentType | null;
  active: boolean;
  pending: number;
  resolve: (key: string) => string;
  actions: NodeActions;
  /** Editor montado solo en el nodo activo. */
  editor: ReactNode;
  isFirst: boolean;
  isLast: boolean;
}

export const HEADING_CLASSES: Record<DocNodeKind, string> = {
  cover: "text-center text-base font-bold text-gray-900",
  preamble: "text-center text-sm font-bold uppercase tracking-wide text-gray-900 mt-6",
  chapter: "text-center text-base font-bold uppercase tracking-wide text-gray-900 mt-8",
  title: "text-center text-sm font-bold uppercase text-gray-900 mt-5",
  article: "",
  section: "text-[15px] font-bold text-gray-900 mt-5",
  subsection: "text-sm font-semibold text-gray-900 mt-3",
  subheading: "text-sm font-bold text-gray-900 mt-2",
  changelog: "text-[15px] font-bold text-gray-900 mt-5",
  approval: "text-[15px] font-bold text-gray-900 mt-5",
  annex: "text-[15px] font-bold text-gray-900 mt-6",
  record: "text-center text-sm font-bold uppercase text-gray-900 mt-8",
};

function NodeBlockBase({
  node,
  label,
  zone,
  parentKind,
  docType,
  active,
  pending,
  resolve,
  actions,
  editor,
  isFirst,
  isLast,
}: NodeBlockProps) {
  const excluded = Boolean(node.excluded);
  const heading = [label, node.title].filter(Boolean).join(" ");
  const inline = node.inlineLabel && label;
  const childKinds = addableKindsFor(docType, node.kind, zone);
  const siblingKinds = addableKindsFor(docType, parentKind, zone);
  const canEditLabel = node.numbering === "fixed" && node.kind !== "cover";

  return (
    <section
      id={`node-${node.id}`}
      data-node-kind={node.kind}
      className={clsx(
        "group relative rounded-lg px-3 py-0.5 transition-colors [content-visibility:auto] [contain-intrinsic-size:auto_96px]",
        active ? "bg-white ring-2 ring-secondary/50" : "hover:bg-gray-50/70",
        excluded && "opacity-50"
      )}
    >
      <div className="absolute right-2 top-1 z-10 flex items-center gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
        {pending > 0 && !excluded && (
          <span className="rounded-full bg-yellow-100 px-2 py-0.5 text-[10px] font-semibold text-yellow-800">
            {pending} pendiente{pending > 1 ? "s" : ""}
          </span>
        )}
        <GenericMenu>
          <MenuGroup>
            {childKinds.map((kind) => (
              <MenuItem key={`c-${kind}`} icon={<LuPlus />} onClick={() => actions.addChild(node.id, kind)}>
                Agregar {KIND_LABELS[kind].toLowerCase()} dentro
              </MenuItem>
            ))}
            {siblingKinds.map((kind) => (
              <MenuItem key={`s-${kind}`} icon={<LuPlus />} onClick={() => actions.addAfter(node.id, kind)}>
                Agregar {KIND_LABELS[kind].toLowerCase()} después
              </MenuItem>
            ))}
          </MenuGroup>
          <MenuGroup>
            <MenuItem icon={<LuArrowUp />} disabled={isFirst} onClick={() => actions.move(node.id, -1)}>
              Subir
            </MenuItem>
            <MenuItem icon={<LuArrowDown />} disabled={isLast} onClick={() => actions.move(node.id, 1)}>
              Bajar
            </MenuItem>
            <MenuItem icon={excluded ? <LuEye /> : <LuEyeOff />} onClick={() => actions.toggleExclude(node.id)}>
              {excluded ? "Incluir de nuevo" : "Excluir del documento"}
            </MenuItem>
            {node.templateRef && (
              <MenuItem icon={<LuRotateCcw />} onClick={() => actions.reset(node.id)}>
                Restablecer texto original
              </MenuItem>
            )}
            {!node.templateRef && (
              <MenuItem icon={<LuTrash2 />} className="text-red-700" onClick={() => actions.remove(node.id)}>
                Eliminar
              </MenuItem>
            )}
          </MenuGroup>
        </GenericMenu>
      </div>

      {excluded ? (
        <div className="flex items-center justify-between gap-3 py-1.5">
          <p className="text-sm text-gray-500 line-through">{[node.label || label, node.title].filter(Boolean).join(" ") || KIND_LABELS[node.kind]}</p>
          <button
            type="button"
            onClick={() => actions.toggleExclude(node.id)}
            className="text-xs font-semibold text-secondary-700 underline underline-offset-2"
          >
            Incluir de nuevo
          </button>
        </div>
      ) : (
        <>
          {node.kind !== "article" && (heading || active) && (
            <div className={clsx(HEADING_CLASSES[node.kind], "cursor-text")} onClick={() => actions.activate(node.id)}>
              {active ? (
                <div className="flex flex-wrap items-center gap-2 text-left normal-case">
                  {canEditLabel && (
                    <input
                      aria-label="Rótulo"
                      value={node.label}
                      onChange={(event) => actions.rename(node.id, { label: event.target.value })}
                      className="h-8 w-40 rounded-md border border-gray-300 px-2 text-sm font-semibold outline-none focus:border-secondary"
                    />
                  )}
                  {!canEditLabel && label && <span className="text-sm font-semibold">{label}</span>}
                  <input
                    aria-label="Título"
                    value={node.title}
                    onChange={(event) => actions.rename(node.id, { title: event.target.value })}
                    className="h-8 min-w-48 flex-1 rounded-md border border-gray-300 px-2 text-sm font-semibold outline-none focus:border-secondary"
                  />
                </div>
              ) : (
                heading
              )}
            </div>
          )}

          {node.issues?.map((issue) => (
            <p key={issue.code} className="my-1 flex items-start gap-1.5 rounded-md bg-amber-50 px-2 py-1 text-[11px] text-amber-800">
              <LuTriangleAlert className="mt-0.5 size-3.5 shrink-0" />
              <span>
                <strong>Requiere revisión:</strong> {issue.message}
              </span>
            </p>
          ))}

          {node.guidance?.length ? (
            <details className="my-1 rounded-md bg-sky-50 px-2 py-1 text-[11px] text-sky-900 print:hidden">
              <summary className="flex cursor-pointer items-center gap-1.5 font-semibold">
                <LuInfo className="size-3.5" /> Nota de la plantilla (no se exporta)
              </summary>
              {node.guidance.map((note, i) => (
                <p key={i} className="mt-1">
                  {note}
                </p>
              ))}
            </details>
          ) : null}

          <div className={clsx(inline && "text-[13px] leading-6 [&_p:first-of-type]:mt-0")} onClick={() => !active && actions.activate(node.id)}>
            {inline && <span className="float-left mr-1.5 text-[13px] font-bold">{label}</span>}
            {active ? (
              editor
            ) : (
              <RichView doc={node.body} resolve={resolve} nodeId={node.id} onFieldClick={actions.fieldClick} className="cursor-text" />
            )}
          </div>
        </>
      )}

    </section>
  );
}

const NodeBlock = memo(NodeBlockBase);
export default NodeBlock;
