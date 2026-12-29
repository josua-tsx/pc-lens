"use client";

import { Lock } from "lucide-react";
import { getActiveStep, getPlaybookSteps, isInternalBranch } from "@/lib/playbook";
import { useTriageStore } from "@/store/triage-store";

export function PlaybookPanel() {
  const activeBranch = useTriageStore((state) => state.activeBranch);
  const currentStepIndex = useTriageStore((state) => state.currentStepIndex);
  const completedCheckIds = useTriageStore((state) => state.completedCheckIds);
  const safetyConfirmed = useTriageStore((state) => state.safetyConfirmed);

  const setSafetyConfirmed = useTriageStore((state) => state.setSafetyConfirmed);
  const advancePlaybookStep = useTriageStore((state) => state.advancePlaybookStep);
  const markResolved = useTriageStore((state) => state.markResolved);
  const escalateToHandoff = useTriageStore((state) => state.escalateToHandoff);

  if (!isInternalBranch(activeBranch)) {
    return null;
  }

  const steps = getPlaybookSteps(activeBranch);
  const activeStep = getActiveStep(activeBranch, currentStepIndex);

  if (!activeStep || steps.length === 0) {
    return null;
  }

  const safeIndex = Math.max(0, Math.min(currentStepIndex, steps.length - 1));
  const isLocked = activeStep.requiresPowerOff && !safetyConfirmed;
  const isLastStep = safeIndex === steps.length - 1;
  const branchLabel =
    activeBranch === "general_no_led" ? "Safe checks" : `${activeBranch} light checks`;

  return (
    <div className="space-y-3 border-t border-white/[0.08] pt-4">
      {/* Header row with branch & step counter */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-medium tracking-[0.12em] text-zinc-400 uppercase">
          {branchLabel}
        </span>
        <span className="font-mono text-[11px] text-zinc-400">
          {safeIndex + 1} / {steps.length}
        </span>
      </div>

      {/* Slim monochrome progress bar */}
      <div className="h-[2px] w-full overflow-hidden rounded-full bg-white/10" aria-hidden="true">
        <div
          className="h-full rounded-full bg-white transition-[width] duration-300 ease-out"
          style={{ width: `${((safeIndex + 1) / steps.length) * 100}%` }}
        />
      </div>

      {/* Inline Power-Off Safety Gate with monochrome tactile switch */}
      {activeStep.requiresPowerOff && (
        <label
          className={`lens-tactile flex cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3.5 ${
            safetyConfirmed
              ? "border-white/25 bg-white/[0.05]"
              : "border-amber-400/25 bg-amber-950/20"
          }`}
        >
          <input
            type="checkbox"
            checked={safetyConfirmed}
            onChange={(event) => setSafetyConfirmed(event.target.checked)}
            className="peer sr-only"
          />
          <div className="space-y-1">
            <p
              className={`text-xs font-medium ${
                safetyConfirmed ? "text-zinc-100" : "text-amber-200/90"
              }`}
            >
              {safetyConfirmed ? "Power-off check confirmed" : "Power off before touching inside"}
            </p>
            <p className="text-xs leading-relaxed text-zinc-400">
              PSU switch flipped to O (OFF) &amp; front power button pressed once
            </p>
          </div>
          <span
            aria-hidden="true"
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 ease-out peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-white ${
              safetyConfirmed ? "bg-white" : "bg-zinc-700"
            }`}
          >
            <span
              className={`h-6 w-6 rounded-full shadow-sm transition-transform duration-200 ease-out ${
                safetyConfirmed ? "translate-x-5 bg-zinc-950" : "translate-x-0 bg-zinc-200"
              }`}
            />
          </span>
        </label>
      )}

      {/* Locked state vs. single active step instructions */}
      {isLocked ? (
        <div
          key={`locked-${activeStep.id}`}
          data-testid="playbook-locked"
          className="lens-step-enter lens-surface flex items-center gap-2.5 rounded-2xl border border-white/[0.08] p-3.5 text-xs text-zinc-400"
        >
          <Lock
            strokeWidth={1.75}
            className="h-3.5 w-3.5 shrink-0 text-zinc-500"
            aria-hidden="true"
          />
          <span>
            Confirm power is off above to unlock:{" "}
            <strong className="font-medium text-zinc-200">{activeStep.title}</strong>
          </span>
        </div>
      ) : (
        <div
          key={activeStep.id}
          data-testid="playbook-active-step"
          className="lens-step-enter lens-surface space-y-4 rounded-2xl border border-white/[0.08] p-4"
        >
          <div className="space-y-1.5">
            <h3 className="text-base font-semibold tracking-tight text-zinc-50">
              {activeStep.title}
            </h3>
            <p className="text-sm leading-relaxed text-zinc-300">{activeStep.instruction}</p>
          </div>

          <div className="space-y-2.5 border-t border-white/[0.07] pt-3 text-xs leading-relaxed text-zinc-400">
            <div className="space-y-0.5">
              <p className="text-[10px] font-medium tracking-[0.12em] text-zinc-500 uppercase">
                Why this helps
              </p>
              <p className="text-zinc-300">{activeStep.whyItHelps}</p>
            </div>
            <div className="space-y-0.5">
              <p className="text-[10px] font-medium tracking-[0.12em] text-zinc-500 uppercase">
                What to look for
              </p>
              <p className="text-zinc-300">{activeStep.visualCue}</p>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={markResolved}
              className="lens-tactile flex min-h-12 w-full items-center justify-center rounded-xl bg-white px-4 text-sm font-medium text-zinc-950 hover:bg-zinc-200"
            >
              Fixed it!
            </button>

            <button
              type="button"
              onClick={advancePlaybookStep}
              className="lens-tactile flex min-h-11 w-full items-center justify-center rounded-xl border border-white/[0.1] bg-white/[0.06] px-4 text-sm font-medium text-zinc-100 hover:bg-white/[0.11]"
            >
              {isLastStep
                ? "Still no display → View hand-off card"
                : "Still no display → Next check"}
            </button>

            <button
              type="button"
              onClick={escalateToHandoff}
              className="w-full py-1.5 text-xs font-medium text-zinc-500 transition hover:text-zinc-200"
            >
              Still stuck
            </button>
          </div>
        </div>
      )}

      {completedCheckIds.length > 0 && (
        <p className="text-[11px] text-zinc-500">
          {completedCheckIds.length} check{completedCheckIds.length === 1 ? "" : "s"} completed so
          far
        </p>
      )}
    </div>
  );
}
