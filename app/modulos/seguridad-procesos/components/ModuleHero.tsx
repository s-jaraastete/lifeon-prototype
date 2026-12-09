import Link from "next/link";
import { SeguridadProcesosIcon } from "@/app/components/shared/baseModules";
import ModuleVisualPlaceholder from "../../components/ModuleVisualPlaceholder";

const ModuleHero = () => {
  return (
    <section className="w-full py-15 lg:py-25 px-4 xl:px-0 mb-35 bg-[linear-gradient(90deg,#FDBA7430_59.13%,#FDBA7478_100%)]">
      <div className="max-w-325 mx-auto flex flex-col items-center justify-center">
        <div className="max-w-250 flex flex-col gap-5.5">
          <div className="flex items-center justify-center gap-4 mb-2">
            <SeguridadProcesosIcon box="w-12 h-12 rounded-2xl" iconSize={24} />
            <p className="text-lg lg:text-2xl font-semibold text-base-black">Seguridad de Procesos</p>
          </div>
          <h1 className="text-3xl lg:text-5xl font-semibold text-base-black text-center leading-tight">
            Implementa la seguridad de procesos de tu empresa, elemento por elemento.
          </h1>
          <p className="lg:text-[22px] text-center text-base-black leading-tight">
            El módulo Seguridad de Procesos organiza la implementación de los 20 elementos agrupados en 4 pilares. Asigna responsables y fechas a cada actividad y compara en todo momento el avance real con lo planificado.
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
        <ModuleVisualPlaceholder className="bg-white/70" icon={<SeguridadProcesosIcon box="w-28 h-28 rounded-3xl" iconSize={52} />} />
      </div>
    </section>
  );
};

export default ModuleHero;
