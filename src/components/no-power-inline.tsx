"use client";

import { useTriageStore } from "@/store/triage-store";

export function NoPowerInline() {
  const resolveNoPowerFixed = useTriageStore((state) => state.resolveNoPowerFixed);
  const advanceNoPowerToBackPanel = useTriageStore((state) => state.advanceNoPowerToBackPanel);
  const escalateNoPowerToHandoff = useTriageStore((state) => state.escalateNoPowerToHandoff);
  const resetSession = useTriageStore((state) => state.resetSession);

  return (
    <section className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-between gap-8 px-5 py-8 sm:justify-center sm:py-16">
      <div className="space-y-8">
        <button
          type="button"
          onClick={resetSession}
          className="text-xs font-medium text-zinc-500 transition hover:text-zinc-200"
        >
          ← Start over
        </button>

        <header className="space-y-2.5">
          <p className="text-[11px] font-medium tracking-[0.14em] text-zinc-500 uppercase">
            External check
          </p>
          <h1 className="text-[26px] leading-tight font-semibold tracking-tight text-zinc-50">
            Quick power check
          </h1>
          <p className="text-sm leading-relaxed text-zinc-400">
            Before opening anything, verify these two power points:
          </p>
        </header>

        <ol className="lens-stagger space-y-2.5">
          <li className="lens-surface flex items-start gap-4 rounded-2xl border border-white/[0.08] p-4">
            <span className="mt-0.5 font-mono text-xs font-medium text-zinc-500">01</span>
            <div className="space-y-1">
              <p className="text-sm font-medium text-zinc-100">
                Check the wall outlet & power cord
              </p>
              <p className="text-[13px] leading-relaxed text-zinc-400">
                Make sure the cable is pushed firmly into both the PC and a working wall outlet (or
                a switched-on surge protector).
              </p>
            </div>
          </li>

          <li className="lens-surface flex items-start gap-4 rounded-2xl border border-white/[0.08] p-4">
            <span className="mt-0.5 font-mono text-xs font-medium text-zinc-500">02</span>
            <div className="space-y-1">
              <p className="text-sm font-medium text-zinc-100">
                Flip the rear PSU switch to I (ON)
              </p>
              <p className="text-[13px] leading-relaxed text-zinc-400">
                On the back of the PC near the power cable, toggle the rocker switch to{" "}
                <strong className="font-medium text-zinc-200">I (ON)</strong>, then press the front
                power button once.
              </p>
            </div>
          </li>
        </ol>
      </div>

      <div className="space-y-2.5">
        <button
          type="button"
          onClick={resolveNoPowerFixed}
          className="lens-tactile flex min-h-12 w-full items-center justify-center rounded-xl bg-white px-4 text-sm font-medium text-zinc-950 hover:bg-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          Fixed it!
        </button>
        <button
          type="button"
          onClick={advanceNoPowerToBackPanel}
          className="lens-tactile flex min-h-12 w-full items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.06] px-4 text-sm font-medium text-zinc-100 hover:bg-white/[0.11]"
        >
          Fans spin now, screen still black
        </button>
        <button
          type="button"
          onClick={escalateNoPowerToHandoff}
          className="lens-tactile flex min-h-11 w-full items-center justify-center rounded-xl px-4 text-sm font-medium text-zinc-400 hover:text-zinc-200"
        >
          Still won&apos;t power on
        </button>
      </div>
    </section>
  );
}
