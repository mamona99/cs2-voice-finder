"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";

// The promo (video/short.html + two real demo clips, rendered by video/render.py). Starts muted in a loop,
// the button turns the sound on. With reduced motion it stays on the poster and gets controls instead.
export function ShortVideo() {
  const ref = useRef<HTMLVideoElement>(null);
  const [still, setStill] = useState(false);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      ref.current?.pause();
      setStill(true);
    }
  }, []);

  const toggleSound = () => {
    const v = ref.current;
    if (!v) return;
    v.muted = !muted;
    setMuted(!muted);
    if (!muted) return;
    v.play().catch(() => {});
  };

  return (
    <div className="relative">
      <video
        ref={ref}
        className="block aspect-[9/16] w-full rounded-core bg-core"
        src="/voicefinder-short.mp4"
        poster="/voicefinder-short.jpg"
        width={720}
        height={1280}
        autoPlay={!still}
        controls={still}
        muted={muted}
        loop
        playsInline
        preload="metadata"
        aria-label="Video: two demo rounds with the opponents' voice chat, and how Voice Finder gets you there in three steps"
      />
      {!still && (
        <button
          type="button"
          onClick={toggleSound}
          aria-pressed={!muted}
          className={`absolute right-3 bottom-3 inline-flex h-9 cursor-pointer items-center gap-2 rounded-full px-3.5 text-[12.5px] font-semibold backdrop-blur-md transition-[background-color,color,transform] duration-150 active:scale-[0.97] ${
            muted ? "bg-black/60 text-text shadow-[inset_0_0_0_1px_var(--color-line-2)] hover:bg-black/75" : "bg-accent-soft text-accent shadow-[inset_0_0_0_1px_var(--color-accent-line)]"
          }`}
        >
          <Icon name="speaker" className="size-4" />
          {muted ? "Sound on" : "Sound off"}
        </button>
      )}
    </div>
  );
}
