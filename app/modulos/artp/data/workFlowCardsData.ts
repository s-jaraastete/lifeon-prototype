import type { WorkFlowCardProps } from '../../components/WorkFlowCard'


const workFlowCardsData: WorkFlowCardProps[] = [
  {
    id: "1",
    title: "Selección de la tarea",
    description: "El responsable elige la tarea desde la Matriz IPER o registra una nueva, y completa los antecedentes del trabajo: fecha, horario, lugar y área."
  },
  {
    id: "2",
    title: "Análisis paso a paso",
    description: "Se describen los pasos significativos de la tarea con sus eventos no deseados, los controles que los gestionan y sus preguntas clave."
  },
  {
    id: "3",
    title: "Participantes y firmas",
    description: "Se asignan el supervisor y los trabajadores que ejecutarán la tarea, y el documento se envía a firma."
  },
  {
    id: "4",
    title: "Publicación",
    description: "Con todas las firmas, el ARTP queda vigente y disponible en PDF."
  },
  {
    id: "5",
    title: "Ejecución de la tarea",
    description: "Antes de comenzar, el equipo verifica las condiciones y los controles críticos, y registra su toma de conocimiento."
  }
]

export default workFlowCardsData;
