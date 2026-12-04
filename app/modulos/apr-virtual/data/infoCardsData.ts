import {
  LuTextSearch,
  LuHardHat,
  LuPenLine,
  LuMessageCircleMore,
  LuBlocks,
  LuUsersRound,
} from "react-icons/lu";

import type { CardData } from "@/app/components/shared/InfoCardsSection";

const infoCardsData: CardData[] = [
  {
    title: "Respuestas rápidas y con contexto",
    description:
      "A diferencia de una IA genérica, está entrenado específicamente en salud y seguridad ocupacional y normativa chilena, aumentando la precisión de las respuestas.",
    icon: LuTextSearch,
  },
  {
    title: "Criterio de especialistas",
    description:
      "Además de la normativa, incorpora las interpretaciones de nuestros especialistas, para que sepas no solo qué dice la norma, sino también cómo aplicarla en la práctica.",
    icon: LuHardHat,
  },
  {
    title: "Apoyo para redactar",
    description:
      "Te ayuda a redactar mejores textos y a tomar mejores decisiones al preparar documentos y materiales de prevención.",
    icon: LuPenLine,
  },
  {
    title: "Orientación en cada paso",
    description:
      "Está presente en los distintos módulos y te acompaña en el punto exacto del flujo donde te encuentras, respondiendo dudas sobre esa etapa.",
    icon: LuMessageCircleMore,
  },
  {
    title: "En el chat o dentro de cada módulo",
    description:
      "Consúltalo como un asistente conversacional o directamente dentro de los módulos de LifeOn, según dónde lo necesites.",
    icon: LuBlocks,
  },
  {
    title: "Para todo el equipo",
    description:
      "Apoya el trabajo diario de prevencionistas, supervisores y demás integrantes de la organización que usan la plataforma.",
    icon: LuUsersRound,
  },
];

export default infoCardsData;