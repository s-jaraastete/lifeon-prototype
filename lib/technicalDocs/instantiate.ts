import type { DocNode, StructuredDocumentV2, TemplateNodeV2, TemplateV2File } from "@/types/technicalDocs";
import { blocksToRich, emptyRich } from "./richText.ts";
import { listPending } from "./progress.ts";
import { dropCoverApproval } from "./schema.ts";
import { autofillVariables, ensureVariables, type OrgAutofill } from "./variables.ts";

export function parseTemplateV2(raw: unknown): TemplateV2File {
  const file = raw as Partial<TemplateV2File> | null;
  if (!file || file.format !== "template-v2" || !file.documentType || !Array.isArray(file.body)) {
    throw new Error("Plantilla de documento inválida.");
  }
  return file as TemplateV2File;
}

export interface InstantiateOptions {
  version?: string;
  org?: OrgAutofill;
  /** "blank" conserva la estructura (capítulos, títulos, secciones) sin el texto base. */
  mode?: "template" | "blank";
}

const FORM_KINDS = new Set(["cover", "changelog", "approval", "annex", "record"]);
const DROP_WHEN_BLANK = new Set(["article", "subheading"]);

function convert(node: TemplateNodeV2, generic: boolean, blank: boolean): DocNode | null {
  if (blank && DROP_WHEN_BLANK.has(node.kind)) return null;
  const keepBody = !blank || FORM_KINDS.has(node.kind);
  const children = node.children
    .map((child) => convert(child, generic, blank))
    .filter((child): child is DocNode => child !== null);
  return {
    id: node.id,
    kind: node.kind,
    label: node.label,
    // En los documentos no RIOHS los anexos también se numeran por posición.
    numbering: generic && node.kind === "annex" ? "auto" : node.numbering,
    title: node.title,
    ...(node.inlineLabel ? { inlineLabel: true } : {}),
    body: keepBody ? blocksToRich(node.body) : emptyRich(),
    ...(!blank && node.guidance?.length ? { guidance: node.guidance } : {}),
    children,
    ...(!blank && node.issues?.length ? { issues: node.issues } : {}),
    ...(node.meta ? { meta: node.meta } : {}),
    templateRef: { nodeId: node.id },
  };
}

function convertAll(nodes: TemplateNodeV2[], generic: boolean, blank: boolean): DocNode[] {
  return nodes.map((n) => convert(n, generic, blank)).filter((n): n is DocNode => n !== null);
}

/** Crea el documento editable. Cada documento guarda su propia copia completa de la plantilla. */
export function instantiateV2(template: TemplateV2File, options: InstantiateOptions = {}): StructuredDocumentV2 {
  const generic = template.documentType !== "RIOHS";
  const blank = options.mode === "blank";
  const draft: StructuredDocumentV2 = {
    format: "structured-v2",
    templateId: template.documentType,
    templateVersion: template.templateVersion,
    initialFieldCount: 0,
    meta: {
      ...(template.meta.code ? { code: template.meta.code } : {}),
      ...((options.version ?? template.meta.version) ? { version: options.version ?? template.meta.version } : {}),
      ...(template.meta.date ? { date: template.meta.date } : {}),
      ...(template.meta.guidance?.length ? { guidance: template.meta.guidance } : {}),
      ...(template.meta.header ? { header: blocksToRich(template.meta.header) } : {}),
      ...(template.meta.footer ? { footer: blocksToRich(template.meta.footer) } : {}),
    },
    variables: {},
    front: convertAll(template.front, generic, blank),
    body: convertAll(template.body, generic, blank),
    back: convertAll(template.back, generic, blank),
  };
  const withVariables = ensureVariables(dropCoverApproval(draft));
  // El avance se mide contra los pendientes iniciales, antes de completar con datos de la organización.
  const initialFieldCount = listPending(withVariables).length;
  const filled = options.org ? autofillVariables(withVariables, options.org) : withVariables;
  return { ...filled, initialFieldCount };
}

/** Restablece un nodo a su contenido original de plantilla. Conserva los hijos que el usuario agregó. */
export function templateNodeFor(template: TemplateV2File, nodeId: string): TemplateNodeV2 | null {
  const visit = (nodes: TemplateNodeV2[]): TemplateNodeV2 | null => {
    for (const node of nodes) {
      if (node.id === nodeId) return node;
      const found = visit(node.children);
      if (found) return found;
    }
    return null;
  };
  return visit(template.front) ?? visit(template.body) ?? visit(template.back);
}

export function originalBody(template: TemplateV2File, nodeId: string): DocNode["body"] | null {
  const node = templateNodeFor(template, nodeId);
  return node ? blocksToRich(node.body) : null;
}
