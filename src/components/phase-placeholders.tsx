"use client";

import { Camera, CheckCircle2, ClipboardList, RotateCcw } from "lucide-react";
import { useTriageStore } from "@/store/triage-store";

export function CameraPlaceholder() {
  const scanMode = useTriageStore((state) => state.scanMode);
  const resetSession = useTriageStore((state) => state.resetSession);

  const label = scanMode === "inside_case" ? "Inside-case scan" : "Back-of-PC scan";
  const hint =
    scanMode === "inside_case"
      ? "Camera & photo upload for motherboard debug LEDs arrive in Slices 2–3."
      : "Camera & photo upload for back-panel cable framing arrive in Slices 2–3.";

  return (
    <section className="flex flex-1 flex-col justify-between gap-6 px-5 py-8">
      <div className="space-y-4">
        <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/20 bg-sky-400/10 text-sky-400">
          <Camera className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">{label}</h1>
        <p className="text-sm leading-relaxed text-zinc-400">{hint}</p>
      </div>

      <button
        type="button"
        onClick={resetSession}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 text-sm font-medium text-zinc-100 transition hover:border-zinc-500 hover:bg-zinc-800"
      >
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        <span>Start over</span>
      </button>
    </section>
  );
}

export function ResolvedPlaceholder() {
  const resetSession = useTriageStore((state) => state.resetSession);

  return (
    <section className="flex flex-1 flex-col justify-between gap-6 px-5 py-8">
      <div className="space-y-4">
        <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-400/20 bg-emerald-400/10 text-emerald-400">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">All set!</h1>
        <p className="text-sm leading-relaxed text-zinc-400">
          Glad your PC is back up and running. No photos or session details were stored on our
          servers.
        </p>
      </div>

      <button
        type="button"
        onClick={resetSession}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-medium text-zinc-950 transition hover:bg-emerald-400"
      >
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        <span>Start over</span>
      </button>
    </section>
  );
}

export function HandoffPlaceholder() {
  const activeBranch = useTriageStore((state) => state.activeBranch);
  const resetSession = useTriageStore((state) => state.resetSession);

  return (
    <section className="flex flex-1 flex-col justify-between gap-6 px-5 py-8">
      <div className="space-y-4">
        <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-amber-400/20 bg-amber-400/10 text-amber-400">
          <ClipboardList className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">Hand-off summary</h1>
        <p className="text-sm leading-relaxed text-zinc-400">
          The copyable r/buildapc &amp; repair-shop hand-off card for{" "}
          <span className="font-medium text-zinc-200">{activeBranch ?? "this check"}</span> arrives
          in Slice 4.
        </p>
      </div>

      <button
        type="button"
        onClick={resetSession}
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 text-sm font-medium text-zinc-100 transition hover:border-zinc-500 hover:bg-zinc-800"
      >
        <RotateCcw className="h-4 w-4" aria-hidden="true" />
        <span>Start over</span>
      </button>
    </section>
  );
}
