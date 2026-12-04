"use client";

import Image from "next/image";
import { useState } from "react";

const VIDEO_SRC = "/videos/ecosistema-modules.mp4";

type EcoSystemSectionVisualProps = {
  fallbackImage: string;
  alt?: string;
};

const EcoSystemSectionVisual = ({
  fallbackImage,
  alt = "Ecosistema LifeOn",
}: EcoSystemSectionVisualProps) => {
  const [useFallback, setUseFallback] = useState(false);

  if (useFallback) {
    return (
      <Image
        className="object-cover w-112.5 border"
        src={fallbackImage}
        alt={alt}
        width={1000}
        height={1000}
      />
    );
  }

  return (
    <div className="w-112.5 max-w-full overflow-hidden rounded-3xl bg-white">
      <video
        src={VIDEO_SRC}
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        aria-hidden
        className="block w-full origin-center scale-[1.07] sm:scale-[1.05]"
        onError={() => setUseFallback(true)}
      />
    </div>
  );
};

export default EcoSystemSectionVisual;