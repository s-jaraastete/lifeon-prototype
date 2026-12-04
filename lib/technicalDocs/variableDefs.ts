import type { DocVariable, FieldKind } from "@/types/technicalDocs";

export interface VariableDef {
  label: string;
  /** Textos de campo (sin corchetes, en mayúsculas y sin tildes) que representan esta variable. */
  hints: string[];
  options?: string[];
}

/** Variables reutilizables: se definen una vez y actualizan todas sus apariciones. */
export const VARIABLE_DEFS: Record<string, VariableDef> = {
  empresa: { label: "Nombre de la empresa", hints: ["NOMBRE DE LA EMPRESA"] },
  razonSocial: { label: "Razón social", hints: ["RAZON SOCIAL"] },
  rut: { label: "RUT de la empresa", hints: ["XX.XXX.XXX-X"] },
  centroTrabajo: {
    label: "Centro de trabajo",
    hints: [
      "NOMBRE DEL CENTRO DE TRABAJO",
      "AREA, INSTALACION O FAENA",
      "INSTALACION, FAENA O SUCURSAL",
      "LUGAR / AREA / FAENA",
    ],
  },
  direccion: { label: "Dirección del centro de trabajo", hints: ["DIRECCION"] },
  tarea: { label: "Nombre de la tarea", hints: ["NOMBRE DE LA TAREA"] },
  equipoActividad: { label: "Equipo o actividad", hints: ["NOMBRE DEL EQUIPO / ACTIVIDAD"] },
  organismoAdministrador: {
    label: "Organismo administrador del seguro",
    hints: [],
    options: ["ACHS", "IST", "MUTUAL"],
  },
};

export function normalizeHint(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase();
}

export function variableKeyFor(field: {
  kind: FieldKind;
  hint: string;
  variable?: string;
  options?: string[];
}): string | null {
  if (field.variable && VARIABLE_DEFS[field.variable]) return field.variable;
  if (field.kind === "choice" && field.options?.includes("ACHS")) return "organismoAdministrador";
  const hint = normalizeHint(field.hint);
  for (const [key, def] of Object.entries(VARIABLE_DEFS)) {
    if (def.hints.includes(hint)) return key;
  }
  return null;
}

export function newVariable(key: string): DocVariable {
  const def = VARIABLE_DEFS[key];
  return { label: def?.label ?? key, value: "", ...(def?.options ? { options: def.options } : {}) };
}
