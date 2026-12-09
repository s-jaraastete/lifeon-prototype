import type { WorkFlowCardProps } from '../../components/WorkFlowCard'


const workFlowCardsData: WorkFlowCardProps[] = [
  {
    id: "1",
    title: "Inicio de la implementación",
    description: "El administrador carga la plantilla base con las actividades de los 20 elementos de seguridad de procesos."
  },
  {
    id: "2",
    title: "Ajuste a tu operación",
    description: "Se agregan o quitan actividades según la realidad y las prioridades de la empresa."
  },
  {
    id: "3",
    title: "Planificación de actividades",
    description: "Cada actividad recibe una persona responsable y sus fechas de inicio y término."
  },
  {
    id: "4",
    title: "Seguimiento del avance",
    description: "Los responsables actualizan el avance de sus actividades y la Curva S muestra el estado real frente a lo planificado."
  },
  {
    id: "5",
    title: "Revisión por elemento",
    description: "Se analiza el avance de cada elemento para decidir dónde enfocar los esfuerzos de la implementación."
  }
]

export default workFlowCardsData;
