import type { DocNode, DocNodeKind, DocumentType, StructuredDocumentV2 } from "@/types/technicalDocs";

export type Zone = "front" | "body" | "back";

/**
 * Reglas de jerarquía por tipo de documento. Un solo editor las aplica: cada plantilla solo
 * define qué puede contener cada nivel, de modo que no se impone una estructura incorrecta.
 */
const RIOHS_CHILDREN: Partial<Record<DocNodeKind, DocNodeKind[]>> = {
  preamble: ["subheading"],
  chapter: ["title", "article"],
  title: ["article", "subheading"],
  section: ["subheading"],
  annex: ["subheading"],
};

const GENERIC_CHILDREN: Partial<Record<DocNodeKind, DocNodeKind[]>> = {
  section: ["subsection", "subheading"],
  subsection: ["subheading"],
  annex: ["subheading"],
};

const RIOHS_ROOTS: Record<Zone, DocNodeKind[]> = {
  front: ["cover"],
  body: ["preamble", "chapter", "section"],
  back: ["section", "annex", "record"],
};

const GENERIC_ROOTS: Record<Zone, DocNodeKind[]> = {
  front: ["cover"],
  body: ["section"],
  back: ["changelog", "approval", "annex"],
};

export function allowedChildKinds(docType: DocumentType | null, parentKind: DocNodeKind): DocNodeKind[] {
  const table = docType === "RIOHS" ? RIOHS_CHILDREN : GENERIC_CHILDREN;
  return table[parentKind] ?? [];
}

export function allowedRootKinds(docType: DocumentType | null, zone: Zone): DocNodeKind[] {
  return (docType === "RIOHS" ? RIOHS_ROOTS : GENERIC_ROOTS)[zone];
}

export function canPlace(
  docType: DocumentType | null,
  parent: DocNode | null,
  zone: Zone,
  kind: DocNodeKind
): boolean {
  if (!parent) return allowedRootKinds(docType, zone).includes(kind);
  return allowedChildKinds(docType, parent.kind).includes(kind);
}

/** Tipos que el usuario puede agregar dentro de un padre (o en la raíz de una zona). */
export function addableKinds(docType: DocumentType | null, parent: DocNode | null, zone: Zone): DocNodeKind[] {
  return addableKindsFor(docType, parent?.kind ?? null, zone);
}

export function addableKindsFor(docType: DocumentType | null, parentKind: DocNodeKind | null, zone: Zone): DocNodeKind[] {
  const kinds = parentKind ? allowedChildKinds(docType, parentKind) : allowedRootKinds(docType, zone);
  // El registro de entrega y la portada son únicos de la plantilla; no se agregan nuevos.
  return kinds.filter((kind) => kind !== "record" && kind !== "cover");
}

export function defaultNumbering(docType: DocumentType | null, kind: DocNodeKind): "fixed" | "auto" {
  if (docType === "RIOHS") return "fixed";
  return kind === "section" || kind === "subsection" || kind === "changelog" || kind === "approval" || kind === "annex"
    ? "auto"
    : "fixed";
}

export const KIND_LABELS: Record<DocNodeKind, string> = {
  cover: "Portada",
  preamble: "Preámbulo",
  chapter: "Capítulo",
  title: "Título",
  article: "Artículo",
  section: "Sección",
  subsection: "Subsección",
  subheading: "Subtítulo",
  changelog: "Control de cambios",
  approval: "Aprobación",
  annex: "Anexo",
  record: "Registro",
};

/** Tipos cuya sección "Aprobación" de la plantilla la reemplaza el cuadro de firmas de la portada. */
const COVER_SIGNED_TYPES = new Set<DocumentType>(["PoliticaSST"]);

/** Quita la sección de aprobación que ya cubren las firmas de la portada. Devuelve el mismo objeto si no hay nada que quitar. */
export function dropCoverApproval(doc: StructuredDocumentV2): StructuredDocumentV2 {
  if (!doc.templateId || !COVER_SIGNED_TYPES.has(doc.templateId)) return doc;
  const back = doc.back.filter((node) => node.kind !== "approval");
  return back.length === doc.back.length ? doc : { ...doc, back };
}
