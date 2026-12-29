"use client";

import { Check } from "lucide-react";
import { useTriageStore } from "@/store/triage-store";

export function ResolvedView() {
  const completedCheckIds = useTriageStore((state) => state.completedCheckIds);
  const resetSession = useTriageStore((state) => state.resetSession);

  return (
    <section className="relative mx-auto flex w-full max-w-lg flex-1 flex-col justify-between gap-8 overflow-hidden px-5 py-8 sm:justify-center sm:py-16">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_at_top,rgba(255,255,255,0.08),transparent_70%)]"
        aria-hidden="true"
      />
      <div className="relative space-y-5">
        <div className="lens-pop-in inline-flex h-11 w-11 items-center justify-center rounded-full bg-white text-zinc-950 shadow-[0_8px_24px_rgba(255,255,255,0.16)]">
          <Check strokeWidth={2.25} className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h1 className="text-[28px] font-semibold tracking-tight text-zinc-50">All set!</h1>
          <p className="text-sm leading-relaxed text-zinc-300">
            Glad your PC is back up and running.
            {completedCheckIds.length > 0
              ? ` You wrapped up after ${completedCheckIds.length} safe check${completedCheckIds.length === 1 ? "" : "s"}.`
              : ""}
          </p>
        </div>
        <p className="text-xs leading-relaxed text-zinc-500">
          No photos or session details were stored on our servers. Start over clears local browser
          storage immediately.
        </p>
      </div>

      <button
        type="button"
        onClick={resetSession}
        className="lens-tactile relative flex min-h-12 w-full items-center justify-center rounded-xl bg-white px-4 text-sm font-medium text-zinc-950 hover:bg-zinc-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
      >
        Start over
      </button>
    </section>
  );
}
