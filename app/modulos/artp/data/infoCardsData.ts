import {
  LuListOrdered,
  LuTable,
  LuRefreshCcw,
  LuPenLine,
  LuFileCheck,
  LuShieldCheck,
} from "react-icons/lu";

import type { CardData } from "@/app/components/shared/InfoCardsSection";

const infoCardsData: CardData[] = [
  {
    title: "Análisis paso a paso",
    description:
      "Divide la tarea en pasos significativos y registra para cada uno el evento no deseado, su control y la pregunta clave que lo verifica.",
    icon: LuListOrdered,
  },
  {
    title: "Conectado con la Matriz IPER",
    description:
      "Crea el ARTP a partir de una tarea de tu Matriz IPER y aprovecha la información que ya registraste.",
    icon: LuTable,
  },
  {
    title: "Gestión de cambios",
    description:
      "Registra qué cambió respecto de lo planificado para que el análisis refleje la condición real del trabajo.",
    icon: LuRefreshCcw,
  },
  {
    title: "Firmas del equipo",
    description:
      "El supervisor y los trabajadores firman el documento, y el seguimiento de firmas muestra quién falta.",
    icon: LuPenLine,
  },
  {
    title: "Documento vigente",
    description:
      "Con las firmas completas, el ARTP se publica como vigente y queda disponible en PDF para consulta.",
    icon: LuFileCheck,
  },
  {
    title: "Verificación antes de comenzar",
    description:
      "Antes de ejecutar, el equipo confirma las condiciones de la tarea y revisa sus controles críticos.",
    icon: LuShieldCheck,
  },
];

export default infoCardsData;
