"use client";

import { Check } from "lucide-react";
import { PcLensLogo } from "@/components/pc-lens-logo";
import { useTriageStore } from "@/store/triage-store";

export function ResolvedView() {
  const completedCheckIds = useTriageStore((state) => state.completedCheckIds);
  const resetSession = useTriageStore((state) => state.resetSession);

  return (
    <section className="relative mx-auto flex w-full max-w-lg flex-1 flex-col justify-between gap-8 overflow-hidden px-5 py-6 sm:justify-center sm:py-16">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_at_top,rgba(74,222,128,0.085),transparent_68%)]"
        aria-hidden="true"
      />
      <div className="relative space-y-6">
        <header className="flex items-center gap-2.5">
          <PcLensLogo size={26} />
          <span className="text-[14.5px] font-semibold tracking-[-0.02em] text-[#f3f4f6]">
            PC Lens
          </span>
        </header>

        <div className="lens-pop-in inline-flex h-[62px] w-[62px] items-center justify-center rounded-full border border-[#4ade80]/25 bg-[#4ade80]/10">
          <span className="inline-flex h-[42px] w-[42px] items-center justify-center rounded-full bg-[#4ade80] text-[#050507]">
            <Check strokeWidth={2.5} className="h-5 w-5" aria-hidden="true" />
          </span>
        </div>

        <div className="space-y-2">
          <p className="text-[12.5px] font-medium text-[#4ade80]">Resolved</p>
          <h1 className="text-[32px] font-semibold tracking-[-0.03em] text-[#f3f4f6]">All set!</h1>
          <p className="text-sm leading-relaxed text-[#aeb2bc]">
            Glad your PC is back up and running.
            {completedCheckIds.length > 0
              ? ` You wrapped up after ${completedCheckIds.length} safe check${completedCheckIds.length === 1 ? "" : "s"}.`
              : ""}
          </p>
        </div>

        <p className="lens-card rounded-2xl p-4 text-[12.5px] leading-relaxed text-[#8f94a0]">
          No photos or session details were stored on our servers. Start over clears local browser
          storage immediately.
        </p>
      </div>

      <button
        type="button"
        onClick={resetSession}
        className="lens-btn-chrome lens-tactile relative flex min-h-12 w-full items-center justify-center rounded-[13px] px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        Start over
      </button>
    </section>
  );
}
