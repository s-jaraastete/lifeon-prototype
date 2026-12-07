/**
 * Flujo de aprobación de la Matriz IPER. Espejo de iper_matrix_transition() (migración 20261017):
 * la base de datos es la autoridad; esto decide qué botones mostrar y aplica el paso en modo local.
 */

export type IperWorkflowStatus =
  | "No iniciado"
  | "Borrador"
  | "En revisión"
  | "Observada"
  | "En aprobación"
  | "Rechazada"
  | "Vigente"
  | "Vencida"
  | "En actualización";

export type IperWorkflowAction =
  | "enviar_revision"
  | "observar"
  | "revocar_observacion"
  | "enviar_aprobacion"
  | "revocar_envio_aprobacion"
  | "aprobar"
  | "rechazar"
  | "revocar_rechazo"
  | "solicitar_actualizacion"
  | "revocar_actualizacion";

export interface IperWorkflowRoles {
  elaborar: boolean;
  revisar: boolean;
  aprobar: boolean;
}

export const NO_IPER_ROLES: IperWorkflowRoles = { elaborar: false, revisar: false, aprobar: false };
export const ALL_IPER_ROLES: IperWorkflowRoles = { elaborar: true, revisar: true, aprobar: true };

type Permission = keyof IperWorkflowRoles | "cualquiera";

interface ActionRule {
  from: IperWorkflowStatus[];
  to: IperWorkflowStatus;
  permission: Permission;
  requiresComment?: boolean;
}

export const ACTION_RULES: Record<IperWorkflowAction, ActionRule> = {
  enviar_revision: {
    from: ["No iniciado", "Borrador", "Observada", "Rechazada", "En actualización"],
    to: "En revisión",
    permission: "elaborar",
  },
  observar: { from: ["En revisión"], to: "Observada", permission: "revisar", requiresComment: true },
  revocar_observacion: { from: ["Observada"], to: "En revisión", permission: "revisar" },
  enviar_aprobacion: { from: ["En revisión"], to: "En aprobación", permission: "revisar" },
  revocar_envio_aprobacion: { from: ["En aprobación"], to: "En revisión", permission: "revisar" },
  aprobar: { from: ["En aprobación"], to: "Vigente", permission: "aprobar" },
  rechazar: { from: ["En aprobación"], to: "Rechazada", permission: "aprobar", requiresComment: true },
  revocar_rechazo: { from: ["Rechazada"], to: "En aprobación", permission: "aprobar" },
  solicitar_actualizacion: {
    from: ["Vigente", "Vencida"],
    to: "En actualización",
    permission: "cualquiera",
    requiresComment: true,
  },
  revocar_actualizacion: { from: ["En actualización"], to: "Vigente", permission: "cualquiera" },
};

/** Botones del encabezado de la matriz, en orden (el último es el principal). */
const HEADER_ORDER: Record<IperWorkflowStatus, IperWorkflowAction[]> = {
  "No iniciado": ["enviar_revision"],
  Borrador: ["enviar_revision"],
  "En revisión": ["observar", "enviar_aprobacion"],
  Observada: ["revocar_observacion", "enviar_revision"],
  "En aprobación": ["revocar_envio_aprobacion", "rechazar", "aprobar"],
  Rechazada: ["revocar_rechazo", "enviar_revision"],
  Vigente: ["solicitar_actualizacion"],
  Vencida: ["solicitar_actualizacion"],
  "En actualización": ["revocar_actualizacion", "enviar_revision"],
};

const LEGACY_STATUS: Record<string, IperWorkflowStatus> = {
  observado: "Observada",
  "en modificación": "En actualización",
  "en modificacion": "En actualización",
  vencido: "Vencida",
  aprobada: "Vigente",
  aprobado: "Vigente",
  "en elaboración": "Borrador",
  "en elaboracion": "Borrador",
};

const ALL_STATUSES = Object.keys(HEADER_ORDER) as IperWorkflowStatus[];

/** Estado mostrado: normaliza nombres heredados y deriva "Vencida" desde la fecha de vencimiento. */
export function displayStatus(raw: string | undefined, expiresAt?: string | null, now: Date = new Date()): IperWorkflowStatus {
  const trimmed = (raw ?? "").trim();
  const status =
    ALL_STATUSES.find((s) => s.toLowerCase() === trimmed.toLowerCase()) ??
    LEGACY_STATUS[trimmed.toLowerCase()] ??
    "Borrador";
  if (status === "Vigente" && expiresAt && Date.parse(expiresAt) < now.getTime()) return "Vencida";
  return status;
}

