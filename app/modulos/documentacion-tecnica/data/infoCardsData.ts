import {
  LuUsersRound,
  LuListChecks,
  LuCircleCheck,
  LuNotepadTextDashed,
  LuRefreshCcw,
  LuCircleAlert,
} from "react-icons/lu";

import type { CardData } from "@/app/components/shared/InfoCardsSection";

const infoCardsData: CardData[] = [
  {
    title: "Una sola versión para todos",
    description:
      "El equipo visualiza la versión vigente de cada documento, sin copias sueltas ni versiones duplicadas.",
    icon: LuCircleCheck,
  },
  {
    title: "Plantillas base",
    description:
      "Cada tipo de documento trae sus propias secciones bajo una estructura definida.",
    icon: LuNotepadTextDashed,
  },
  {
    title: "Responsables claros",
    description:
      "Queda registrado quién creó, quién revisó y quién aprobó cada documento.",
    icon: LuUsersRound,
  },
  {
    title: "Historial completo",
    description:
      "Cada cambio queda guardado con la fecha, la persona y el motivo, incluso cuando un documento se archiva.",
    icon: LuListChecks,
  },
  {
    title: "Versiones controladas",
    description:
      "Un documento vigente no se reescribe por encima: cada cambio genera una nueva versión y la anterior queda archivada.",
    icon: LuRefreshCcw,
  },
  {
    title: "Avisos oportunos",
    description:
      "Recibe alertas cuando un documento está por vencer o cuando una revisión está pendiente.",
    icon: LuCircleAlert,
  },
];

export default infoCardsData;