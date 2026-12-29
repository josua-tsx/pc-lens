"use client";

import {
  ArrowRight,
  CheckCircle2,
  Eye,
  Lightbulb,
  Lock,
  PowerOff,
  ShieldCheck,
} from "lucide-react";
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
    <div className="space-y-3 border-t border-zinc-800/80 pt-3.5">
      {/* Header row with branch & step counter */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold tracking-wide text-zinc-300 uppercase">
          {branchLabel}
        </span>
        <span className="rounded-full bg-zinc-800 px-2.5 py-0.5 text-[11px] font-medium text-zinc-300">
          Step {safeIndex + 1} of {steps.length}
        </span>
      </div>

      {/* Inline Power-Off Safety Gate with animated tactile switch */}
      {activeStep.requiresPowerOff && (
        <label
          className={`lens-tactile flex cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3.5 ${
            safetyConfirmed
              ? "border-emerald-500/45 bg-emerald-950/30 shadow-[0_0_24px_rgba(16,185,129,0.12)]"
              : "border-amber-500/40 bg-amber-950/25"
          }`}
        >
          <input
            type="checkbox"
            checked={safetyConfirmed}
            onChange={(event) => setSafetyConfirmed(event.target.checked)}
            className="peer sr-only"
          />
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 text-xs font-semibold">
              {safetyConfirmed ? (
                <>
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                  <span className="text-emerald-200">Power-off check confirmed</span>
                </>
              ) : (
                <>
                  <PowerOff className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                  <span className="text-amber-200">Power off before touching inside</span>
                </>
              )}
            </div>
            <p className="text-xs leading-relaxed text-zinc-200">
              PSU switch flipped to O (OFF) &amp; front power button pressed once
            </p>
          </div>
          <span
            aria-hidden="true"
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200 ease-out peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-emerald-400 ${
              safetyConfirmed ? "bg-emerald-500" : "bg-zinc-700"
            }`}
          >
            <span
              className={`h-6 w-6 rounded-full bg-white shadow-sm transition-transform duration-200 ease-out ${
                safetyConfirmed ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </span>
        </label>
      )}

      {/* Slim animated progress track */}
      <div className="h-1 w-full overflow-hidden rounded-full bg-zinc-800/90" aria-hidden="true">
        <div
          className="h-full rounded-full bg-emerald-400 transition-[width] duration-300 ease-out"
          style={{ width: `${((safeIndex + 1) / steps.length) * 100}%` }}
        />
      </div>

      {/* Locked state vs. single active step instructions */}
      {isLocked ? (
        <div
          key={`locked-${activeStep.id}`}
          data-testid="playbook-locked"
          className="lens-step-enter lens-surface flex items-center gap-2.5 rounded-2xl border border-white/[0.08] p-3.5 text-xs text-zinc-400"
        >
          <Lock className="h-4 w-4 shrink-0 text-zinc-500" aria-hidden="true" />
          <span>
            Confirm power is off above to unlock:{" "}
            <strong className="font-medium text-zinc-200">{activeStep.title}</strong>
          </span>
        </div>
      ) : (
        <div
          key={activeStep.id}
          data-testid="playbook-active-step"
          className="lens-step-enter lens-surface space-y-3 rounded-2xl border border-white/[0.08] p-4"
        >
          <h3 className="text-base font-semibold text-zinc-50">{activeStep.title}</h3>
          <p className="text-sm leading-relaxed text-zinc-200">{activeStep.instruction}</p>

          <div className="space-y-2 rounded-xl bg-zinc-950/70 p-3 text-xs leading-relaxed text-zinc-300">
            <div className="flex items-start gap-2">
              <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
              <span>
                <strong className="font-medium text-zinc-200">Why this helps:</strong>{" "}
                {activeStep.whyItHelps}
              </span>
            </div>
            <div className="flex items-start gap-2">
              <Eye className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
              <span>
                <strong className="font-medium text-zinc-200">Visual cue:</strong>{" "}
                {activeStep.visualCue}
              </span>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={markResolved}
              className="lens-tactile flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-zinc-950 hover:bg-emerald-400"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Fixed it!</span>
            </button>

            <button
              type="button"
              onClick={advancePlaybookStep}
              className="lens-tactile flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-zinc-900 px-4 text-sm font-medium text-zinc-100 hover:border-white/30 hover:bg-zinc-800"
            >
              <span>
                {isLastStep
                  ? "Still no display → View hand-off card"
                  : "Still no display → Next check"}
              </span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={escalateToHandoff}
              className="w-full py-1.5 text-xs font-medium text-zinc-400 underline-offset-4 hover:text-zinc-200 hover:underline"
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
