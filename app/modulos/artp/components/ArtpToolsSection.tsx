import { ArtpIcon } from "@/app/components/shared/baseModules";
import ModuleToolsSection, { type ToolStep } from "../../components/ModuleToolsSection";
import ModuleVisualPlaceholder from "../../components/ModuleVisualPlaceholder";

const tools: ToolStep[] = [
  {
    title: "Crea el ARTP desde tu Matriz IPER",
    description:
      "Elige una tarea de la Matriz IPER y el análisis comienza con su información. Si la tarea aún no existe, puedes registrarla en el momento.",
  },
  {
    title: "Describe cada paso significativo",
    description:
      "Para cada paso registra el evento no deseado, el control que lo gestiona y una pregunta clave para verificarlo en terreno.",
  },
  {
    title: "Solicita las firmas del equipo",
    description:
      "Envía el documento a firma del supervisor y de los trabajadores participantes, y revisa en todo momento cuántas firmas faltan.",
  },
  {
    title: "Publica el ARTP vigente",
    description:
      "Con todas las firmas, el ARTP queda vigente y disponible en PDF. Si la tarea cambia, crea una nueva versión del documento.",
  },
  {
    title: "Verifica antes de ejecutar",
    description:
      "Al iniciar la tarea, el equipo confirma que el entorno, las personas y los equipos son los planificados, y revisa los controles críticos.",
  },
];

const ArtpToolsSection = () => (
  <ModuleToolsSection
    title={<>Explora las <span className="text-secondary">principales herramientas</span> del módulo ARTP</>}
    description="Cada funcionalidad está pensada para que la tarea comience segura: riesgos analizados, controles definidos y un equipo que firma lo que va a ejecutar."
    tools={tools}
    placeholder={<ModuleVisualPlaceholder icon={<ArtpIcon box="w-24 h-24 rounded-3xl" iconSize={44} />} />}
  />
);

export default ArtpToolsSection;
