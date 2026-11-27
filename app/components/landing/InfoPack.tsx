import Image from 'next/image';
import React from 'react'

import Reveal from './Reveal';

//Icons
import { LuCheck } from 'react-icons/lu';


const InfoPack = () => {
  
  const ListData = [
    "Comienza con el Paquete Base Esencial.",
    "Agrega nuevos módulos cuando tu operación lo requiera.",
    "Evita costos por herramientas o funcionalidades que no utilizas.",
    "Mantén una inversión flexible y alineada con el crecimiento de tu empresa.",
  ];
  
  return (
    <section className="w-full py-15 px-4 xl:px-0">
      <div className="max-w-325 mx-auto flex gap-20">
        <div className="hidden lg:block relative w-full h-144.5">
          <Image
            src="/images/info-pack-1.jpg"
            alt="Description"
            width={1000}
            height={400}
            className="object-cover w-full h-full rounded-3xl"
          />
          <div className="absolute -bottom-10 left-10 w-67 rounded-xl shadow">
            <Image
              src="/images/info-pack-2.png"
              alt=""
              width={600}
              height={112}
              className="object-cover w-full h-full rounded-lg"
            />
          </div>
          <div className="absolute top-6 -right-10 w-67 h-32.5 rounded-xl shadow">
            <Image
              src="/images/info-pack-3.png"
              alt=""
              width={600}
              height={100}
              className="object-cover w-full h-full rounded-xl"
            />
          </div>
        </div>
        <div className="w-full xl:h-144.5">
          <Reveal>
            <h2 className="text-[30px] lg:text-5xl font-semibold text-base-black leading-tight">
              En <span className="text-primary">Life</span>
              <span className="text-secondary">On</span>
              , paga solo por lo que tu empresa necesita.
            </h2>
          </Reveal>
          <Reveal delay={100}>
            <p className="lg:text-lg text-primary-text mt-2.5">
              Elige los módulos que aportan valor a tu operación y evita invertir en
              herramientas que no utilizarás. Con LifeOn, tu plataforma y tu inversión crecen
              al ritmo de tus necesidades.
            </p>
          </Reveal>
          <ul className="mt-8 flex flex-col gap-4">
            {ListData.map((item, index) => (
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
          <Image
            src="/images/placeholder-mobile.png"
            alt="Placeholder"
            width={330}
            height={488}
            className="mt-10 w-full sm:w-auto mx-auto lg:hidden"
          />
        </div>
      </div>
    </section>
  );
};

export default InfoPack;