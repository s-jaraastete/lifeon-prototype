import {
  LuArrowRight,
  LuCircleAlert,
  LuCircleCheck,
  LuCircleX,
  LuCloudDownload,
  LuHistory,
  LuLink,
  LuMessageSquareText,
  LuPencil,
  LuRefreshCw,
  LuSend,
  LuTrash2,
} from "react-icons/lu";
import { canRun, isContentEditable, type IperWorkflowAction, type IperWorkflowRoles, type IperWorkflowStatus } from "@/lib/iper/workflow";
import type { MenuItem } from "../shared/ui";
import { MENU_LABEL, VIEWABLE_COMMENT } from "./workflowCopy";

export interface MatrixMenuHandlers {
  open: () => void;
  edit: () => void;
  exportXlsx: () => void;
  history: () => void;
  copyLink: () => void;
  remove: () => void;
  run: (action: IperWorkflowAction) => void;
  viewComment: () => void;
}

const ACTION_ICON: Record<IperWorkflowAction, MenuItem["icon"]> = {
  enviar_revision: <LuSend />,
  observar: <LuCircleAlert />,
  revocar_observacion: <LuCircleX />,
  enviar_aprobacion: <LuCircleCheck />,
  revocar_envio_aprobacion: <LuCircleX />,
  aprobar: <LuCircleCheck />,
  rechazar: <LuCircleX />,
  revocar_rechazo: <LuCircleX />,
  solicitar_actualizacion: <LuRefreshCw />,
  revocar_actualizacion: <LuCircleX />,
};

/** Orden de los pasos del flujo en el menú de cada estado (según Figma). */
const MENU_ACTIONS: Record<IperWorkflowStatus, IperWorkflowAction[]> = {
  "No iniciado": ["enviar_revision"],
  Borrador: ["enviar_revision"],
  "En revisión": ["enviar_aprobacion", "observar"],
  Observada: ["revocar_observacion", "enviar_revision"],
  "En aprobación": ["aprobar", "rechazar", "revocar_envio_aprobacion"],
  Rechazada: ["revocar_rechazo", "enviar_revision"],
  Vigente: ["solicitar_actualizacion"],
  Vencida: ["solicitar_actualizacion"],
  "En actualización": ["revocar_actualizacion", "enviar_revision"],
};

const DRAFT_EXPORT: IperWorkflowStatus[] = ["No iniciado", "Borrador", "En revisión", "En aprobación"];

export function buildMatrixMenu(status: IperWorkflowStatus, roles: IperWorkflowRoles, h: MatrixMenuHandlers): MenuItem[] {
  const items: MenuItem[] = [{ label: "Ir a la matriz", icon: <LuArrowRight />, onClick: h.open }];
  const viewable = VIEWABLE_COMMENT[status];
  if (viewable) items.push({ label: viewable.menuLabel, icon: <LuMessageSquareText />, onClick: h.viewComment });

  const workflow = MENU_ACTIONS[status].filter((a) => canRun(a, status, roles));
  // Los pasos del elaborador van después de "Editar datos", como en el diseño.
  const beforeEdit = workflow.filter((a) => a !== "enviar_revision");
  for (const a of beforeEdit) items.push({ label: MENU_LABEL[a], icon: ACTION_ICON[a], onClick: () => h.run(a) });
  if (isContentEditable(status)) items.push({ label: "Editar datos matriz", icon: <LuPencil />, onClick: h.edit });
  if (workflow.includes("enviar_revision")) {
    items.push({ label: MENU_LABEL.enviar_revision, icon: ACTION_ICON.enviar_revision, onClick: () => h.run("enviar_revision") });
  }

  items.push(
    {
      label: DRAFT_EXPORT.includes(status) ? "Exportar borrador en XLSX" : "Exportar en XLSX",
      icon: <LuCloudDownload />,
      onClick: h.exportXlsx,
    },
    { label: "Historial de versiones", icon: <LuHistory />, onClick: h.history },
    { label: "Copiar enlace", icon: <LuLink />, onClick: h.copyLink },
    { label: "Eliminar", icon: <LuTrash2 />, onClick: h.remove, danger: true }
  );
  return items;
}
