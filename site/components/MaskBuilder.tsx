"use client";

import { useState } from "react";

// Example match with invented names; slot n counts 2^n
const PLAYERS = ["vanta", "quill", "kestrel", "tamarind", "osprey", "juniper", "ember", "mosaic", "ruskin", "lumen"];
const ME = 3;
const START = new Set([0, 1, 6, 7, 8]);

export function MaskBuilder() {
  const [opp, setOpp] = useState<Set<number>>(START);
  const slots = [...opp].sort((a, b) => a - b);
  const mask = slots.reduce((sum, s) => sum + 2 ** s, 0);

  const toggle = (s: number) => {
    if (s === ME) return;
    setOpp((prev) => {
      const next = new Set(prev);
      if (next.has(s)) next.delete(s);
      else next.add(s);
      return next;
    });
  };

  return (
    <div className="shell">
      <div className="core grid gap-6 p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-2">
          <p className="text-[13px] font-semibold text-text-2">Server slots in an example match</p>
          <p className="flex items-center gap-4 text-[12.5px] text-text-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-[3px] shadow-[inset_0_0_0_1px_var(--color-line-2)]" />
              Your team
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-2.5 rounded-[3px] bg-accent-soft shadow-[inset_0_0_0_1px_var(--color-accent-line)]" />
              Opponents
            </span>
          </p>
        </div>

        <div className="grid grid-cols-5 gap-1.5">
          {PLAYERS.map((name, s) => {
            const isOpp = opp.has(s);
            const isMe = s === ME;
            return (
              <button
                key={s}
                type="button"
                onClick={() => toggle(s)}
                disabled={isMe}
                aria-pressed={isOpp}
                aria-label={`Slot ${s}, ${name}${isMe ? " (you)" : ""}, ${isOpp ? "opponent" : "your team"}`}
                className={`grid min-w-0 cursor-pointer content-start gap-1.5 rounded-cell px-2 py-2.5 text-left transition-[background-color,box-shadow,translate] duration-300 ease-out enabled:active:scale-[0.97] disabled:cursor-default ${
                  isOpp
                    ? "-translate-y-0.5 bg-accent-soft shadow-[inset_0_0_0_1px_var(--color-accent-line)] hover:bg-accent/20"
                    : `bg-white/2 hover:bg-white/5 ${isMe ? "shadow-[inset_0_0_0_1px_var(--color-text-2)]" : "shadow-[inset_0_0_0_1px_var(--color-line)]"}`
                }`}
              >
                <span className={`mono text-[10.5px] ${isOpp ? "text-accent/80" : "text-text-3"}`}><span className="hidden sm:inline">slot </span>{s}</span>
                <span className={`mono text-[15px] ${isOpp ? "font-semibold text-accent" : "text-text"}`}>{2 ** s}</span>
                <span className={`truncate text-[11px] font-semibold ${isMe ? "text-text" : "text-text-2"}`}>
                  {isMe ? "you" : name}
                </span>
              </button>
            );
          })}
        </div>

        <div className="grid gap-3 border-t border-line pt-5">
          <p className="mono text-[12.5px] leading-relaxed text-text-3 sm:text-[13px]">
            {slots.length ? slots.map((s) => 2 ** s).join(" + ") : "0"} ={" "}
            <span className="font-semibold text-accent">{mask}</span>
          </p>
          <p className="mono text-[13px] leading-relaxed break-words sm:text-[15px]">
            tv_listen_voice_indices <span className="font-semibold text-accent">{mask}</span>; tv_listen_voice_indices_h{" "}
            <span className="font-semibold text-accent">{mask}</span>
          </p>
          <p className="text-[12.5px] text-text-3">Tap a slot to move a player between the teams.</p>
        </div>
      </div>
    </div>
  );
}