function hasPermission(permission: Permission, roles: IperWorkflowRoles): boolean {
  if (permission === "cualquiera") return roles.elaborar || roles.revisar || roles.aprobar;
  return roles[permission];
}

export function canRun(action: IperWorkflowAction, status: IperWorkflowStatus, roles: IperWorkflowRoles): boolean {
  const rule = ACTION_RULES[action];
  return rule.from.includes(status) && hasPermission(rule.permission, roles);
}

export function headerActions(status: IperWorkflowStatus, roles: IperWorkflowRoles): IperWorkflowAction[] {
  const actions = HEADER_ORDER[status].filter((a) => canRun(a, status, roles));
  // El aprobador decide; revocar el envío es la vista de quien lo envió.
  return actions.includes("aprobar") ? actions.filter((a) => a !== "revocar_envio_aprobacion") : actions;
}

/** Contenido editable solo mientras la matriz está en manos del elaborador. */
export function isContentEditable(status: IperWorkflowStatus): boolean {
  return ["No iniciado", "Borrador", "Observada", "Rechazada", "En actualización"].includes(status);
}

export function versionLabel(status: IperWorkflowStatus, major: number, revision: number): string {
  return status === "Vigente" || status === "Vencida" || status === "En actualización" ? `V ${major}.0` : `Rev ${revision}`;
}

export interface IperWorkflowState {
  status: IperWorkflowStatus;
  versionMajor: number;
  revision: number;
  publishedAt?: string | null;
  expiresAt?: string | null;
}

/** Aplica un paso válido (modo local, sin base de datos). Devuelve null si no corresponde. */
export function applyTransition(
  state: IperWorkflowState,
  action: IperWorkflowAction,
  now: Date = new Date()
): IperWorkflowState | null {
  const rule = ACTION_RULES[action];
  if (!rule.from.includes(state.status)) return null;
  const next: IperWorkflowState = { ...state, status: rule.to };
  if (action === "enviar_revision") {
    if (state.status === "Observada" || state.status === "Rechazada") next.revision = state.revision + 1;
    else if (state.status === "En actualización") next.revision = 1;
  }
  if (action === "aprobar") {
    const expires = new Date(now);
    expires.setFullYear(expires.getFullYear() + 1);
    next.versionMajor = state.versionMajor + 1;
    next.revision = 0;
    next.publishedAt = now.toISOString();
    next.expiresAt = expires.toISOString();
  }
  return next;
}

export type ExpiryTone = "neutral" | "warning" | "danger";
const EXPIRY_WARNING_DAYS = 30;

export function expiryInfo(
  status: IperWorkflowStatus,
  expiresAt: string | null | undefined,
  now: Date = new Date()
): { label: string; tone: ExpiryTone } {
  if (!expiresAt || !["Vigente", "Vencida", "En actualización"].includes(status)) {
    return { label: "Vencimiento: No publicada aún", tone: "neutral" };
  }
  const days = Math.ceil((Date.parse(expiresAt) - now.getTime()) / 86400000);
  if (days < 0) return { label: `Venció hace ${-days} ${-days === 1 ? "día" : "días"}`, tone: "danger" };
  if (days === 0) return { label: "Vence hoy", tone: "danger" };
  return { label: `Vence en ${days} ${days === 1 ? "día" : "días"}`, tone: days <= EXPIRY_WARNING_DAYS ? "warning" : "neutral" };
}

export function workflowErrorMessage(code: string | undefined): string {
  switch (code) {
    case "sin_permiso":
      return "No tienes el rol necesario para este paso del flujo.";
    case "estado_invalido":
      return "La matriz cambió de estado. Actualiza la página e inténtalo de nuevo.";
    case "comentario_requerido":
      return "Debes ingresar un comentario.";
    case "no_encontrada":
      return "La matriz no existe o aún no se guarda en la base de datos.";
    case "subida":
      return "No pudimos subir los archivos adjuntos. Revisa tu conexión e inténtalo de nuevo.";
    case "no_migrado":
      return "El flujo de aprobación aún no está habilitado en la base de datos (falta aplicar la migración).";
    default:
      return "No pudimos completar la acción. Por favor vuelve a intentarlo.";
  }
}
