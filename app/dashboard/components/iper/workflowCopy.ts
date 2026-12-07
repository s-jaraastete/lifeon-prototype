import type { IperWorkflowAction, IperWorkflowStatus } from "@/lib/iper/workflow";
import type { ButtonTone } from "../shared/ui";

/** Texto del ítem en el menú de acciones. */
export const MENU_LABEL: Record<IperWorkflowAction, string> = {
  enviar_revision: "Enviar a revisión",
  observar: "Observar matriz",
  revocar_observacion: "Revocar observación",
  enviar_aprobacion: "Validar matriz para aprobación",
  revocar_envio_aprobacion: "Revocar envío a aprobación",
  aprobar: "Aprobar y publicar matriz",
  rechazar: "Rechazar matriz",
  revocar_rechazo: "Revocar rechazo",
  solicitar_actualizacion: "Solicitar actualización",
  revocar_actualizacion: "Revocar solicitud de actualización",
};

/** Botón del encabezado de la matriz. */
export const HEADER_BUTTON: Record<IperWorkflowAction, { label: string; tone: ButtonTone; check?: boolean }> = {
  enviar_revision: { label: "Enviar a revisión", tone: "teal" },
  observar: { label: "Observar", tone: "outline" },
  revocar_observacion: { label: "Revocar observación", tone: "outline" },
  enviar_aprobacion: { label: "Enviar a aprobación", tone: "success", check: true },
  revocar_envio_aprobacion: { label: "Revocar envío a aprobación", tone: "outline" },
  aprobar: { label: "Aprobar", tone: "success", check: true },
  rechazar: { label: "Rechazar", tone: "outlineDanger" },
  revocar_rechazo: { label: "Revocar rechazo", tone: "outline" },
  solicitar_actualizacion: { label: "Solicitar actualización", tone: "teal" },
  revocar_actualizacion: { label: "Revocar solicitud de actualización", tone: "outline" },
};

/** Confirmación simple para los pasos sin comentario. */
export const CONFIRM_COPY: Partial<Record<IperWorkflowAction, { title: string; description: string; confirmLabel: string }>> = {
  enviar_revision: {
    title: "¿Enviar matriz a revisión?",
    description: 'La matriz cambiará al estado "En revisión". Mientras esté en revisión no podrás realizar modificaciones.',
    confirmLabel: "Enviar a revisión",
  },
  enviar_aprobacion: {
    title: "¿Enviar matriz a aprobación?",
    description: "Una vez enviada, no podrás editar el contenido de la matriz hasta que el aprobador emita su resolución.",
    confirmLabel: "Enviar a aprobación",
  },
  revocar_envio_aprobacion: {
    title: "¿Revocar el envío a aprobación?",
    description: 'La matriz saldrá del estado "En aprobación" y volverá a estar "En revisión".',
    confirmLabel: "Revocar envío",
  },
  revocar_observacion: {
    title: "¿Revocar matriz observada?",
    description:
      'Se anularán las observaciones registradas y la matriz volverá al estado "En revisión" para continuar con el flujo de evaluación.',
    confirmLabel: "Revocar observación",
  },
  revocar_actualizacion: {
    title: "¿Revocar actualización?",
    description: "Se cancelará la solicitud de actualización y la matriz retornará a su estado previo.",
    confirmLabel: "Revocar actualización",
  },
  aprobar: {
    title: "¿Aprobar y publicar?",
    description:
      "Esta acción publicará formalmente la matriz como documento oficial vigente para la organización. La versión anterior pasará al histórico y no podrá modificarse.",
    confirmLabel: "Aprobar y publicar",
  },
  revocar_rechazo: {
    title: "¿Revocar rechazo?",
    description: 'La matriz volverá al estado "En aprobación" para una nueva resolución.',
    confirmLabel: "Revocar rechazo",
  },
};

export type CommentAction = "observar" | "rechazar" | "solicitar_actualizacion";

export const COMMENT_COPY: Record<
  CommentAction,
  { title: string; intro: string; field: string; placeholder: string; files: string; submit: string }
> = {
  observar: {
    title: "Observaciones generales de la matriz observada",
    intro: "Por favor, detalle los hallazgos o correcciones necesarias para que el elaborador de la matriz pueda ajustarla.",
    field: "Detalle de observaciones",
    placeholder: "Describa aquí los puntos a corregir...",
    files: "Evidencia de respaldo (Opcional)",
    submit: "Enviar observación",
  },
  rechazar: {
    title: "Motivo de la matriz rechazada",
    intro: "Por favor, detalle el motivo del rechazo de la matriz.",
    field: "Motivo del rechazo",
    placeholder: "Escriba aquí el motivo del rechazo...",
    files: "Evidencia de respaldo (Opcional)",
    submit: "Confirmar rechazo",
  },
  solicitar_actualizacion: {
    title: "Solicitud de actualización de la matriz",
    intro: "Por favor, detalle el motivo y directrices de la actualización.",
    field: "Motivo y directrices de la actualización",
    placeholder: "Escriba aquí el motivo y las directrices de la actualización...",
    files: "Adjuntar archivos (Opcional)",
    submit: "Enviar solicitud",
  },
};

export function isCommentAction(action: IperWorkflowAction): action is CommentAction {
  return action === "observar" || action === "rechazar" || action === "solicitar_actualizacion";
}

/** Estado que se consulta con "Ver observaciones", "Ver motivo del rechazo" o "Ver solicitud". */
export const VIEWABLE_COMMENT: Partial<Record<IperWorkflowStatus, { action: CommentAction; menuLabel: string }>> = {
  Observada: { action: "observar", menuLabel: "Ver observaciones" },
  Rechazada: { action: "rechazar", menuLabel: "Ver motivo del rechazo" },
  "En actualización": { action: "solicitar_actualizacion", menuLabel: "Ver solicitud de modificación" },
};

export const SUCCESS_TOAST: Record<IperWorkflowAction, string> = {
  enviar_revision: "Matriz enviada a revisión",
  observar: "Observación enviada al elaborador",
  revocar_observacion: "Observación revocada; la matriz volvió a revisión",
  enviar_aprobacion: "Matriz enviada a aprobación",
  revocar_envio_aprobacion: "Envío a aprobación revocado",
  aprobar: "Matriz aprobada y publicada",
  rechazar: "Matriz rechazada",
  revocar_rechazo: "Rechazo revocado; la matriz volvió a aprobación",
  solicitar_actualizacion: "Solicitud de actualización enviada",
  revocar_actualizacion: "Solicitud de actualización revocada",
};

/** Texto de la columna "Acción" del historial. */
export const HISTORY_ACTION: Record<IperWorkflowAction | "crear" | "registros" | "vencimiento", string> = {
  crear: "Creación matriz",
  registros: "Ingreso de registros",
  enviar_revision: "Envío a revisión",
  observar: "Observaciones registradas",
  revocar_observacion: "Revocación de observaciones",
  enviar_aprobacion: "Envío a aprobación",
  revocar_envio_aprobacion: "Revocación de envío a aprobación",
  aprobar: "Aprobación y publicación",
  rechazar: "Rechazo de la matriz",
  revocar_rechazo: "Revocación del rechazo",
  solicitar_actualizacion: "Solicitud de actualización",
  revocar_actualizacion: "Revocación de solicitud de actualización",
  vencimiento: "Vencimiento de vigencia",
};

export const EVIDENCE_EXTENSIONS = ["xlsx", "xls", "docx", "pdf", "ppt", "pptx", "png", "jpg", "jpeg", "mp4"];
export const EVIDENCE_MAX_BYTES = 30 * 1024 * 1024;
