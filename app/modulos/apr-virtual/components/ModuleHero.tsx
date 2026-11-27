import Link from "next/link";
import Image from "next/image";
import { AprIcon } from "@/app/components/shared/baseModules";

const ModuleHero = () => {
  return (
    <section className="w-full py-15 lg:py-25 px-4 xl:px-0 mb-35 bg-[linear-gradient(90deg,#DEF5EB_59.13%,#E3F5FF80_100%)]">
      <div className="max-w-325 mx-auto flex flex-col items-center justify-center">
        <div className="max-w-270 flex flex-col gap-5.5">
          <div className="flex items-center justify-center gap-4 mb-2">
            <div >
              <AprIcon box="size-12" iconSize={22} />
            </div>
            <p className="text-lg lg:text-2xl font-semibold text-base-black">APR Virtual</p>
          </div>
          <h1 className="text-3xl lg:text-5xl font-semibold text-base-black text-center leading-tight">
            Orientación preventiva con un asistente de inteligencia artificial
          </h1>
          <p className="lg:text-[22px] text-center text-base-black leading-tight">
            APR Virtual es un agente de inteligencia artificial entrenado para apoyar el trabajo diario de todos los usuarios de LifeOn. 
            Conoce la normativa de salud y seguridad ocupacional y el criterio de nuestros especialistas de SafetyConsulting.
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
        <Image
          src="/images/apr-hero.png"
          alt="APR Virtual"
          width={1260}
          height={766}
          className="rounded-xl lg:object-cover lg:w-full lg:h-191.5"
        />
      </div>
    </section>
  );
};

export default ModuleHero;