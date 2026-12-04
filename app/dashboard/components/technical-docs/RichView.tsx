import { memo, type CSSProperties, type ReactNode } from "react";
import type { FieldKind, RichDoc, RichNode } from "@/types/technicalDocs";
import { cellShadeStyle, DOC_PROSE_CLASSES, FIELD_CLASSES } from "@/lib/technicalDocs/tiptap/styles";

export interface FieldClickInfo {
  nodeId: string;
  path: number[];
  node: RichNode;
  rect: { left: number; top: number; bottom: number };
}

export type FieldClickHandler = (info: FieldClickInfo) => void;

interface RichViewProps {
  doc: RichDoc;
  /** Valor de una variable del documento ("" si aún no tiene). */
  resolve: (key: string) => string;
  /** En impresión no hay marcas de campo ni saltos visibles. */
  mode?: "edit" | "print";
  className?: string;
  nodeId?: string;
  onFieldClick?: FieldClickHandler;
}

function markWrap(node: RichNode, content: ReactNode, key: string): ReactNode {
  let out = content;
  node.marks?.forEach((mark, i) => {
    if (mark.type === "bold") out = <strong key={`${key}b${i}`}>{out}</strong>;
    else if (mark.type === "italic") out = <em key={`${key}i${i}`}>{out}</em>;
    else if (mark.type === "underline") out = <u key={`${key}u${i}`}>{out}</u>;
  });
  return out;
}

function renderNode(
  node: RichNode,
  key: string,
  ctx: Pick<RichViewProps, "resolve" | "mode" | "nodeId" | "onFieldClick">,
  path: number[]
): ReactNode {
  const children = (node.content ?? []).map((child, i) => renderNode(child, `${key}.${i}`, ctx, [...path, i]));
  const print = ctx.mode === "print";
  switch (node.type) {
    case "text":
      return markWrap(node, node.text, key);
    case "hardBreak":
      return <br key={key} />;
    case "field": {
      const kind = node.attrs?.kind as FieldKind;
      const text = String(node.attrs?.text ?? "");
      if (print) return markWrap(node, text, key);
      return markWrap(
        node,
        <span
          key={key}
          data-field=""
          data-kind={kind}
          className={FIELD_CLASSES[kind]}
          title={String(node.attrs?.hint ?? "")}
          onClick={
            ctx.onFieldClick && ctx.nodeId
              ? (event) => {
                  event.stopPropagation();
                  ctx.onFieldClick?.({ nodeId: ctx.nodeId!, path, node, rect: event.currentTarget.getBoundingClientRect() });
                }
              : undefined
          }
        >
          {text}
        </span>,
        key
      );
    }
    case "variable": {
      const value = ctx.resolve(String(node.attrs?.key ?? ""));
      if (print || value) return markWrap(node, value || String(node.attrs?.fallback ?? ""), key);
      return markWrap(
        node,
        <span
          key={key}
          data-variable={String(node.attrs?.key)}
          className={FIELD_CLASSES.variable}
          onClick={
            ctx.onFieldClick && ctx.nodeId
              ? (event) => {
                  event.stopPropagation();
                  ctx.onFieldClick?.({ nodeId: ctx.nodeId!, path, node, rect: event.currentTarget.getBoundingClientRect() });
                }
              : undefined
          }
        >
          {String(node.attrs?.fallback ?? "")}
        </span>,
        key
      );
    }
    case "paragraph": {
      const align = node.attrs?.textAlign as CSSProperties["textAlign"] | undefined;
      return (
        <p key={key} style={align ? { textAlign: align } : undefined}>
          {children.length ? children : <br />}
        </p>
      );
    }
    case "bulletList":
      return <ul key={key}>{children}</ul>;
    case "orderedList":
      return <ol key={key} start={typeof node.attrs?.start === "number" ? node.attrs.start : undefined}>{children}</ol>;
    case "listItem":
      return <li key={key}>{children}</li>;
    case "table":
      return (
        <table key={key} data-role={node.attrs?.role ? String(node.attrs.role) : undefined}>
          <tbody>{children}</tbody>
        </table>
      );
    case "tableRow":
      return (
        <tr key={key} style={node.attrs?.minHeight ? { minHeight: Number(node.attrs.minHeight) } : undefined}>
          {children}
        </tr>
      );
    case "tableHeader":
    case "tableCell": {
      const Tag = node.type === "tableHeader" ? "th" : "td";
      const colSpan = typeof node.attrs?.colspan === "number" ? node.attrs.colspan : undefined;
      const background = node.attrs?.background ? String(node.attrs.background) : undefined;
      return (
        <Tag key={key} colSpan={colSpan} style={background ? cellShadeStyle(background) : undefined}>
          {children}
        </Tag>
      );
    }
    case "image":
      // eslint-disable-next-line @next/next/no-img-element
      return <img key={key} src={String(node.attrs?.src ?? "")} alt="" />;
    case "box":
      return (
        <div key={key} data-box="">
          {children}
        </div>
      );
    case "pageBreak":
      return print ? <div key={key} className="break-after-page" /> : (
        <div key={key} data-page-break="">
          Salto de página
        </div>
      );
    default:
      return children.length ? <div key={key}>{children}</div> : null;
  }
}

/** Render estático del cuerpo de un nodo. Solo el nodo activo monta un editor. */
function RichViewBase({ doc, resolve, mode = "edit", className, nodeId, onFieldClick }: RichViewProps) {
  const ctx = { resolve, mode, nodeId, onFieldClick };
  return (
    <div className={[DOC_PROSE_CLASSES, className].filter(Boolean).join(" ")}>
      {doc.content.map((node, i) => renderNode(node, String(i), ctx, [i]))}
    </div>
  );
}

const RichView = memo(RichViewBase);
export default RichView;
