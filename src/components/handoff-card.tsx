"use client";

import { useMemo, useState } from "react";
import { Check, ClipboardList, Copy, RotateCcw } from "lucide-react";
import { formatHandoffSummary } from "@/lib/handoff";
import { useTriageStore } from "@/store/triage-store";

export function HandoffCard() {
  const symptomBucket = useTriageStore((state) => state.symptomBucket);
  const symptomText = useTriageStore((state) => state.symptomText);
  const backPanelSummary = useTriageStore((state) => state.backPanelSummary);
  const monitorCableConfirmed = useTriageStore((state) => state.monitorCableConfirmed);
  const lastScan = useTriageStore((state) => state.lastScan);
  const detectedPostCode = useTriageStore((state) => state.detectedPostCode);
  const activeBranch = useTriageStore((state) => state.activeBranch);
  const completedCheckIds = useTriageStore((state) => state.completedCheckIds);
  const resetSession = useTriageStore((state) => state.resetSession);

  const [copied, setCopied] = useState(false);

  const summaryText = useMemo(
    () =>
      formatHandoffSummary({
        symptomBucket,
        symptomText,
        backPanelSummary,
        monitorCableConfirmed,
        lastScan,
        detectedPostCode,
        activeBranch,
        completedCheckIds,
      }),
    [
      symptomBucket,
      symptomText,
      backPanelSummary,
      monitorCableConfirmed,
      lastScan,
      detectedPostCode,
      activeBranch,
      completedCheckIds,
    ],
  );

  async function handleCopy() {
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(summaryText);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
        return;
      }
    } catch {
      // Fall through to legacy textarea copy fallback.
    }

    try {
      const textarea = document.createElement("textarea");
      textarea.value = summaryText;
      textarea.setAttribute("readonly", "");
      textarea.style.position = "absolute";
      textarea.style.left = "-9999px";
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="flex flex-1 flex-col justify-between gap-6 px-5 py-8">
      <div className="space-y-4">
        <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-amber-400/25 bg-amber-400/10 text-amber-400">
          <ClipboardList className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">Hand-off summary</h1>
          <p className="text-sm leading-relaxed text-zinc-400">
            Copy this quick recap for <span className="text-zinc-200">r/buildapc</span> or a local
            repair shop so you don&apos;t have to repeat every step.
          </p>
        </div>

        <pre
          data-testid="handoff-summary"
          className="lens-surface overflow-x-auto rounded-2xl border border-white/[0.08] p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap text-zinc-200"
        >
          {summaryText}
        </pre>
      </div>

      <div className="space-y-2.5">
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="lens-tactile flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
        >
          {copied ? (
            <>
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Copied!</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4" aria-hidden="true" />
              <span>Copy summary</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={resetSession}
          className="lens-tactile flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-zinc-900 px-4 text-sm font-medium text-zinc-100 hover:border-white/30 hover:bg-zinc-800"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          <span>Start over</span>
        </button>
      </div>
    </section>
  );
}
