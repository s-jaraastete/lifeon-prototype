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
    title: "Conversa en lenguaje natural",
    description:
      "Haz cualquier consulta preventiva con tus propias palabras y recibe una respuesta inmediata, sin menús complejos ni búsquedas manuales.",
    image: "/images/apr-tool-1.png",
  },
  {
    title: "Consulta la normativa con criterio experto",
    description:
      "Accede a respuestas basadas en la legislación vigente del país y en el criterio de nuestros especialistas en prevención.",
    image: "/images/apr-tool-2.png",
  },
  {
    title: "Te asiste para crear mejores textos",
    description:
      "Pídele apoyo para redactar textos y tomar mejores decisiones al preparar documentos y materiales de prevención.",
    image: "/images/apr-tool-3.png",
  },
  {
    title: "Recibe ayuda dentro de cada módulo",
    description:
      "El asistente conoce el flujo de trabajo de cada módulo, saber en qué etapa estás y qué acción te corresponde realizar, y responde tus dudas sobre ese paso.",
    image: "/images/apr-tool-4.png",
  },
  {
    title: "Propone textos en Documentación Técnica",
    description:
      "Dentro del módulo Documentación Técnica, APR Virtual propone el texto de cada sección según el tipo de documento. Tú revisas la propuesta antes de guardarla.",
    image: "/images/apr-tool-5.png",
  },
];

const AprToolsSection = () => {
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
          <h2 className="text-[30px] lg:text-5xl font-semibold text-base-black leading-tight mx-0 lg:mx-20">
            Explora las <span className="text-secondary">principales herramientas</span> de APR Virtual
          </h2>
          <p className="text-sm lg:text-lg text-primary-text max-w-240 mx-auto">
          Cada funcionalidad está pensada para que tengas la respuesta que necesitas, en el momento y en el lugar de la plataforma donde la necesitas.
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
                        "text-lg lg:text-2xl text-base-black font-medium leading-tight w-[71%]",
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

export default AprToolsSection;
