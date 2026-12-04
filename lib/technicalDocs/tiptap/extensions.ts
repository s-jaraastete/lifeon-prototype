import { mergeAttributes, Node, type Editor, type Extensions } from "@tiptap/core";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import TextAlign from "@tiptap/extension-text-align";
import StarterKit from "@tiptap/starter-kit";
import type { FieldKind } from "@/types/technicalDocs";
import { cellShadeStyle, FIELD_CLASSES } from "./styles";

/** Valores de variables visibles en el editor. Los nodos `variable` se repintan cuando cambian. */
export interface VariableStorage {
  values: Record<string, string>;
  repaint: Set<() => void>;
}

export const Field = Node.create({
  name: "field",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      kind: { default: "required" },
      hint: { default: "" },
      text: { default: "" },
      options: { default: null },
    };
  },
  parseHTML() {
    return [{ tag: "span[data-field]" }];
  },
  renderHTML({ node }) {
    const kind = node.attrs.kind as FieldKind;
    return ["span", mergeAttributes({ "data-field": "", "data-kind": kind, class: FIELD_CLASSES[kind] }), String(node.attrs.text)];
  },
});

export const Variable = Node.create({
  name: "variable",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,
  addAttributes() {
    return {
      key: { default: "" },
      fallback: { default: "" },
      kind: { default: "required" },
    };
  },
  addStorage(): VariableStorage {
    return { values: {}, repaint: new Set() };
  },
  parseHTML() {
    return [{ tag: "span[data-variable]" }];
  },
  renderHTML({ node }) {
    return ["span", { "data-variable": node.attrs.key, class: FIELD_CLASSES.variable }, String(node.attrs.fallback)];
  },
  addNodeView() {
    const storage = this.storage as VariableStorage;
    return ({ node }) => {
      const dom = document.createElement("span");
      dom.setAttribute("data-variable", String(node.attrs.key));
      const paint = () => {
        const value = storage.values[String(node.attrs.key)];
        dom.textContent = value || String(node.attrs.fallback);
        dom.className = value ? FIELD_CLASSES.resolved : FIELD_CLASSES.variable;
      };
      paint();
      storage.repaint.add(paint);
      return { dom, destroy: () => storage.repaint.delete(paint) };
    };
  },
});

export const PageBreak = Node.create({
  name: "pageBreak",
  group: "block",
  atom: true,
  selectable: true,
  parseHTML() {
    return [{ tag: "div[data-page-break]" }];
  },
  renderHTML() {
    return ["div", { "data-page-break": "" }, "Salto de página"];
  },
});

export const Box = Node.create({
  name: "box",
  group: "block",
  content: "block+",
  defining: true,
  parseHTML() {
    return [{ tag: "div[data-box]" }];
  },
  renderHTML() {
    return ["div", { "data-box": "" }, 0];
  },
});

const DocTable = Table.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      role: { default: null },
      colWidths: { default: null },
    };
  },
});

const DocRow = TableRow.extend({
  addAttributes() {
    return { ...this.parent?.(), minHeight: { default: null } };
  },
});

const background = {
  background: {
    default: null,
    renderHTML: (attrs: { background?: string | null }) =>
      attrs.background
        ? { style: Object.entries(cellShadeStyle(attrs.background)).map(([k, v]) => `${k === "backgroundColor" ? "background-color" : k}:${v}`).join(";") }
        : {},
  },
};

const DocCell = TableCell.extend({
  addAttributes() {
    return { ...this.parent?.(), ...background };
  },
});

const DocHeader = TableHeader.extend({
  addAttributes() {
    return { ...this.parent?.(), ...background };
  },
});

export function buildExtensions(placeholder?: string): Extensions {
  return [
    StarterKit.configure({
      heading: false,
      codeBlock: false,
      code: false,
      blockquote: false,
      horizontalRule: false,
      strike: false,
      link: false,
    }),
    TextAlign.configure({ types: ["paragraph"] }),
    DocTable.configure({ resizable: false }),
    DocRow,
    DocCell,
    DocHeader,
    Image.configure({ inline: false }),
    Field,
    Variable,
    PageBreak,
    Box,
    ...(placeholder ? [Placeholder.configure({ placeholder })] : []),
  ];
}

/** Actualiza los valores visibles de las variables y repinta los chips ya montados. */
export function syncVariableValues(editor: Editor, values: Record<string, string>): void {
  const storage = (editor.storage as unknown as Record<string, VariableStorage | undefined>).variable;
  if (!storage) return;
  storage.values = values;
  storage.repaint.forEach((paint) => paint());
}
