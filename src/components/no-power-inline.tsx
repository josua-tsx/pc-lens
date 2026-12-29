"use client";

import { ArrowLeft, CheckCircle2, MonitorOff, PlugZap, ShieldAlert } from "lucide-react";
import { useTriageStore } from "@/store/triage-store";

export function NoPowerInline() {
  const resolveNoPowerFixed = useTriageStore((state) => state.resolveNoPowerFixed);
  const advanceNoPowerToBackPanel = useTriageStore((state) => state.advanceNoPowerToBackPanel);
  const escalateNoPowerToHandoff = useTriageStore((state) => state.escalateNoPowerToHandoff);
  const resetSession = useTriageStore((state) => state.resetSession);

  return (
    <section className="flex flex-1 flex-col justify-between gap-6 px-5 py-8">
      <div className="space-y-6">
        <button
          type="button"
          onClick={resetSession}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-zinc-400 transition hover:text-zinc-200"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Start over</span>
        </button>

        <header className="space-y-2">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-rose-400/20 bg-rose-400/10 text-rose-400">
            <PlugZap className="h-5 w-5" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">Quick power check</h1>
          <p className="text-sm text-zinc-400">
            Before opening anything, check these two external power points:
          </p>
        </header>

        <ol className="lens-stagger space-y-3">
          <li className="lens-surface flex items-start gap-3 rounded-2xl border border-white/[0.08] p-4">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-xs font-semibold text-zinc-200">
              1
            </span>
            <div className="space-y-1">
              <p className="text-sm font-medium text-zinc-100">
                Check the wall outlet & power cord
              </p>
              <p className="text-xs leading-relaxed text-zinc-400">
                Make sure the cable is pushed firmly into both the PC and a working wall outlet (or
                a switched-on surge protector).
              </p>
            </div>
          </li>

          <li className="lens-surface flex items-start gap-3 rounded-2xl border border-white/[0.08] p-4">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-xs font-semibold text-zinc-200">
              2
            </span>
            <div className="space-y-1">
              <p className="text-sm font-medium text-zinc-100">
                Flip the rear PSU switch to I (ON)
              </p>
              <p className="text-xs leading-relaxed text-zinc-400">
                On the back of the PC near the power cable, toggle the rocker switch to{" "}
                <strong className="text-zinc-200">I (ON)</strong>, then press the front power button
                once.
              </p>
            </div>
          </li>
        </ol>
      </div>

      <div className="space-y-2.5">
        <button
          type="button"
          onClick={resolveNoPowerFixed}
          className="lens-tactile flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-medium text-zinc-950 hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
        >
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
          <span>Fixed it!</span>
        </button>
        <button
          type="button"
          onClick={advanceNoPowerToBackPanel}
          className="lens-tactile flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-zinc-900 px-4 text-sm font-medium text-zinc-100 hover:border-white/30 hover:bg-zinc-800"
        >
          <MonitorOff className="h-4 w-4 text-sky-400" aria-hidden="true" />
          <span>Fans spin now, screen still black</span>
        </button>
        <button
          type="button"
          onClick={escalateNoPowerToHandoff}
          className="lens-tactile flex min-h-12 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-transparent px-4 text-sm font-medium text-zinc-400 hover:border-white/20 hover:text-zinc-200"
        >
          <ShieldAlert className="h-4 w-4" aria-hidden="true" />
          <span>Still won&apos;t power on</span>
        </button>
      </div>
    </section>
  );
}
