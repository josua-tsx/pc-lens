"use client";

import { useTriageStore } from "@/store/triage-store";

export function UnsupportedNotice() {
  const reason = useTriageStore((state) => state.unsupportedReason);
  const returnToSymptomPicker = useTriageStore((state) => state.returnToSymptomPicker);

  return (
    <section className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-between gap-8 px-5 py-8 sm:justify-center sm:py-16">
      <div className="space-y-5">
        <p className="text-[11px] font-medium tracking-[0.14em] text-zinc-500 uppercase">
          Out of scope
        </p>
        <div className="space-y-2.5">
          <h1 className="text-[26px] leading-tight font-semibold tracking-tight text-zinc-50">
            That&apos;s outside PC Lens v1 scope
          </h1>
          <p className="text-sm leading-relaxed text-zinc-400">
            {reason ??
              "Right now, PC Lens focuses on desktop PCs that won't power on, show no display, or have a glowing motherboard debug light."}
          </p>
        </div>
        <div className="lens-surface rounded-2xl border border-white/[0.08] p-4 text-[13px] leading-relaxed text-zinc-400">
          We don&apos;t cover software crashes (like Windows BSOD), driver issues, Wi-Fi, or laptop
          repairs yet. If your desktop actually has a black screen or debug light, head back and
          pick a quick option.
        </div>
      </div>

      <button
        type="button"
        onClick={returnToSymptomPicker}
        className="lens-tactile flex min-h-12 w-full items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.06] px-4 text-sm font-medium text-zinc-100 hover:bg-white/[0.11]"
      >
        Back to symptoms
      </button>
    </section>
  );
}
