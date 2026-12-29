"use client";

import { CheckCircle2, RotateCcw } from "lucide-react";
import { useTriageStore } from "@/store/triage-store";

export function ResolvedView() {
  const completedCheckIds = useTriageStore((state) => state.completedCheckIds);
  const resetSession = useTriageStore((state) => state.resetSession);

  return (
    <section className="relative flex flex-1 flex-col justify-between gap-6 overflow-hidden px-5 py-8">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-56 bg-[radial-gradient(ellipse_at_top,rgba(16,185,129,0.18),transparent_70%)]"
        aria-hidden="true"
      />
      <div className="relative space-y-4">
        <div className="lens-pop-in inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-400/30 bg-emerald-400/15 text-emerald-300 shadow-[0_0_28px_rgba(16,185,129,0.3)]">
          <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">All set!</h1>
        <p className="text-sm leading-relaxed text-zinc-300">
          Glad your PC is back up and running.
          {completedCheckIds.length > 0
            ? ` You wrapped up after ${completedCheckIds.length} safe check${completedCheckIds.length === 1 ? "" : "s"}.`
            : ""}
        </p>
        <p className="text-xs leading-relaxed text-zinc-500">
          No photos or session details were stored on our servers. Start over clears local browser
          storage immediately.
        </p>
      </div>

      <button
        type="button"
        onClick={resetSession}
        className="lens-tactile relative flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
      >
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        <span>Start over</span>
      </button>
    </section>
  );
}
