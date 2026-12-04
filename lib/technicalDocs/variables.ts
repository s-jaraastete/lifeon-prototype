import type { DocVariable, StructuredDocumentV2 } from "@/types/technicalDocs";
import { newVariable } from "./variableDefs.ts";
import { walkRich } from "./richText.ts";
import { allNodes } from "./tree.ts";

/** Datos que la organización ya tiene. Nada de esto se inventa: lo que falta queda vacío. */
export interface OrgAutofill {
  organizationName?: string;
  legalName?: string;
  rut?: string;
  workCenters?: { name: string; address?: string }[];
}

/** Variables usadas en el documento y cuántas veces aparecen (sin contar nodos excluidos). */
export function variablesUsed(doc: StructuredDocumentV2): Map<string, number> {
  const used = new Map<string, number>();
  for (const node of allNodes(doc)) {
    if (node.excluded) continue;
    node.body.content.forEach((n) =>
      walkRich(n, (child) => {
        if (child.type !== "variable") return;
        const key = String(child.attrs?.key ?? "");
        if (key) used.set(key, (used.get(key) ?? 0) + 1);
      })
    );
  }
  return used;
}

export function variableResolver(doc: StructuredDocumentV2): (key: string) => string {
  return (key) => doc.variables[key]?.value ?? "";
}

export function ensureVariables(doc: StructuredDocumentV2): StructuredDocumentV2 {
  const missing = [...variablesUsed(doc).keys()].filter((key) => !doc.variables[key]);
  if (!missing.length) return doc;
  const variables: Record<string, DocVariable> = { ...doc.variables };
  missing.forEach((key) => (variables[key] = newVariable(key)));
  return { ...doc, variables };
}

export function setVariable(
  doc: StructuredDocumentV2,
  key: string,
  value: string,
  source: "org" | "user" = "user"
): StructuredDocumentV2 {
  const current = doc.variables[key] ?? newVariable(key);
  return { ...doc, variables: { ...doc.variables, [key]: { ...current, value, source } } };
}

/** Completa solo variables vacías. Nunca pisa lo que el usuario escribió. */
export function autofillVariables(doc: StructuredDocumentV2, org: OrgAutofill): StructuredDocumentV2 {
  let next = ensureVariables(doc);
  const fill = (key: string, value: string | undefined) => {
    const clean = value?.trim();
    if (clean && !next.variables[key]?.value) next = setVariable(next, key, clean, "org");
  };
  fill("empresa", org.organizationName);
  fill("razonSocial", org.legalName);
  fill("rut", org.rut);
  const centers = (org.workCenters ?? []).filter((center) => center.name.trim());
  if (centers.length === 1) {
    fill("centroTrabajo", centers[0].name);
    fill("direccion", centers[0].address);
  }
  return next;
}
