"use client";

import { useRef, useState } from "react";
import { LuPlay } from "react-icons/lu";

import Reveal from "./Reveal";

export const VIDEO_SRC: string | undefined = undefined;

type VideoPlayerProps = {
  videoSrc: string;
  poster?: string;
};

const VideoPlayer = ({ videoSrc, poster }: VideoPlayerProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [showPlayOverlay, setShowPlayOverlay] = useState(true);

  const handlePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    setShowPlayOverlay(false);
    void video.play();
  };

  return (
    <>
      <video
        ref={videoRef}
        className="size-full object-cover"
        src={videoSrc}
        poster={poster}
        controls={!showPlayOverlay}
        playsInline
        preload="metadata"
        onPlay={() => setShowPlayOverlay(false)}
        onEnded={() => setShowPlayOverlay(true)}
      />
      {showPlayOverlay && (
        <button
          type="button"
          onClick={handlePlay}
          className="absolute inset-0 z-10 flex items-center justify-center"
          aria-label="Reproducir video"
        >
          <span className="flex size-21 items-center justify-center rounded-full bg-white/80 text-secondary transition hover:bg-white">
            <LuPlay className="size-9.5 fill-current pl-1" strokeWidth={0} />
          </span>
        </button>
      )}
    </>
  );
};

type VideoSectionProps = {
  videoSrc?: string;
  poster?: string;
};

const VideoSection = ({
  videoSrc = VIDEO_SRC,
  poster,
}: VideoSectionProps) => {
  return (
    <section className="w-full pb-10 lg:pb-25 px-4 xl:px-0">
      <div className="max-w-325 mx-auto flex flex-col items-center gap-12.5 lg:gap-12">
        <Reveal>
          <h2 className="max-w-223 text-center text-[30px] font-semibold leading-tight text-base-black sm:text-4xl lg:text-h2 lg:leading-14.5">
            Conoce <span className="text-primary">Life</span>
            <span className="text-secondary">On</span> en una mirada
          </h2>
        </Reveal>

        <Reveal className="relative w-full max-w-223" delay={120}>
          <div className="relative aspect-984/557 w-full overflow-hidden rounded-[22px] shadow  border-stroke bg-grey-950">
            {videoSrc ? (
              <VideoPlayer key={videoSrc} videoSrc={videoSrc} poster={poster} />
            ) : (
              <>
                <div
                  className="size-full bg-[linear-gradient(180deg,#2a3438_0%,#1a2225_55%,#151a1c_100%)]"
                  aria-hidden
                />
                <button
                  type="button"
                  disabled
                  className="absolute inset-0 z-10 flex items-center justify-center disabled:cursor-default"
                  aria-label="Video próximamente"
                >
                  <span className="flex size-21 items-center justify-center rounded-full bg-white/80 text-secondary opacity-80">
                    <LuPlay className="size-9.5 fill-current pl-1" strokeWidth={0} />
                  </span>
                </button>
              </>
            )}
          </div>
        </Reveal>
      </div>
    </section>
  );
};

export default VideoSection;