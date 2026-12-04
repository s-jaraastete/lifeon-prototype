import { LuClipboardList, LuFileText, LuOctagonAlert, LuScrollText, LuShieldCheck } from "react-icons/lu";
import type { DocumentStatus, DocumentType } from "@/types/technicalDocs";

/** Sigla y color de cada tipo de documento, según el diseño de Figma. */
export const TYPE_STYLES: Record<DocumentType, { short: string; chip: string; icon: React.ReactNode }> = {
  RIOHS: { short: "RIOHS", chip: "bg-red-50 text-red-700 border-red-200", icon: <LuScrollText className="size-5" /> },
  PTS: { short: "PTS", chip: "bg-green-50 text-green-700 border-green-200", icon: <LuClipboardList className="size-5" /> },
  Instructivo: { short: "ITS", chip: "bg-purple-50 text-purple-700 border-purple-200", icon: <LuFileText className="size-5" /> },
  PlanEmergencia: { short: "PDE", chip: "bg-blue-50 text-blue-700 border-blue-200", icon: <LuOctagonAlert className="size-5" /> },
  PoliticaSST: { short: "PSST", chip: "bg-green-50 text-green-700 border-green-200", icon: <LuShieldCheck className="size-5" /> },
};

export const STATUS_STYLES: Record<DocumentStatus, string> = {
  Borrador: "bg-gray-100 text-gray-700 border-gray-200",
  Observado: "bg-amber-50 text-amber-800 border-amber-200",
  "En Revisión": "bg-purple-50 text-purple-700 border-purple-200",
  Revisado: "bg-blue-50 text-blue-700 border-blue-200",
  Vigente: "bg-green-50 text-green-700 border-green-200",
  Archivado: "bg-gray-100 text-gray-500 border-gray-200",
};

