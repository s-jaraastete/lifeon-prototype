import type { WorkFlowCardProps } from '../../components/WorkFlowCard'


const workFlowCardsData: WorkFlowCardProps[] = [
  {
    id: "1",
    title: "Creación del programa",
    description: "El administrador o el planificador crea el programa y carga el título y los datos generales."
  },
  {
    id: "2",
    title: "Carga de actividades con responsables y fechas",
    description: "Suma las actividades una a una, cada actividad recibe una categoría, una persona responsable, más una fecha de inicio y termino; también puedes cargar masivamente esta información con una planilla Excel."
  },
  {
    id: "3",
    title: "Seguimiento de actividad",
    description: "Los responsables informan el avance y adjuntan evidencias en cualquier momento."
  },
  {
    id: "4",
    title: "Cierre de actividad",
    description: "La actividad se da por terminada al adjuntar una evidencia final y establecer el avance al 100%."
  },
  {
    id: "5",
    title: "Preparación del próximo programa anual",
    description: "Prepara el borrador del período siguiente. Al publicarlo, el programa anterior queda archivado y disponible para consulta."
  }
]

export default workFlowCardsData;