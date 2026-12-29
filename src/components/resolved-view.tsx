"use client";

import { CheckCircle2, RotateCcw } from "lucide-react";
import { useTriageStore } from "@/store/triage-store";

export function ResolvedView() {
  const completedCheckIds = useTriageStore((state) => state.completedCheckIds);
  const resetSession = useTriageStore((state) => state.resetSession);

  return (
    <section className="flex flex-1 flex-col justify-between gap-6 px-5 py-8">
      <div className="space-y-4">
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-400/25 bg-emerald-400/10 text-emerald-400">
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
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-zinc-950 transition hover:bg-emerald-400"
      >
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        <span>Start over</span>
      </button>
    </section>
  );
}
