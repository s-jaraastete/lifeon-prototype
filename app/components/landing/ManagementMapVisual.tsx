"use client";

import Image from "next/image";
import { useState } from "react";

const VIDEO_SRC = "/videos/ecosistema-home.mp4";

const ManagementMapVisual = () => {
  const [useFallback, setUseFallback] = useState(false);

  if (useFallback) {
    return (
      <>
        <div className="hidden lg:flex justify-center bg-white rounded-3xl">
          <Image
            src="/images/management-map1.png"
            alt="Mapa de gestión LifeOn"
            width={900}
            height={800}
            className="mx-auto mt-10"
          />
        </div>
        <Image
          src="/images/placeholder-mobile.png"
          alt="Mapa de gestión LifeOn"
          width={330}
          height={488}
          className="w-full sm:w-auto mx-auto lg:hidden"
        />
      </>
    );
  }

  return (
    <div className="w-full overflow-hidden rounded-3xl bg-white">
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

export default ManagementMapVisual;