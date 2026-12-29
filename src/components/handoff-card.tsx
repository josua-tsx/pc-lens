"use client";

import { useMemo, useState } from "react";
import { Check, Copy } from "lucide-react";
import { PcLensLogo } from "@/components/pc-lens-logo";
import { formatHandoffSummary } from "@/lib/handoff";
import { useTriageStore } from "@/store/triage-store";

export function HandoffCard() {
  const symptomBucket = useTriageStore((state) => state.symptomBucket);
  const symptomText = useTriageStore((state) => state.symptomText);
  const backPanelSummary = useTriageStore((state) => state.backPanelSummary);
  const monitorCableConfirmed = useTriageStore((state) => state.monitorCableConfirmed);
  const lastScan = useTriageStore((state) => state.lastScan);
  const detectedPostCode = useTriageStore((state) => state.detectedPostCode);
  const detectedBeepPattern = useTriageStore((state) => state.detectedBeepPattern);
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
        detectedBeepPattern,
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
      detectedBeepPattern,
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
    <section className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-between gap-8 px-5 py-6 sm:justify-center sm:py-16">
      <div className="space-y-5">
        <header className="flex items-center gap-2.5">
          <PcLensLogo size={26} />
          <span className="text-[14.5px] font-semibold tracking-[-0.02em] text-[#f3f4f6]">
            PC Lens
          </span>
        </header>

        <div className="space-y-2">
          <p className="text-[12.5px] font-medium text-[#8f94a0]">Next step</p>
          <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.03em] text-[#f3f4f6]">
            Hand-off summary
          </h1>
          <p className="text-sm leading-relaxed text-[#aeb2bc]">
            Copy this quick recap for{" "}
            <span className="font-semibold text-[#f3f4f6]">r/buildapc</span> or a repair shop so you
            don&apos;t have to repeat every step.
          </p>
        </div>

        <div className="overflow-hidden rounded-2xl border border-white/[0.14] bg-[#0a0b0e] shadow-[0_20px_50px_-24px_rgba(0,0,0,0.95)]">
          <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#121318] px-3.5 py-2.5 text-xs">
            <span className="font-semibold text-[#f3f4f6]">Diagnostic recap</span>
            <span className="text-[#8f94a0]">Plain text</span>
          </div>
          <pre
            data-testid="handoff-summary"
            className="overflow-x-auto p-4 font-mono text-[11.5px] leading-[1.65] whitespace-pre-wrap text-[#f3f4f6]"
          >
            {summaryText}
          </pre>
        </div>
      </div>

      <div className="space-y-2.5">
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="lens-btn-chrome lens-tactile flex min-h-12 w-full items-center justify-center gap-2 rounded-[13px] px-4 text-sm font-semibold"
        >
          {copied ? (
            <>
              <Check strokeWidth={2} className="h-4 w-4" aria-hidden="true" />
              <span>Copied!</span>
            </>
          ) : (
            <>
              <Copy strokeWidth={1.75} className="h-4 w-4" aria-hidden="true" />
              <span>Copy summary</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={resetSession}
          className="lens-btn-titanium lens-tactile flex min-h-11 w-full items-center justify-center rounded-[13px] px-4 text-sm font-medium"
        >
          Start over
        </button>
      </div>
    </section>
  );
}
