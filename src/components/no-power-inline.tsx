"use client";

import { useTriageStore } from "@/store/triage-store";

export function NoPowerInline() {
  const resolveNoPowerFixed = useTriageStore((state) => state.resolveNoPowerFixed);
  const advanceNoPowerToBackPanel = useTriageStore((state) => state.advanceNoPowerToBackPanel);
  const advanceNoPowerToFrontPanel = useTriageStore((state) => state.advanceNoPowerToFrontPanel);
  const escalateNoPowerToHandoff = useTriageStore((state) => state.escalateNoPowerToHandoff);
  const resetSession = useTriageStore((state) => state.resetSession);

  return (
    <section className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-between gap-8 px-5 py-7 sm:justify-center sm:py-16">
      <div className="space-y-8">
        <button
          type="button"
          onClick={resetSession}
          className="text-[13px] font-medium text-[#8f94a0] transition hover:text-[#f3f4f6]"
        >
          ← Start over
        </button>

        <header className="space-y-2.5">
          <p className="text-[12.5px] font-medium text-[#8f94a0]">External check</p>
          <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#f3f4f6]">
            Quick power check
          </h1>
          <p className="text-sm leading-relaxed text-[#aeb2bc]">
            Before opening anything, verify these two power points on the outside of your PC.
          </p>
        </header>

        <ol className="lens-stagger space-y-3">
          <li className="lens-card flex items-start gap-3.5 rounded-2xl p-4">
            <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[9px] border border-white/[0.14] bg-[#0a0b0e] text-[12.5px] font-semibold text-[#f3f4f6] tabular-nums">
              1
            </span>
            <div className="space-y-1">
              <p className="text-[14.5px] font-semibold text-[#f3f4f6]">
                Check the wall outlet &amp; power cord
              </p>
              <p className="text-[13px] leading-relaxed text-[#aeb2bc]">
                Push the cable firmly into both the PC and a working wall outlet (or a switched-on
                surge protector).
              </p>
            </div>
          </li>

          <li className="lens-card flex items-start gap-3.5 rounded-2xl p-4">
            <span className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-[9px] border border-white/[0.14] bg-[#0a0b0e] text-[12.5px] font-semibold text-[#f3f4f6] tabular-nums">
              2
            </span>
            <div className="space-y-2.5">
              <div className="space-y-1">
                <p className="text-[14.5px] font-semibold text-[#f3f4f6]">
                  Flip the rear PSU switch to I (ON)
                </p>
                <p className="text-[13px] leading-relaxed text-[#aeb2bc]">
                  On the back of the PC near the power cable, toggle the rocker switch to{" "}
                  <strong className="font-semibold text-[#f3f4f6]">I (ON)</strong>, then press the
                  front power button once.
                </p>
              </div>
              <div
                aria-hidden="true"
                className="inline-flex items-center gap-2.5 rounded-[10px] border border-white/10 bg-[#0a0b0e] px-2.5 py-1.5"
              >
                <span className="grid h-[22px] w-[46px] grid-cols-2 overflow-hidden rounded-[6px] border border-white/[0.16] bg-[#040406] text-[10.5px] font-semibold">
                  <span className="grid place-items-center text-[#8f94a0]">O</span>
                  <span className="lens-btn-chrome grid place-items-center">I</span>
                </span>
                <span className="text-[11.5px] text-[#aeb2bc]">Set switch to I (on)</span>
              </div>
            </div>
          </li>
        </ol>

        <p className="rounded-xl border border-dashed border-white/[0.12] bg-white/[0.02] px-3.5 py-3 text-[12.5px] leading-relaxed text-[#8f94a0]">
          No need to open the side panel yet. If fans start spinning but the monitor stays black,
          continue to the back-panel scan below.
        </p>
      </div>

      <div className="space-y-2.5">
        <button
          type="button"
          onClick={resolveNoPowerFixed}
          className="lens-btn-chrome lens-tactile flex min-h-12 w-full items-center justify-center rounded-[13px] px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          Fixed it!
        </button>
        <button
          type="button"
          onClick={advanceNoPowerToBackPanel}
          className="lens-btn-titanium lens-tactile flex min-h-12 w-full items-center justify-center rounded-[13px] px-4 text-sm font-semibold"
        >
          Fans spin now, screen still black
        </button>
        <button
          type="button"
          onClick={advanceNoPowerToFrontPanel}
          className="lens-btn-titanium lens-tactile flex min-h-11 w-full items-center justify-center rounded-[13px] px-4 text-[13.5px] font-medium"
        >
          Board lights glow, power button does nothing
        </button>
        <button
          type="button"
          onClick={escalateNoPowerToHandoff}
          className="lens-tactile flex min-h-11 w-full items-center justify-center rounded-[13px] px-4 text-[13.5px] font-medium text-[#aeb2bc] hover:text-[#f3f4f6]"
        >
          Still won&apos;t power on
        </button>
      </div>
    </section>
  );
}
