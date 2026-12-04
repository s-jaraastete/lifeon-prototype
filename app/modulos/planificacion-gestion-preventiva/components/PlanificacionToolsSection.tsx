"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import clsx from "clsx";

import Reveal from "@/app/components/landing/Reveal";

type ToolStep = {
  title: string;
  description: string;
  image: string;
};

const tools: ToolStep[] = [
  {
    title: "Crea tu programa anual de seguridad y salud en el trabajo",
    description:
      "Elige si quieres crear el programa de forma manual o incorpora las actividades mediante un Excel diseñado para eficientar tu trabajo.",
    image: "/images/planification-tools1.png",
  },
  {
    title: "Organiza el trabajo por categorías",
    description:
      "Usa las categorías iniciales como punto de partida o crea nuevas en el momento. Las categorías que crees quedan solo para tu empresa.",
    image: "/images/planification-tools2.png",
  },
  {
    title: "Informa avances y adjunta respaldos",
    description:
      "Cada responsable informa el avance de sus actividades y puede adjuntar un documento, una foto u otro archivo en cualquier momento.",
    image: "/images/planification-tools3.png",
  },
  {
    title: "Cierra actividades con evidencia",
    description:
      "Para dar una actividad por terminada basta con adjuntar una evidencia. Los respaldos quedan guardados junto a la actividad, incluidos los de los avances intermedios.",
    image: "/images/planification-tools4.png",
  },
  {
    title: "Descarga el programa cuando lo necesites ",
    description:
      "Descarga las actividades en Excel y el programa completo en PDF, con su título y su tabla.",
    image: "/images/planification-tools5.png",
  },
];

const PlanificacionToolsSection = () => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [progress, setProgress] = useState(0);
  const intervalMs = 8000;

  const elapsedRef = useRef(0);
  const lastFrameRef = useRef(0);
  const speedRef = useRef(1);
  const targetSpeedRef = useRef(1);

  useEffect(() => {
    elapsedRef.current = 0;
    lastFrameRef.current = 0;
    speedRef.current = 1;
    targetSpeedRef.current = 1;
    let rafId = 0;

    const animate = (now: number) => {
      speedRef.current += (targetSpeedRef.current - speedRef.current) * 0.06;

      if (lastFrameRef.current) {
        const delta = now - lastFrameRef.current;
        elapsedRef.current += delta * speedRef.current;
        const nextProgress = Math.min(elapsedRef.current / intervalMs, 1);
        setProgress(nextProgress);

        if (nextProgress >= 1) {
          setActiveIndex((prev) => (prev + 1) % tools.length);
          return;
        }
      }
      lastFrameRef.current = now;
      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, [activeIndex, intervalMs]);

  return (
    <section className="w-full py-18 px-4 xl:px-0">
      <div className="max-w-325 mx-auto flex flex-col gap-8 lg:gap-10">
        <Reveal>
        <div className="max-w-280 mx-auto text-center flex flex-col gap-2.5">
          <h2 className="text-[30px] lg:text-5xl font-semibold text-base-black leading-tight">
            Explora las <span className="text-secondary">principales herramientas</span> del módulo Planificación y Gestión Preventiva
          </h2>
          <p className="text-sm lg:text-lg text-primary-text max-w-240 mx-auto">
          Cada funcionalidad está pensada para que el plan se cumpla: actividades claras, responsables definidos y un respaldo para cada avance.
          </p>
        </div>
        </Reveal>

        <div className="grid grid-cols-1 lg:grid-cols-[5fr_4fr] gap-10 lg:gap-22.5 items-center">
          <div className="relative w-full h-80 lg:h-130 rounded-3xl bg-white overflow-hidden">
            {tools.map((tool, index) => (
              <div
                key={index}
                className={clsx(
                  "absolute inset-0 p-4 transition-opacity duration-500 ease-in-out",
                  index === activeIndex ? "opacity-100" : "opacity-0",
                )}
              >
                <Image
                  src={tool.image}
                  alt={tool.title}
                  fill
                  className="object-contain"
                  sizes="(min-width: 1024px) 55vw, 100vw"
                />
              </div>
            ))}
          </div>

          <div className="flex flex-col gap-4 lg:gap-5">
            {tools.map((tool, index) => {
              const active = index === activeIndex;

              return (
                <button
                  key={tool.title}
                  type="button"
                  onClick={() => setActiveIndex(index)}
                  onMouseEnter={() => { if (!active) targetSpeedRef.current = 0; }}
                  onMouseLeave={() => { if (!active) targetSpeedRef.current = 1; }}
                  aria-pressed={active}
                  className={clsx(
                    "flex items-stretch gap-7.5 text-base- text-left transition duration-400",
                    !active && "cursor-pointer",
                  )}
                >
                  <div className="relative w-1.25 min-h-14 self-stretch overflow-hidden rounded-full bg-teal-100 shrink-0">
                    {active && (
                      <span
                        key={activeIndex}
                        className="absolute left-0 top-0 h-full w-full origin-top rounded-full bg-secondary"
                        style={{ transform: `scaleY(${progress})` }}
                      />
                    )}
                  </div>
                  <div className="flex-1">
                    <h3
                      className={clsx(
                        "text-lg lg:text-2xl text-base-black font-medium leading-tight w-[79%]",
                        !active && "text-gray-600 hover:text-gray-700",
                      )}
                    >
                      {tool.title}
                    </h3>
                    <div
                      className="grid transition-[grid-template-rows] duration-500 ease-in-out"
                      style={{ gridTemplateRows: active ? "1fr" : "0fr" }}
                    >
                      <div className="overflow-hidden">
                        <p className="mt-2.5 text-sm lg:text-lg text-primary-text">
                          {tool.description}
                        </p>
                      </div>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

export default PlanificacionToolsSection;
