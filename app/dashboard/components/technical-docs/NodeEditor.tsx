"use client";

import { EditorContent, useEditor, type Editor } from "@tiptap/react";
import { useEffect, useMemo } from "react";
import type { RichDoc } from "@/types/technicalDocs";
import { buildExtensions, syncVariableValues } from "@/lib/technicalDocs/tiptap/extensions";
import { DOC_PROSE_CLASSES } from "@/lib/technicalDocs/tiptap/styles";
import type { FieldEditTarget } from "./FieldPopover";

interface NodeEditorProps {
  body: RichDoc;
  /** Valores de variables para repintar los chips al cambiar. */
  variableValues: Record<string, string>;
  variableLabels: Record<string, { label: string; options?: string[]; uses: number }>;
  onChange: (body: RichDoc) => void;
  onReady: (editor: Editor | null) => void;
  onEditField: (target: FieldEditTarget, apply: (value: string) => void) => void;
}

/** Un único editor Tiptap: solo el nodo activo lo monta, el resto del documento es render estático. */
export default function NodeEditor({ body, variableValues, variableLabels, onChange, onReady, onEditField }: NodeEditorProps) {
  const extensions = useMemo(() => buildExtensions(), []);

  const editor = useEditor({
    extensions,
    content: body,
    immediatelyRender: false,
    autofocus: "end",
    editorProps: {
      attributes: { class: `${DOC_PROSE_CLASSES} min-h-8 outline-none` },
      handleClickOn: (view, _pos, node, nodePos, event) => {
        const name = node.type.name;
        if (name !== "field" && name !== "variable") return false;
        const element = event.target instanceof HTMLElement ? event.target : null;
        const box = (element?.closest("[data-field],[data-variable]") ?? element)?.getBoundingClientRect();
        if (!box) return false;
        const rect = { left: box.left, top: box.top, bottom: box.bottom };
        const replace = (value: string) => {
          view.dispatch(view.state.tr.replaceWith(nodePos, nodePos + node.nodeSize, value ? view.state.schema.text(value, node.marks) : []));
          view.focus();
        };
        if (name === "variable") {
          const key = String(node.attrs.key);
          const info = variableLabels[key];
          onEditField(
            {
              type: "variable",
              kind: node.attrs.kind,
              hint: String(node.attrs.fallback),
              text: String(node.attrs.fallback),
              options: info?.options,
              variableKey: key,
              variableLabel: info?.label,
              uses: info?.uses,
              currentValue: variableValues[key] ?? "",
              rect,
            },
            replace
          );
        } else {
          onEditField(
            {
              type: "field",
              kind: node.attrs.kind,
              hint: String(node.attrs.hint),
              text: String(node.attrs.text),
              options: node.attrs.options ?? undefined,
              rect,
            },
            replace
          );
        }
        return true;
      },
    },
    onUpdate: ({ editor: e }) => onChange(e.getJSON() as RichDoc),
  });

  useEffect(() => {
    onReady(editor);
    return () => onReady(null);
  }, [editor, onReady]);

  useEffect(() => {
    if (!editor) return;
    syncVariableValues(editor, variableValues);
  }, [editor, variableValues]);

  return <EditorContent editor={editor} />;
}
