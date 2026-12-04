import Link from "next/link";
import Image from "next/image";
import { LuFileText } from "react-icons/lu";

const ModuleHero = () => {
  return (
    <section className="w-full py-15 lg:py-25 px-4 xl:px-0 mb-35 bg-[linear-gradient(90deg,#99CAFF30_59.13%,#99CAFF78_100%)]">
      <div className="max-w-325 mx-auto flex flex-col items-center justify-center">
        <div className="max-w-280 flex flex-col gap-5.5">
          <div className="flex items-center justify-center gap-4 mb-2">
            <div className="bg-sky-500 w-12 h-12 flex items-center justify-center rounded-2xl">
              <LuFileText size={22} className="text-black" />
            </div>
            <p className="text-lg lg:text-2xl font-semibold text-base-black">Documentación Técnica</p>
          </div>
          <h1 className="text-3xl lg:text-5xl font-semibold text-base-black text-center leading-tight">
            Elabora, revisa y aprueba tus documentos de seguridad en un solo lugar
          </h1>
          <p className="lg:text-[22px] text-center text-base-black leading-tight">
          El módulo Documentación Técnica reúne la elaboración, la revisión y la conservación de los documentos de seguridad y salud en el trabajo de tu empresa.
          Mantén tus documentos vigentes, su historial de cambios y comparte copias controladas con registro de descarga.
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
          src="/images/doc-hero.png"
          alt="Documentación Técnica"
          fill
          className="rounded-xl"
        />
      </div>
    </section>
  );
};

export default ModuleHero;