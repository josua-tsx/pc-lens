"use client";

import { Lock, LocateFixed } from "lucide-react";
import type { DetectedPin } from "@/lib/contracts/scan";
import { getActiveStep, getPlaybookSteps, isInternalBranch } from "@/lib/playbook";
import { useTriageStore } from "@/store/triage-store";

function findMatchingLandmarkPin(stepId: string, pins: readonly DetectedPin[]): DetectedPin | null {
  let pattern: RegExp | null = null;
  if (stepId === "reseat-ram" || stepId === "single-stick-ram") {
    pattern = /ram|dimm|dram/i;
  } else if (stepId === "atx-24pin-power") {
    pattern = /24.?pin|atx/i;
  } else if (stepId === "cpu-8pin-power") {
    pattern = /8.?pin|eps|cpu.*power/i;
  } else if (stepId === "gpu-power-and-seat") {
    pattern = /gpu|pcie|12vhpwr|graphics/i;
  } else if (
    stepId === "boot-drive-cables" ||
    stepId === "m2-reseat" ||
    stepId === "sata-port-swap"
  ) {
    pattern = /m\.?2|sata|ssd|drive/i;
  } else if (stepId === "front-panel-pwr-sw") {
    pattern = /f_panel|jfp|front.?panel|pwr_sw/i;
  } else if (
    stepId === "cpu-fan-header" ||
    stepId === "fan-obstruction-check" ||
    stepId === "airflow-direction-check"
  ) {
    pattern = /cpu_fan|aio|fan|cooler/i;
  }
  if (!pattern) {
    return null;
  }
  return pins.find((pin) => pattern.test(pin.label)) ?? null;
}

