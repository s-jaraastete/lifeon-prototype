import Link from "next/link";
import { ArtpIcon } from "@/app/components/shared/baseModules";
import ModuleVisualPlaceholder from "../../components/ModuleVisualPlaceholder";

const ModuleHero = () => {
  return (
    <section className="w-full py-15 lg:py-25 px-4 xl:px-0 mb-35 bg-[linear-gradient(90deg,#FFF08530_59.13%,#FFF08578_100%)]">
      <div className="max-w-325 mx-auto flex flex-col items-center justify-center">
        <div className="max-w-250 flex flex-col gap-5.5">
          <div className="flex items-center justify-center gap-4 mb-2">
            <ArtpIcon box="w-12 h-12 rounded-2xl" iconSize={24} />
            <p className="text-lg lg:text-2xl font-semibold text-base-black">ARTP (Análisis de Riesgo de la Tarea Planificada)</p>
          </div>
          <h1 className="text-3xl lg:text-5xl font-semibold text-base-black text-center leading-tight">
            Analiza cada tarea antes de ejecutarla, paso a paso.
          </h1>
          <p className="lg:text-[22px] text-center text-base-black leading-tight">
            El módulo ARTP es el análisis de riesgo de las tareas planificadas de tu empresa. Divide la tarea en pasos, define el control de cada riesgo y deja el documento firmado y vigente antes de comenzar.
          </p>
        </div>
        <div className="flex flex-col gap-2.5 lg:gap-4 mt-8 sm:flex-row w-full justify-center">
          <Link href="/precios">
            <button className="w-full bg-secondary text-white py-3 rounded-xl hover:bg-teal-700 transition cursor-pointer sm:w-59.25">
              Ver planes
            </button>
          </Link>
          <Link href="/contacto">
            <button className="w-full border border-secondary text-secondary py-3 rounded-xl hover:bg-gray-300 transition cursor-pointer sm:w-59.25">
              Hablar con un asesor
            </button>
          </Link>
        </div>
      </div>
      <div className="lg:h-181 h-80 sm:h-120 lg:mt-20 mt-10 max-w-325 mx-auto relative">
        <ModuleVisualPlaceholder className="bg-white/70" icon={<ArtpIcon box="w-28 h-28 rounded-3xl" iconSize={52} />} />
      </div>
    </section>
  );
};

export default ModuleHero;
