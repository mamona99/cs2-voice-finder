"use client";

import { useEffect, useState } from "react";
import { Icon } from "./Icon";

// The line the app copies for you ("Copy all"), split into what CS2 echoes back
const LINES = [
  ["exec vf_demo"],
  ["tv_listen_voice_indices ", "451", "; tv_listen_voice_indices_h ", "451"],
  ["playdemo mirage_0312_OdyCSunmuted start=", "500"],
] as const;
const PASTED = "exec vf_demo; tv_listen_voice_indices 451; tv_listen_voice_indices_h 451; playdemo mirage_0312_OdyCSunmuted start=500";

const STAGGER = ["delay-0", "delay-[120ms]", "delay-[240ms]"];

type Step = "pasted" | "submit" | "echo" | "done";

function Line({ parts }: { parts: readonly string[] }) {
  return (
    <>
      {parts.map((p, i) =>
        i % 2 === 1 ? (
          <span key={i} className="font-semibold text-accent">
            {p}
          </span>
        ) : (
          <span key={i}>{p}</span>
        ),
      )}
    </>
  );
}

export function Console() {
  // Server render shows the pasted line (readable without JS); the client then presses Submit once
  const [step, setStep] = useState<Step>("pasted");
  const [run, setRun] = useState(0);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setStep("done");
      return;
    }
    setStep("pasted");
    const t = [
      setTimeout(() => setStep("submit"), 1400),
      setTimeout(() => setStep("echo"), 1650),
      setTimeout(() => setStep("done"), 2300),
    ];
    return () => t.forEach(clearTimeout);
  }, [run]);

  const echoed = step === "echo" || step === "done";

  return (
    <div className="shell">
      <div className="core overflow-hidden">
        <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-3.5 sm:px-6">
          <span className="text-[13px] font-semibold text-text-2">Console</span>
          <button
            type="button"
            onClick={() => setRun((r) => r + 1)}
            className="cursor-pointer rounded-lg px-2 py-1 text-[12.5px] text-text-3 transition-colors duration-150 hover:text-text"
          >
            Replay
          </button>
        </div>

        <div
          className="mono min-h-[148px] px-5 pt-5 pb-3 text-[12.5px] leading-[1.75] sm:min-h-[132px] sm:px-6 sm:text-[15px]"
          aria-live="polite"
        >
          {LINES.map((parts, i) => (
            <p
              key={i}
              className={`break-words transition-[opacity,translate,filter] duration-500 ease-out ${STAGGER[i]} ${
                echoed ? "translate-y-0 opacity-100 blur-none" : "translate-y-1 opacity-0 blur-[2px]"
              }`}
            >
              <span className="text-text-3">] </span>
              <Line parts={parts} />
            </p>
          ))}
          <p
            className={`mt-3 flex items-center gap-2 font-sans text-[13px] text-text-2 transition-opacity duration-700 ease-out ${
              step === "done" ? "opacity-100" : "opacity-0"
            }`}
          >
            <Icon name="speaker" className="size-4 text-accent" />
            Opponent voice on for slots 0, 1, 6, 7 and 8. The demo starts at tick 500.
          </p>
        </div>

        <div className="flex items-center gap-2.5 border-t border-line p-3 sm:gap-3 sm:p-4">
          <div className="mono flex min-h-11 min-w-0 flex-1 items-center overflow-hidden rounded-input bg-raise/70 px-3.5 text-[12px] shadow-[inset_0_0_0_1px_var(--color-line)] sm:text-[13.5px]">
            <span className={`truncate ${echoed ? "hidden" : ""}`}>{PASTED}</span>
            <span className="ml-px inline-block h-[1.15em] w-[7px] flex-none animate-caret bg-text/85" aria-hidden="true" />
          </div>
          <span
            className={`flex h-11 flex-none items-center rounded-full px-4 text-[13px] font-semibold transition-[transform,background-color,color] duration-150 ${
              step === "submit" ? "gloss scale-95" : "border border-line-2 bg-white/4 text-text-2"
            }`}
            aria-hidden="true"
          >
            Submit
          </span>
        </div>
      </div>
    </div>
  );
}
