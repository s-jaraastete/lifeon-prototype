import Image from "next/image";
import { LuCheck } from "react-icons/lu";

import Reveal from "@/app/components/landing/Reveal";

const MiperInfo = () => {
  const listItems = [
    "Flujo guiado paso a paso ",
    "Estructura por áreas, procesos o tareas ",
    "Actualización sin rehacer planillas ",
    "Trabajo colaborativo",
  ];

  return (
    <section className="w-full py-18 px-4 xl:px-0">
      <div className="max-w-325 mx-auto flex flex-col lg:flex-row items-center gap-10">
        <div className="flex flex-col items-center lg:items-start justify-center gap-5.5 text-center lg:text-left w-full lg:w-1/2">
          <Reveal>
            <h2 className="text-[30px] lg:text-5xl font-semibold text-base-black leading-tight">
              <span className="text-secondary">Crea una matriz</span> paso a paso, con menos errores
            </h2>
          </Reveal>
          <Reveal delay={100}>
            <p className="lg:text-lg text-primary-text">
            Registra nuevos peligros y riesgos mediante un flujo guiado que ordena la información etapa por etapa, 
            reduciendo omisiones y manteniendo el mismo estándar en toda la empresa.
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
        <div className="w-full lg:w-1/2 h-80 lg:h-130 bg-gray-100 rounded-xl relative flex items-center justify-end">
          <Image
            src="/images/miper-info.png"
            alt="Crear y administrar matrices en LifeOn"
            width={600}
            height={600}
            className="rounded-xl object-count"
          />
        </div>
      </div>
    </section>
  );
};

export default MiperInfo;
