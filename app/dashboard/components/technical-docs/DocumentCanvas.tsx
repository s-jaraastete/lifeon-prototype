"use client";

import { Fragment, type ReactNode } from "react";
import type { Zone } from "@/lib/technicalDocs/schema";
import type { DocNode, DocNodeKind, DocumentType, StructuredDocumentV2 } from "@/types/technicalDocs";
import NodeBlock, { type NodeActions } from "./NodeBlock";

interface DocumentCanvasProps {
  doc: StructuredDocumentV2;
  labels: Map<string, string>;
  activeId: string | null;
  pendingByNode: Map<string, number>;
  resolve: (key: string) => string;
  actions: NodeActions;
  renderEditor: (node: DocNode) => ReactNode;
}

interface ListProps extends Omit<DocumentCanvasProps, "doc"> {
  nodes: DocNode[];
  zone: Zone;
  parentKind: DocNodeKind | null;
  docType: DocumentType | null;
}

function NodeList({ nodes, zone, parentKind, docType, labels, activeId, pendingByNode, resolve, actions, renderEditor }: ListProps) {
  return (
    <>
      {nodes.map((node, index) => (
        <Fragment key={node.id}>
          <NodeBlock
            node={node}
            label={labels.get(node.id) ?? node.label}
            zone={zone}
            parentKind={parentKind}
            docType={docType}
            active={activeId === node.id}
            pending={pendingByNode.get(node.id) ?? 0}
            resolve={resolve}
            actions={actions}
            editor={activeId === node.id ? renderEditor(node) : null}
            isFirst={index === 0}
            isLast={index === nodes.length - 1}
          />
          {node.children.length > 0 && !node.excluded && (
            <NodeList
              nodes={node.children}
              zone={zone}
              parentKind={node.kind}
              docType={docType}
              labels={labels}
              activeId={activeId}
              pendingByNode={pendingByNode}
              resolve={resolve}
              actions={actions}
              renderEditor={renderEditor}
            />
          )}
        </Fragment>
      ))}
    </>
  );
}

/** Hoja del documento: todo el texto como render estático y un solo editor en el nodo activo. */
export default function DocumentCanvas({ doc, ...rest }: DocumentCanvasProps) {
  const zones: [Zone, DocNode[]][] = [
    ["front", doc.front],
    ["body", doc.body],
    ["back", doc.back],
  ];
  return (
    <article
      aria-label="Documento"
      className="mx-auto w-full max-w-[820px] rounded-xl border border-gray-200 bg-white px-6 py-8 shadow-xs sm:px-12"
    >
      {zones.map(([zone, nodes]) => (
        <NodeList key={zone} nodes={nodes} zone={zone} parentKind={null} docType={doc.templateId} {...rest} />
      ))}
    </article>
  );
}
