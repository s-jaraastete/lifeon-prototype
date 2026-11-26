import type { WorkFlowCardProps } from '../../components/WorkFlowCard'


const workFlowCardsData: WorkFlowCardProps[] = [
  {
    id: "1",
    title: "Elaboración",
    description:
      "Crea el documento en LifeOn o sube un Word o importa un PDF existente.",
  },
  {
    id: "2",
    title: "Envío a revisión",
    description:
      "Cuando las secciones obligatorias se han redactado por el elaborador, el documento se envía a revisión.",
  },
  {
    id: "3",
    title: "Revisión y aprobación",
    description:
      "Un revisor aprueba o rechaza el documento. Si se rechaza, explicar el motivo es obligatorio y quien elabora corrige y lo envía de nuevo a revisión.",
  },
  {
    id: "4",
    title: "Vigencia",
    description:
      "El documento aprobado pasa a vigente: es la versión oficial y la única que se puede descargar.",
  },
  {
    id: "5",
    title: "Nueva versión",
    description:
      "Si hay que actualizarlo, por una normativa nueva o una mejora del proceso, se abre una nueva versión en borrador, posterior a su aprobación y puesta en vigencia, la versión anterior queda archivada.",
  },
  {
    id: "6",
    title: "Historial",
    description:
      "Cada documento vigente conserva su versión y fecha de publicación y su respectivo historial de cambios.",
  },
]

export default workFlowCardsData;