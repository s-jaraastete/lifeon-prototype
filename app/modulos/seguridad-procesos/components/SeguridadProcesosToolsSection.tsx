import { SeguridadProcesosIcon } from "@/app/components/shared/baseModules";
import ModuleToolsSection, { type ToolStep } from "../../components/ModuleToolsSection";
import ModuleVisualPlaceholder from "../../components/ModuleVisualPlaceholder";

const tools: ToolStep[] = [
  {
    title: "Carga la plantilla base",
    description:
      "Obtén las actividades de los 20 elementos en un solo paso, ordenadas por pilar y por fase, listas para planificar.",
  },
  {
    title: "Planifica cada actividad",
    description:
      "Define la fecha de inicio, la fecha de término y el responsable de cada actividad, y actualiza su avance a medida que se cumple.",
  },
  {
    title: "Sigue la Curva S",
    description:
      "Compara el avance real acumulado con el planificado y detecta a tiempo si la implementación se está atrasando.",
  },
  {
    title: "Revisa el avance por elemento",
    description:
      "Identifica qué elementos van al día y cuáles necesitan atención, con la diferencia entre lo real y lo planificado.",
  },
  {
    title: "Analiza el avance a cualquier fecha",
    description:
      "Elige una fecha de análisis y revisa cómo estaba la implementación en ese momento.",
  },
];

const SeguridadProcesosToolsSection = () => (
  <ModuleToolsSection
    title={<>Explora las <span className="text-secondary">principales herramientas</span> del módulo Seguridad de Procesos</>}
    description="Cada funcionalidad está pensada para que la implementación avance según lo planificado: actividades claras, responsables definidos y un avance siempre visible."
    tools={tools}
    placeholder={<ModuleVisualPlaceholder icon={<SeguridadProcesosIcon box="w-24 h-24 rounded-3xl" iconSize={44} />} />}
  />
);

export default SeguridadProcesosToolsSection;
