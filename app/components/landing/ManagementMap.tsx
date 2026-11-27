import Image from 'next/image';

import Reveal from './Reveal';


const ManagementMap = () => {
  return (
    <section className="w-full py-15 px-4 xl:px-0">
      <div className="max-w-325 mx-auto bg-gray-200 px-5 py-10 lg:px-10 rounded-3xl flex flex-col gap-15">
        <div>
          <Reveal>
            <h2 className="text-[30px] lg:text-5xl font-semibold text-center lg:mx-30 leading-tight text-base-black">
              Todos tus procesos de seguridad,
              <span className="text-secondary"> conectados</span>
            </h2>
          </Reveal>
          <Reveal delay={100}>
            <p className="lg:text-xl text-primary-text text-center mt-2.5 lg:mt-6 lg:mx-20">
              LifeOn integra personas, procesos, documentos y controles para mantener la
              información actualizada entre módulos y facilitar una gestión más coordinada,
              trazable y oportuna.
            </p>
          </Reveal>
        </div>
        <div className="hidden lg:flex justify-center bg-white rounded-3xl">
          <Image
            src="/images/management-map1.png"
            alt="Management Map"
            width={900}
            height={800}
            className="mx-auto mt-10"
          />
        </div>
        <Image
          src="/images/placeholder-mobile.png"
          alt="Placeholder"
          width={330}
          height={488}
          className="w-full sm:w-auto mx-auto lg:hidden"
        />
      </div>
    </section>
  );
}

export default ManagementMap;