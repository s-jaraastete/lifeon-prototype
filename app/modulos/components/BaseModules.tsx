'use client'

import CardSlider from '@/app/components/shared/CardSlider';
import { AprIcon, DocumentacionIcon, MiperIcon, PlanificacionIcon } from '@/app/components/shared/baseModules';
import ModuleCard from './ModuleCard';
import Reveal from '@/app/components/landing/Reveal';

export const CardData = [
  {
    icon: <MiperIcon box="w-12 h-12" iconSize={24} />,
    title: "Matriz MIPER",
    description: "Identifica, evalúa y controla los riesgos mediante matrices digitales, trazables y alineadas al DS 44.",
    details: [
      "Gestiona peligros, riesgos y medidas de control.",
      "Estandariza los criterios de evaluación.",
      "Mantén tus matrices siempre actualizadas.",
      "Facilita los procesos de revisión y aprobación.",
      "Conserva un historial completo de cada cambio.",
    ],
    buttonLink: "/modulos/miper",
  },
  {
    icon: <PlanificacionIcon box="w-12 h-12" iconSize={24} />,
    title: "Planificación y Gestión Preventiva",
    description: "Planifica las actividades de seguridad, asigna responsables y haz seguimiento del cumplimiento.",
    details: [
      "Programa actividades, inspecciones y compromisos.",
      "Asigna responsables y fechas de cumplimiento.",
      "Controla estados, avances y vencimientos.",
      "Mantén el plan preventivo actualizado.",
      "Da seguimiento a la gestión de la organización.",
    ],
    buttonLink: "/modulos/planificacion-gestion-preventiva",
  },
  {
    icon: <DocumentacionIcon box="w-12 h-12" iconSize={24} />,
    title: "Documentación Técnica",
    description: "Mantén tu documentación técnica organizada, vigente y disponible.",
    details: [
      "Centraliza documentos y registros preventivos.",
      "Mantén disponible la evidencia de tu gestión.",
      "Conserva la documentación vigente y ordenada.",
      "Facilita la consulta de los antecedentes preventivos.",
    ],
    buttonLink: "/modulos/documentacion-tecnica",
  },
  {
    icon: <AprIcon box="w-12 h-12" iconSize={24} />,
    title: "APR Virtual",
    titleChip: "IA",
    description: "Entrega orientación preventiva inmediata mediante un asistente inteligente que agiliza las tareas diarias.",
    details: [
      "Resuelve consultas preventivas de manera rápida.",
      "Facilita el acceso a normativa y procedimientos.",
      "Apoya la elaboración de contenidos y documentos.",
      "Entrega orientación según las necesidades del usuario.",
      "Reduce los tiempos de búsqueda y respuesta.",
    ],
    buttonLink: "/modulos/apr-virtual",
  },
];

const BaseModules = () => {
  return (
    <section className="w-full py-10 px-4 xl:px-0">
      <div className="max-w-325 mx-auto">
        <Reveal>
          <div className="flex flex-col items-center justify-center gap-2.5">
            <h2 className="text-3xl lg:text-[40px] font-semibold text-base-black text-center">
              Módulos base esenciales
            </h2>
          </div>
        </Reveal>
        
        <Reveal delay={120}>
          <CardSlider
            cardData={CardData}
            CardComponent={ModuleCard}
          />
        </Reveal>
      </div>
    </section>
  )
};

export default BaseModules;
