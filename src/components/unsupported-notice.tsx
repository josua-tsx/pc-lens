"use client";

import { ArrowLeft, Info } from "lucide-react";
import { useTriageStore } from "@/store/triage-store";

export function UnsupportedNotice() {
  const reason = useTriageStore((state) => state.unsupportedReason);
  const returnToSymptomPicker = useTriageStore((state) => state.returnToSymptomPicker);

  return (
    <section className="flex flex-1 flex-col justify-between gap-6 px-5 py-8">
      <div className="space-y-5">
        <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-zinc-700 bg-zinc-900 text-zinc-300">
          <Info className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">
            That&apos;s outside PC Lens v1 scope
          </h1>
          <p className="text-sm leading-relaxed text-zinc-400">
            {reason ??
              "Right now, PC Lens focuses on desktop PCs that won't power on, show no display, or have a glowing motherboard debug light."}
          </p>
        </div>
        <div className="lens-surface rounded-2xl border border-white/[0.08] p-4 text-xs leading-relaxed text-zinc-300">
          We don&apos;t cover software crashes (like Windows BSOD), driver issues, Wi-Fi, or laptop
          repairs yet. If your desktop actually has a black screen or debug light, head back and
          pick a quick option.
        </div>
      </div>

      <button
        type="button"
        onClick={returnToSymptomPicker}
        className="lens-tactile flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-zinc-900 px-4 text-sm font-medium text-zinc-100 hover:border-white/30 hover:bg-zinc-800"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to symptoms</span>
      </button>
    </section>
  );
}
