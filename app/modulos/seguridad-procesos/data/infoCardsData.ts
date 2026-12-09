import {
  LuLayoutTemplate,
  LuLayers,
  LuUsersRound,
  LuChartNoAxesCombined,
  LuChartBar,
  LuSlidersHorizontal,
} from "react-icons/lu";

import type { CardData } from "@/app/components/shared/InfoCardsSection";

const infoCardsData: CardData[] = [
  {
    title: "Plantilla base incluida",
    description:
      "Comienza con una plantilla que ya trae las actividades de los 20 elementos, ordenadas por pilar y por fase.",
    icon: LuLayoutTemplate,
  },
  {
    title: "Cuatro pilares",
    description:
      "Liderazgo, identificación y evaluación de riesgos, gestión de riesgos, y revisión y mejora: cada elemento está en su pilar.",
    icon: LuLayers,
  },
  {
    title: "Responsables y fechas",
    description:
      "Cada actividad tiene una persona a cargo y un plazo de inicio y término.",
    icon: LuUsersRound,
  },
  {
    title: "Avance real vs. planificado",
    description:
      "La Curva S compara lo realizado con lo planificado y muestra si la implementación está al día o atrasada.",
    icon: LuChartNoAxesCombined,
  },
  {
    title: "Avance por elemento",
    description:
      "Revisa qué elementos van al día y cuáles necesitan atención, con la diferencia entre lo real y lo planificado.",
    icon: LuChartBar,
  },
  {
    title: "Adaptable a tu operación",
    description:
      "Agrega o quita actividades según la realidad de tu empresa, sin perder la estructura de los 20 elementos.",
    icon: LuSlidersHorizontal,
  },
];

export default infoCardsData;
