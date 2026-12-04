import Image from "next/image";
import { LuCheck } from "react-icons/lu";

import Reveal from "@/app/components/landing/Reveal";

const DocumentacionInfo = () => {
  const listItems = [
    "Plantillas guiadas por tipo ",
    "Carga de Word o PDF existentes ",
    "Avance visible del borrador ",
    "Versionado automático o manual ",
  ];

  return (
    <section className="w-full py-18 px-4 xl:px-0">
      <div className="max-w-325 mx-auto flex flex-col lg:flex-row items-center gap-10">
        <div className="flex flex-col items-center lg:items-start justify-center gap-5.5 text-center lg:text-left w-full lg:w-187.5">
          <Reveal>
            <h2 className="text-[30px] lg:text-5xl font-semibold text-base-black leading-tight">
              Parte con <span className="text-secondary">plantillas listas</span> o sube tus propios Word y PDF
            </h2>
          </Reveal>
          <Reveal delay={100}>
            <p className="lg:text-lg text-primary-text">
            Parte con los documentos que tu empresa suele necesitar: 
            Reglamento Interno de Orden, Higiene y Seguridad (RIOHS), Procedimiento de Trabajo Seguro (PTS), 
            Instructivo de Trabajo Seguro (ITS), Plan de Emergencia (PDE) y Política de Seguridad y Salud del Trabajo (PSST). 
            También puedes subir un Word o un PDF que ya tengas.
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
        <div className="w-full lg:w-1/2 h-80 lg:h-135 bg-gray-100 rounded-xl relative flex items-center justify-center">
          <Image
            src="/images/doc-info-1.png"
            alt="Parte con plantillas listas o sube tus propios Word y PDF"
            width={550}
            height={600}
            className="object-count rounded-xl"
          />
        </div>
      </div>
    </section>
  );
};

export default DocumentacionInfo;
