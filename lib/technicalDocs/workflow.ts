import type { DocumentStatus, SignatureRole } from "../../types/technicalDocs.ts";

/** Permisos de firma del usuario en el módulo (un Administrador los tiene todos). */
export interface SigningRoles {
  elaborar: boolean;
  revisar: boolean;
  aprobar: boolean;
}

export const NO_SIGNING_ROLES: SigningRoles = { elaborar: false, revisar: false, aprobar: false };

export interface SignStep {
  role: SignatureRole;
  permission: keyof SigningRoles;
  nextStatus: DocumentStatus;
  /** Texto del botón que firma esta etapa. */
  action: string;
  /** Explicación breve de lo que ocurre al firmar. */
  effect: string;
}

const STEPS: Partial<Record<DocumentStatus, SignStep>> = {
  Borrador: {
    role: "elaborado",
    permission: "elaborar",
    nextStatus: "En Revisión",
    action: "Finalizar y enviar a revisión",
    effect: "Tu firma queda en “Elaborado por” y el documento pasa a revisión.",
  },
  Observado: {
    role: "elaborado",
    permission: "elaborar",
    nextStatus: "En Revisión",
    action: "Corregido: enviar a revisión",
    effect: "Tu firma queda en “Elaborado por” y el documento vuelve a revisión.",
  },
  "En Revisión": {
    role: "revisado",
    permission: "revisar",
    nextStatus: "Revisado",
    action: "Firmar revisión",
    effect: "Tu firma queda en “Revisado por” y el documento pasa a aprobación.",
  },
  Revisado: {
    role: "aprobado",
    permission: "aprobar",
    nextStatus: "Vigente",
    action: "Aprobar y publicar",
    effect: "Tu firma queda en “Aprobado por” y el documento queda VIGENTE.",
  },
};

/** Etapa que se firma en el estado actual, o `null` si no corresponde firmar. */
export function signStep(status: DocumentStatus): SignStep | null {
  return STEPS[status] ?? null;
}

export function canSign(status: DocumentStatus, roles: SigningRoles): boolean {
  const step = signStep(status);
  return Boolean(step && roles[step.permission]);
}

/** Revisor (en revisión) o aprobador (revisado) pueden devolver el documento con una observación. */
export function canObserve(status: DocumentStatus, roles: SigningRoles): boolean {
  return (status === "En Revisión" && roles.revisar) || (status === "Revisado" && roles.aprobar);
}

/** Con el documento en revisión, revisado o vigente su contenido no se edita. */
export function isLocked(status: DocumentStatus): boolean {
  return status === "En Revisión" || status === "Revisado" || status === "Vigente";
}

export function canReopen(status: DocumentStatus, roles: SigningRoles): boolean {
  return status === "Vigente" && roles.elaborar;
}

/** Mensajes para los códigos de error de las funciones de firma del servidor. */
export function signErrorMessage(code: string | undefined, extra?: { remaining?: number; lockedUntil?: string }): string {
  switch (code) {
    case "credencial_invalida":
      return extra?.remaining !== undefined
        ? `PIN o contraseña incorrectos. Te quedan ${extra.remaining} intento${extra.remaining === 1 ? "" : "s"}.`
        : "PIN o contraseña incorrectos.";
    case "bloqueado": {
      const until = extra?.lockedUntil ? new Date(extra.lockedUntil) : null;
      const time = until && !Number.isNaN(until.getTime()) ? until.toLocaleTimeString("es-CL", { hour: "2-digit", minute: "2-digit" }) : null;
      return `Demasiados intentos fallidos. Podrás volver a firmar${time ? ` a las ${time}` : " en 15 minutos"}.`;
    }
    case "sin_pin":
      return "Aún no tienes un PIN de firma. Créalo en Mi cuenta o firma con tu contraseña.";
    case "pin_formato":
      return "El PIN debe tener entre 4 y 6 dígitos.";
    case "sin_permiso":
      return "No tienes permiso para firmar esta etapa del documento.";
    case "estado_invalido":
      return "El documento cambió de estado. Recarga para ver su situación actual.";
    case "contenido_modificado":
      return "El contenido cambió después de la firma del elaborador. Debe volver a enviarse a revisión.";
    case "sin_firma_elaborador":
      return "Falta la firma del elaborador. Usa “Observar” para devolverlo y que lo envíe de nuevo firmado.";
    case "observacion_vacia":
      return "Escribe la observación para el elaborador.";
    case "no_encontrado":
      return "No encontramos el documento.";
    case "sin_sesion":
      return "Tu sesión expiró. Vuelve a iniciar sesión.";
    case "no_migrado":
      return "La firma de documentos aún no está habilitada en el servidor (falta aplicar la migración).";
    default:
      return "No se pudo completar la firma. Inténtalo nuevamente.";
  }
}
