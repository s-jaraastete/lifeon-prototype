import Image from "next/image";
import { LuCheck } from "react-icons/lu";

import Reveal from "@/app/components/landing/Reveal";

const PlanificacionInfo = () => {
  const listItems = [
    "Estructura clara y Dashboard ejecutivo ",
    "Carga masiva desde Excel ",
    "Plantilla de importación incluida ",
    "Categorías personalizables ",
    "Responsable para cada actividad ",
    "Historial del avance de actividades "
  ];

  return (
    <section className="w-full py-18 px-4 xl:px-0">
      <div className="max-w-325 mx-auto flex flex-col lg:flex-row items-center gap-10">
        <div className="flex flex-col items-center lg:items-start justify-center gap-5.5 text-center lg:text-left w-full lg:w-1/2">
          <Reveal>
            <h2 className="text-[30px] lg:text-5xl font-semibold text-base-black leading-tight">
              <span className="text-secondary">Carga tus actividades</span> desde Excel con nuestra plantilla
            </h2>
          </Reveal>
          <Reveal delay={100}>
            <p className="lg:text-lg text-primary-text">
            Crea el programa en la plataforma; objetivos y descripción. 
            Luego suma las actividades individualmente o todas con una planilla Excel. 
            LifeOn entrega la plantilla para que el archivo que subas respete el formato de la plataforma.
            </p>
          </Reveal>
          <ul className="mt-2.5 flex flex-col gap-4 text-left w-full">
            {listItems.map((item, index) => (
              <li
                key={index}
                className="flex items-start gap-2 lg:text-lg text-primary-text"
              >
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
        <div className="w-full lg:w-1/2 h-80 lg:h-145 bg-gray-100 rounded-xl relative flex items-center justify-center">
          <Image
            src="/images/planification-info.png"
            alt="Carga tus actividades desde Excel con nuestra plantilla"
            width={550}
            height={600}
            className="object-count rounded-xl"
          />
        </div>
      </div>
    </section>
  );
};

export default PlanificacionInfo;
