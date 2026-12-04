"use client";

import type { Editor } from "@tiptap/react";
import { useEditorState } from "@tiptap/react";
import clsx from "clsx";
import type { ReactNode } from "react";
import {
  LuAlignCenter,
  LuAlignJustify,
  LuAlignLeft,
  LuAlignRight,
  LuBold,
  LuIndentDecrease,
  LuIndentIncrease,
  LuItalic,
  LuList,
  LuListOrdered,
  LuRedo2,
  LuScissors,
  LuTable,
  LuUnderline,
  LuUndo2,
} from "react-icons/lu";

interface ToolButtonProps {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}

function ToolButton({ label, active, disabled, onClick, children }: ToolButtonProps) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      // mouseDown evita que el botón le quite el foco al editor y se pierda la selección.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className={clsx(
        "inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-gray-700 transition-colors",
        "hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-40",
        active && "bg-secondary-50 text-secondary-700"
      )}
    >
      {children}
    </button>
  );
}

const Divider = () => <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-gray-200" />;

interface EditorToolbarProps {
  editor: Editor | null;
  onUndoStructure: () => void;
  onRedoStructure: () => void;
  canUndoStructure: boolean;
  canRedoStructure: boolean;
}

export default function EditorToolbar({
  editor,
  onUndoStructure,
  onRedoStructure,
  canUndoStructure,
  canRedoStructure,
}: EditorToolbarProps) {
  const state = useEditorState({
    editor,
    selector: ({ editor: e }) => ({
      bold: e?.isActive("bold") ?? false,
      italic: e?.isActive("italic") ?? false,
      underline: e?.isActive("underline") ?? false,
      bullet: e?.isActive("bulletList") ?? false,
      ordered: e?.isActive("orderedList") ?? false,
      inTable: e?.isActive("table") ?? false,
      left: e?.isActive({ textAlign: "left" }) ?? false,
      center: e?.isActive({ textAlign: "center" }) ?? false,
      right: e?.isActive({ textAlign: "right" }) ?? false,
      justify: e?.isActive({ textAlign: "justify" }) ?? false,
      canUndo: e?.can().undo() ?? false,
      canRedo: e?.can().redo() ?? false,
    }),
  });
  const off = !editor;
  const run = (fn: (chain: ReturnType<Editor["chain"]>) => ReturnType<Editor["chain"]>) => () =>
    editor && fn(editor.chain().focus()).run();

  return (
    <div
      role="toolbar"
      aria-label="Formato del texto"
      className="flex flex-wrap items-center gap-0.5 border-b border-gray-200 bg-white px-3 py-1.5"
    >
      <ToolButton label="Deshacer cambio de texto" disabled={off || !state?.canUndo} onClick={run((c) => c.undo())}>
        <LuUndo2 className="size-4" />
      </ToolButton>
      <ToolButton label="Rehacer cambio de texto" disabled={off || !state?.canRedo} onClick={run((c) => c.redo())}>
        <LuRedo2 className="size-4" />
      </ToolButton>
      <Divider />
      <ToolButton label="Negrita" active={state?.bold} disabled={off} onClick={run((c) => c.toggleBold())}>
        <LuBold className="size-4" />
      </ToolButton>
      <ToolButton label="Cursiva" active={state?.italic} disabled={off} onClick={run((c) => c.toggleItalic())}>
        <LuItalic className="size-4" />
      </ToolButton>
      <ToolButton label="Subrayado" active={state?.underline} disabled={off} onClick={run((c) => c.toggleUnderline())}>
        <LuUnderline className="size-4" />
      </ToolButton>
      <Divider />
      <ToolButton label="Alinear a la izquierda" active={state?.left} disabled={off} onClick={run((c) => c.setTextAlign("left"))}>
        <LuAlignLeft className="size-4" />
      </ToolButton>
      <ToolButton label="Centrar" active={state?.center} disabled={off} onClick={run((c) => c.setTextAlign("center"))}>
        <LuAlignCenter className="size-4" />
      </ToolButton>
      <ToolButton label="Alinear a la derecha" active={state?.right} disabled={off} onClick={run((c) => c.setTextAlign("right"))}>
        <LuAlignRight className="size-4" />
      </ToolButton>
      <ToolButton label="Justificar" active={state?.justify} disabled={off} onClick={run((c) => c.setTextAlign("justify"))}>
        <LuAlignJustify className="size-4" />
      </ToolButton>
      <Divider />
      <ToolButton label="Lista con viñetas" active={state?.bullet} disabled={off} onClick={run((c) => c.toggleBulletList())}>
        <LuList className="size-4" />
      </ToolButton>
      <ToolButton label="Lista numerada" active={state?.ordered} disabled={off} onClick={run((c) => c.toggleOrderedList())}>
        <LuListOrdered className="size-4" />
      </ToolButton>
      <ToolButton label="Aumentar sangría" disabled={off || !(state?.bullet || state?.ordered)} onClick={run((c) => c.sinkListItem("listItem"))}>
        <LuIndentIncrease className="size-4" />
      </ToolButton>
      <ToolButton label="Reducir sangría" disabled={off || !(state?.bullet || state?.ordered)} onClick={run((c) => c.liftListItem("listItem"))}>
        <LuIndentDecrease className="size-4" />
      </ToolButton>
      <Divider />
      <ToolButton
        label="Insertar tabla"
        disabled={off || state?.inTable}
        onClick={run((c) => c.insertTable({ rows: 3, cols: 3, withHeaderRow: true }))}
      >
        <LuTable className="size-4" />
      </ToolButton>
      {state?.inTable && (
        <>
          <TableAction label="+ Fila" onClick={run((c) => c.addRowAfter())} />
          <TableAction label="+ Columna" onClick={run((c) => c.addColumnAfter())} />
          <TableAction label="− Fila" onClick={run((c) => c.deleteRow())} />
          <TableAction label="− Columna" onClick={run((c) => c.deleteColumn())} />
          <TableAction label="Fila de encabezado" onClick={run((c) => c.toggleHeaderRow())} />
          <TableAction label="Quitar tabla" onClick={run((c) => c.deleteTable())} />
        </>
      )}
      <ToolButton
        label="Salto de página"
        disabled={off}
        onClick={run((c) => c.insertContent({ type: "pageBreak" }))}
      >
        <LuScissors className="size-4" />
      </ToolButton>
      <span className="ml-auto flex items-center gap-1 text-[11px] text-gray-500">
        <span className="hidden sm:inline">Estructura</span>
        <ToolButton label="Deshacer cambio de estructura" disabled={!canUndoStructure} onClick={onUndoStructure}>
          <LuUndo2 className="size-4" />
        </ToolButton>
        <ToolButton label="Rehacer cambio de estructura" disabled={!canRedoStructure} onClick={onRedoStructure}>
          <LuRedo2 className="size-4" />
        </ToolButton>
      </span>
    </div>
  );
}

function TableAction({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onMouseDown={(event) => event.preventDefault()}
      onClick={onClick}
      className="shrink-0 rounded-lg px-2 py-1 text-[11px] font-medium text-gray-700 hover:bg-gray-100"
    >
      {label}
    </button>
  );
}
