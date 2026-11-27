"use client";

import clsx from "clsx";
import { useInView } from "react-intersection-observer";
import type { CSSProperties, ReactNode } from "react";

type RevealProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
};

const Reveal = ({ children, className, delay = 0 }: RevealProps) => {
  const { ref, inView } = useInView({
    triggerOnce: true,
    rootMargin: "0px 0px -40px 0px",
    threshold: 0.2,
  });

  return (
    <div
      ref={ref}
      className={clsx("reveal-on-scroll", inView && "is-revealed", className)}
      style={{ "--reveal-delay": `${delay}ms` } as CSSProperties}
    >
      {children}
    </div>
  );
};

export default Reveal;