export function PlaybookPanel() {
  const activeBranch = useTriageStore((state) => state.activeBranch);
  const currentStepIndex = useTriageStore((state) => state.currentStepIndex);
  const completedCheckIds = useTriageStore((state) => state.completedCheckIds);
  const safetyConfirmed = useTriageStore((state) => state.safetyConfirmed);
  const lastScan = useTriageStore((state) => state.lastScan);
  const selectedPinId = useTriageStore((state) => state.selectedPinId);

  const selectPin = useTriageStore((state) => state.selectPin);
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
    activeBranch === "general_no_led"
      ? "Safe checks"
      : activeBranch === "front_panel"
        ? "Front-panel power checks"
        : activeBranch === "cooling_airflow"
          ? "Cooling & fan checks"
          : activeBranch === "storage_missing"
            ? "SSD & drive checks"
            : `${activeBranch} light checks`;
  const matchingPin =
    lastScan && lastScan.sceneStatus === "ok"
      ? findMatchingLandmarkPin(activeStep.id, lastScan.pins)
      : null;

  return (
    <div className="space-y-3 border-t border-white/[0.08] pt-4">
      {/* Header row with branch & step counter */}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12.5px] font-medium text-[#aeb2bc]">{branchLabel}</span>
        <span className="text-xs text-[#8f94a0] tabular-nums">
          Step {safeIndex + 1} of {steps.length}
        </span>
      </div>

      {/* Slim chrome progress bar */}
      <div
        className="h-[3px] w-full overflow-hidden rounded-full bg-white/[0.08]"
        aria-hidden="true"
      >
        <div
          className="h-full rounded-full bg-gradient-to-r from-[#aeb2bc] to-white transition-[width] duration-300 ease-out"
          style={{ width: `${((safeIndex + 1) / steps.length) * 100}%` }}
        />
      </div>

      {/* Inline Power-Off Safety Gate with machined chrome switch */}
      {activeStep.requiresPowerOff && (
        <label
          className={`lens-tactile relative flex cursor-pointer items-center justify-between gap-3 rounded-[15px] p-3.5 ${
            safetyConfirmed
              ? "border border-white/10 bg-[#060709]"
              : "lens-card border-white/[0.14]"
          }`}
        >
          <input
            type="checkbox"
            checked={safetyConfirmed}
            onChange={(event) => setSafetyConfirmed(event.target.checked)}
            className="peer absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
          <div className="space-y-0.5">
            <p
              className={`text-[13px] font-medium ${
                safetyConfirmed ? "text-[#86efac]" : "text-[#f3f4f6]"
              }`}
            >
              {safetyConfirmed ? "Power-off check confirmed" : "Power off before touching inside"}
            </p>
            <p className="text-xs leading-relaxed text-[#aeb2bc]">
              PSU switch flipped to O (OFF) &amp; front power button pressed once
            </p>
          </div>
          <span
            aria-hidden="true"
            className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border p-[3px] transition-colors duration-200 ease-out peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-white ${
              safetyConfirmed ? "border-[#4ade80] bg-[#4ade80]" : "border-white/[0.18] bg-[#17181d]"
            }`}
          >
            <span
              className={`h-5 w-5 rounded-full shadow-[0_2px_6px_rgba(0,0,0,0.55)] transition-transform duration-200 ease-out ${
                safetyConfirmed ? "translate-x-5 bg-[#050507]" : "lens-pin-chrome translate-x-0"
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
          className="lens-step-enter flex items-center gap-2.5 rounded-[14px] border border-white/[0.08] bg-[#0a0b0e] p-3.5 text-[13px] text-[#8f94a0]"
        >
          <Lock
            strokeWidth={1.75}
            className="h-3.5 w-3.5 shrink-0 text-[#8f94a0]"
            aria-hidden="true"
          />
          <span>
            Confirm power is off above to unlock:{" "}
            <strong className="font-medium text-[#f3f4f6]">{activeStep.title}</strong>
          </span>
        </div>
      ) : (
        <div
          key={activeStep.id}
          data-testid="playbook-active-step"
          className="lens-step-enter lens-card space-y-4 rounded-2xl p-4"
        >
          <div className="space-y-1.5">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-[19px] font-semibold tracking-[-0.02em] text-[#f3f4f6]">
                {activeStep.title}
              </h3>
              {matchingPin && matchingPin.id !== selectedPinId && (
                <button
                  type="button"
                  onClick={() => selectPin(matchingPin.id)}
                  className="lens-tactile inline-flex shrink-0 items-center gap-1 rounded-[9px] border border-white/[0.12] bg-[#0a0b0e] px-2.5 py-1 text-[11.5px] font-medium text-[#aeb2bc] hover:border-white/25 hover:text-[#f3f4f6]"
                >
                  <LocateFixed className="h-3 w-3" aria-hidden="true" />
                  <span>Locate on photo</span>
                </button>
              )}
            </div>
            <p className="text-[13.5px] leading-relaxed text-[#aeb2bc]">{activeStep.instruction}</p>
          </div>

          <div className="space-y-2.5 border-t border-white/[0.08] pt-3 text-xs leading-relaxed">
            <div className="space-y-0.5">
              <p className="text-[11.5px] font-semibold text-[#8f94a0]">Why this helps</p>
              <p className="text-[#f3f4f6]">{activeStep.whyItHelps}</p>
            </div>
            <div className="space-y-0.5">
              <p className="text-[11.5px] font-semibold text-[#8f94a0]">What to look for</p>
              <p className="text-[#f3f4f6]">{activeStep.visualCue}</p>
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={markResolved}
              className="lens-btn-chrome lens-tactile flex min-h-12 w-full items-center justify-center rounded-xl px-4 text-sm font-semibold"
            >
              Fixed it!
            </button>

            <button
              type="button"
              onClick={advancePlaybookStep}
              className="lens-btn-titanium lens-tactile flex min-h-11 w-full items-center justify-center rounded-xl px-4 text-[13.5px] font-medium"
            >
              {isLastStep
                ? "Still no display → View hand-off card"
                : "Still no display → Next check"}
            </button>

            <button
              type="button"
              onClick={escalateToHandoff}
              className="w-full py-1.5 text-[12.5px] font-medium text-[#8f94a0] transition hover:text-[#f3f4f6]"
            >
              Still stuck
            </button>
          </div>
        </div>
      )}

      {completedCheckIds.length > 0 && (
        <p className="text-[11.5px] text-[#8f94a0] tabular-nums">
          {completedCheckIds.length} check{completedCheckIds.length === 1 ? "" : "s"} completed so
          far
        </p>
      )}
    </div>
  );
}
