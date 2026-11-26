import {
  LuHardDriveDownload,
  LuUsersRound,
  LuFileCheck,
  LuChartNoAxesCombined,
  LuBuilding2,
  LuCalendarDays,
} from "react-icons/lu";

import type { CardData } from "@/app/components/shared/InfoCardsSection";

const infoCardsData: CardData[] = [
  {
    title: "Programa centralizado",
    description:
      "El plan deja de vivir en archivos sueltos; todo el programa del período está en un solo lugar y es descargable en PDF.",
    icon: LuHardDriveDownload,
  },
  {
    title: "Responsables definidos",
    description:
      "Cada actividad tiene una persona a cargo que puede modificar su nivel de avance y subir evidencias.",
    icon: LuUsersRound,
  },
  {
    title: "Avance visible",
    description:
      "La empresa ve qué está en curso, quién lo tiene a cargo y cómo avanza cada actividad. Todos los usuarios de la empresa pueden visualizar esa información.",
    icon: LuChartNoAxesCombined,
  },
  {
    title: "Cierre con evidencia",
    description:
    "Cada actividad se da por terminada con un respaldo que queda guardado junto a ella. Las evidencias pueden ser documentos e imágenes.",
    icon: LuFileCheck,
  },
  {
    title: "Adaptable a tu empresa",
    description:
      "Usa las categorías iniciales como punto de partida y crea las tuyas. Esas categorías solo serán visibles para los usuarios de tu empresa.",
    icon: LuBuilding2,
  },
  {
    title: "Plan anual dinámico",
    description:
      "El plan en curso no se congela; si aparecen tareas nuevas, puedes agregarlas sin esperar al período siguiente.",
    icon: LuCalendarDays,
  },
];

export default infoCardsData;
