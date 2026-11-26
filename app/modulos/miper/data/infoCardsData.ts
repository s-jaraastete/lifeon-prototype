import {
  LuUsersRound,
  LuListChecks,
  LuFileCheck,
  LuSearch,
  LuCopy,
  LuRefreshCcw,
} from "react-icons/lu";

import type { CardData } from "@/app/components/shared/InfoCardsSection";

const infoCardsData: CardData[] = [
  {
    title: "Sin planillas duplicadas",
    description:
      "Administra todas tus matrices IPER en un solo registro, sin versiones perdidas ni archivos repartidos por correo.",
    icon: LuCopy,
  },
  {
    title: "Trabajo en equipo sobre la misma matriz",
    description:
      "Prevencionistas, supervisores y responsables de área consultan y actualizan el mismo proceso, con información siempre actualizada.",
    icon: LuUsersRound,
  },
  {
    title: "Historial completo de cambios",
    description:
      "Cada edición guarda quién la hizo, cuándo y qué se modificó, junto con las evidencias de cada registro.",
    icon: LuListChecks,
  },
  {
    title: "Apoyo para auditorías y DS44",
    description:
      "Mantiene una estructura consistente que facilita revisiones internas, fiscalizaciones y procesos de auditoría.",
    icon: LuFileCheck,
  },
  {
    title: "Actualización sin fricción",
    description:
      "Cuando cambia un proceso o aparece un nuevo riesgo, actualizas la matriz directo en la plataforma, sin rehacer planillas.",
    icon: LuRefreshCcw,
  },
  {
    title: "Estado de riesgos siempre visible",
    description:
      "Revisa qué riesgos requieren acción prioritaria y qué medidas ya fueron implementadas, sin cruzar archivos a mano.",
    icon: LuSearch,
  },
];

export default infoCardsData;
