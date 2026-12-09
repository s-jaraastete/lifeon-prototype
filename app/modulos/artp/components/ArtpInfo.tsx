import { LuCheck } from "react-icons/lu";

import Reveal from "@/app/components/landing/Reveal";
import { ArtpIcon } from "@/app/components/shared/baseModules";
import ModuleVisualPlaceholder from "../../components/ModuleVisualPlaceholder";

const ArtpInfo = () => {
  const listItems = [
    "Tarea vinculada a tu Matriz IPER",
    "Antecedentes del trabajo: fecha, horario, lugar y área",
    "Gestión de cambios respecto de lo planificado",
    "Pasos significativos con sus controles",
    "Supervisor y trabajadores participantes",
    "Revisión final antes de solicitar las firmas",
  ];

  return (
    <section className="w-full py-18 px-4 xl:px-0">
      <div className="max-w-325 mx-auto flex flex-col lg:flex-row items-center gap-10">
        <div className="flex flex-col items-center lg:items-start justify-center gap-5.5 text-center lg:text-left w-full lg:w-1/2">
          <Reveal>
            <h2 className="text-[30px] lg:text-5xl font-semibold text-base-black leading-tight">
              <span className="text-secondary">Crea tu ARTP</span> en seis pasos guiados
            </h2>
          </Reveal>
          <Reveal delay={100}>
            <p className="lg:text-lg text-primary-text">
              Un asistente te acompaña en cada etapa del análisis: la tarea, los antecedentes del trabajo, la gestión de cambios, el paso a paso, los participantes y una revisión final antes de enviarlo a firma.
            </p>
          </Reveal>
          <ul className="mt-2.5 flex flex-col gap-4 text-left w-full">
            {listItems.map((item, index) => (
              <li key={index} className="flex items-start gap-2 lg:text-lg text-primary-text">
                <Reveal delay={index * 100}>
                  <span className="flex items-start gap-2">
                    <LuCheck className="w-5 h-5 mt-1 shrink-0 text-primary" />
                    <span>{item}</span>
                  </span>
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
        <div className="w-full lg:w-1/2 h-80 lg:h-145 relative">
          <ModuleVisualPlaceholder icon={<ArtpIcon box="w-24 h-24 rounded-3xl" iconSize={44} />} />
        </div>
      </div>
    </section>
  );
};

export default ArtpInfo;
