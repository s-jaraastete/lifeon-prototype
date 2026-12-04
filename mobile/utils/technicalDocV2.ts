/** Lectura en texto plano de un documento técnico `structured-v2` (cuerpo ProseMirror/Tiptap). */

interface RichNode {
  type?: string;
  text?: string;
  attrs?: Record<string, unknown>;
  content?: RichNode[];
}

interface V2Node {
  id?: string;
  label?: string;
  title?: string;
  body?: RichNode;
  excluded?: boolean;
  children?: V2Node[];
}

interface V2Content {
  format: "structured-v2";
  variables?: Record<string, { value?: string }>;
  front?: V2Node[];
  body?: V2Node[];
  back?: V2Node[];
}

export interface V2Section {
  id: string;
  title: string;
  text: string;
}

export function isStructuredV2(content: unknown): content is V2Content {
  return !!content && typeof content === "object" && (content as { format?: string }).format === "structured-v2";
}

const BLOCKS = new Set(["paragraph", "listItem", "tableRow", "box"]);

function inlineText(node: RichNode, vars: V2Content["variables"]): string {
  if (node.type === "text") return node.text ?? "";
  if (node.type === "variable") {
    const key = String(node.attrs?.key ?? "");
    return vars?.[key]?.value || String(node.attrs?.fallback ?? "");
  }
  if (node.type === "field") return String(node.attrs?.text || node.attrs?.hint || "");
  if (node.type === "hardBreak") return "\n";
  if (node.type === "pageBreak") return "";
  const parts = (node.content ?? []).map((child) => inlineText(child, vars));
  if (node.type === "tableRow") return parts.join(" · ");
  if (node.type === "tableCell" || node.type === "tableHeader") return parts.filter(Boolean).join(" ");
  return parts.join("");
}

function bodyText(body: RichNode | undefined, vars: V2Content["variables"]): string {
  const lines: string[] = [];
  const walk = (node: RichNode, prefix: string) => {
    if (BLOCKS.has(node.type ?? "")) {
      const line = inlineText(node, vars).trim();
      if (line) lines.push(prefix + line);
      return;
    }
    const ordered = node.type === "orderedList";
    (node.content ?? []).forEach((child, index) => {
      const marker = node.type === "bulletList" ? "• " : ordered ? `${index + 1}. ` : "";
      if (child.type === "listItem") {
        const line = inlineText(child, vars).trim();
        if (line) lines.push(marker + line);
      } else walk(child, prefix);
    });
  };
  if (body) walk(body, "");
  return lines.join("\n");
}

/** Aplana el árbol (sin nodos excluidos) en tarjetas de lectura, en el orden del documento. */
export function structuredV2ToSections(content: V2Content): V2Section[] {
  const out: V2Section[] = [];
  const visit = (node: V2Node, index: number) => {
    if (node.excluded) return;
    const title = [node.label, node.title].filter(Boolean).join(" ").trim();
    const text = bodyText(node.body, content.variables);
    if (title || text) out.push({ id: node.id ?? `${out.length}-${index}`, title, text });
    (node.children ?? []).forEach(visit);
  };
  [...(content.front ?? []), ...(content.body ?? []), ...(content.back ?? [])].forEach(visit);
  return out;
}
