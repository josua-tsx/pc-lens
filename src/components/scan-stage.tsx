"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  Camera,
  CheckCircle2,
  ChevronDown,
  HelpCircle,
  Loader2,
  RefreshCw,
  RotateCcw,
} from "lucide-react";
import { AskDrawer } from "@/components/ask-drawer";
import { PlaybookPanel } from "@/components/playbook-panel";
import type { DetectedPin, LedLabel } from "@/lib/contracts/scan";
import { projectBoxToPin, type Dimensions } from "@/lib/pin-projection";
import { getPlaybookSteps, isInternalBranch } from "@/lib/playbook";
import { runPhotoScan } from "@/lib/scan-client";
import { useTriageStore } from "@/store/triage-store";

const MANUAL_LED_OPTIONS: readonly LedLabel[] = ["CPU", "DRAM", "VGA", "BOOT"];

function pinColorClass(kind: DetectedPin["kind"], isSelected: boolean): string {
  const ring = isSelected
    ? "scale-110 ring-4 ring-white/40 border-white"
    : "border-white/70 hover:scale-105";
  switch (kind) {
    case "display_cable":
      return `bg-sky-400 text-zinc-950 shadow-[0_0_20px_rgba(56,189,248,0.85)] ${ring}`;
    case "debug_led":
      return `bg-amber-400 text-zinc-950 shadow-[0_0_20px_rgba(251,191,36,0.9)] ${ring}`;
    case "post_code":
      return `bg-violet-400 text-zinc-950 shadow-[0_0_20px_rgba(167,139,250,0.85)] ${ring}`;
    default:
      return `bg-emerald-400 text-zinc-950 shadow-[0_0_18px_rgba(52,211,153,0.75)] ${ring}`;
  }
}

export function ScanStage() {
  const activePhotoDataUrl = useTriageStore((state) => state.activePhotoDataUrl);
  const photoMissingOnReload = useTriageStore((state) => state.photoMissingOnReload);
  const lastScan = useTriageStore((state) => state.lastScan);
  const selectedPinId = useTriageStore((state) => state.selectedPinId);
  const monitorCableConfirmed = useTriageStore((state) => state.monitorCableConfirmed);
  const activeBranch = useTriageStore((state) => state.activeBranch);
  const currentStepIndex = useTriageStore((state) => state.currentStepIndex);
  const detectedPostCode = useTriageStore((state) => state.detectedPostCode);
  const isScanning = useTriageStore((state) => state.isScanning);
  const scanError = useTriageStore((state) => state.scanError);
  const isAskOpen = useTriageStore((state) => state.isAskOpen);

  const selectPin = useTriageStore((state) => state.selectPin);
  const confirmMonitorCable = useTriageStore((state) => state.confirmMonitorCable);
  const selectManualLedLabel = useTriageStore((state) => state.selectManualLedLabel);
  const continueWithSafeChecks = useTriageStore((state) => state.continueWithSafeChecks);
  const openCamera = useTriageStore((state) => state.openCamera);
  const advanceBackPanelCableToInsideCase = useTriageStore(
    (state) => state.advanceBackPanelCableToInsideCase,
  );
  const setScanning = useTriageStore((state) => state.setScanning);
  const setScanError = useTriageStore((state) => state.setScanError);
  const applyScanResult = useTriageStore((state) => state.applyScanResult);
  const setAskOpen = useTriageStore((state) => state.setAskOpen);
  const markResolved = useTriageStore((state) => state.markResolved);
  const escalateToHandoff = useTriageStore((state) => state.escalateToHandoff);
  const resetSession = useTriageStore((state) => state.resetSession);

  const [sheetExpanded, setSheetExpanded] = useState(true);
  const [containerSize, setContainerSize] = useState<Dimensions>({ width: 0, height: 0 });
  const [naturalSize, setNaturalSize] = useState<Dimensions>({ width: 0, height: 0 });
  const stageRef = useRef<HTMLDivElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (entry) {
        setContainerSize({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  const pins = useMemo(() => {
    if (!lastScan || lastScan.sceneStatus !== "ok") {
      return [];
    }
    return [...lastScan.pins].sort((a, b) => a.priority - b.priority);
  }, [lastScan]);

  const selectedPin = useMemo(
    () => pins.find((pin) => pin.id === selectedPinId) ?? pins[0] ?? null,
    [pins, selectedPinId],
  );

  const activeStepTitle = useMemo(() => {
    const steps = getPlaybookSteps(activeBranch);
    if (steps.length === 0) {
      return null;
    }
    const safeIndex = Math.max(0, Math.min(currentStepIndex, steps.length - 1));
    return steps[safeIndex]?.title ?? null;
  }, [activeBranch, currentStepIndex]);

  async function handleRetryScan() {
    if (!activePhotoDataUrl || !lastScan || isScanning) {
      return;
    }
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setScanning(true);
    setScanError(null);

    const result = await runPhotoScan({
      mode: lastScan.mode,
      dataUrl: activePhotoDataUrl,
      mimeType: "image/jpeg",
      signal: controller.signal,
    });

    if (result.ok) {
      applyScanResult(result.data);
    } else if (!result.aborted) {
      setScanError(result.error);
    }
  }

  if (!lastScan && !isInternalBranch(activeBranch)) {
    return null;
  }

  const effectiveMode = lastScan?.mode ?? "inside_case";
  const isBackPanel = effectiveMode === "back_panel";
  const isBackPanelCableSuspect =
    lastScan?.sceneStatus === "ok" &&
    isBackPanel &&
    lastScan.hasDiscreteGpu === true &&
    lastScan.displayCableLocation === "motherboard";
  const showPlaybook =
    isInternalBranch(activeBranch) && (!lastScan || lastScan.sceneStatus === "ok");
  const askDisabled = photoMissingOnReload || !activePhotoDataUrl;

  return (
    <section
      data-photo-missing={photoMissingOnReload ? "true" : "false"}
      className="relative flex min-h-dvh flex-1 flex-col bg-zinc-950"
    >
      {/* Floating top bar over full-bleed photo stage */}
      <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 bg-gradient-to-b from-black/75 via-black/35 to-transparent px-4 pt-3 pb-6">
        <button
          type="button"
          onClick={() => openCamera(effectiveMode)}
          className="lens-tactile inline-flex min-h-9 items-center gap-1.5 rounded-full bg-black/50 px-3 text-xs font-medium text-zinc-100 ring-1 ring-white/15 backdrop-blur-xl hover:bg-black/75"
        >
          <Camera className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
          <span>Retake</span>
        </button>

        <span className="rounded-full bg-black/50 px-3 py-1 text-[11px] font-medium text-zinc-200 ring-1 ring-white/15 backdrop-blur-xl">
          {isBackPanel
            ? "Back of PC"
            : effectiveMode === "led_closeup"
              ? "LED close-up"
              : "Inside case"}
        </span>

        <button
          type="button"
          onClick={resetSession}
          aria-label="Start over"
          className="lens-tactile inline-flex min-h-9 items-center gap-1.5 rounded-full bg-black/50 px-3 text-xs font-medium text-zinc-200 ring-1 ring-white/15 backdrop-blur-xl hover:bg-black/75 hover:text-zinc-50"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">Start over</span>
        </button>
      </header>

      {/* Frozen Photo Stage */}
      <div
        ref={stageRef}
        className="relative flex min-h-[260px] flex-1 items-center justify-center overflow-hidden bg-black pt-12"
      >
        {activePhotoDataUrl ? (
          <img
            src={activePhotoDataUrl}
            alt="Captured PC photo"
            onLoad={(event) => {
              const img = event.currentTarget;
              setNaturalSize({
                width: img.naturalWidth,
                height: img.naturalHeight,
              });
            }}
            className="max-h-[58dvh] w-full object-contain select-none"
          />
        ) : photoMissingOnReload ? (
          <div
            role="status"
            data-testid="photo-missing-banner"
            className="mx-5 flex flex-col items-center gap-3 rounded-2xl border border-amber-500/30 bg-amber-950/25 p-5 text-center"
          >
            <AlertCircle className="h-6 w-6 text-amber-400" aria-hidden="true" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-amber-100">
                Your saved photo was cleared by the browser
              </p>
              <p className="text-xs leading-relaxed text-zinc-300">
                Your active step and checklist are still safe below. Retake a photo if you want to
                re-scan or use Ask later.
              </p>
            </div>
            <button
              type="button"
              onClick={() => openCamera(effectiveMode)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 text-xs font-semibold text-zinc-950 transition hover:bg-amber-300"
            >
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Retake photo</span>
            </button>
          </div>
        ) : null}

        {/* Glowing circular tappable pins (hidden when photo is missing) */}
        {activePhotoDataUrl &&
          pins.map((pin, index) => {
            const projected = projectBoxToPin(pin.box_2d, containerSize, naturalSize);
            const isSelected = selectedPin?.id === pin.id;
            return (
              <button
                key={pin.id}
                type="button"
                onClick={() => {
                  selectPin(pin.id);
                  setSheetExpanded(true);
                }}
                aria-label={`Pin: ${pin.label}`}
                aria-pressed={isSelected}
                style={
                  {
                    left: `${projected.leftPct}%`,
                    top: `${projected.topPct}%`,
                    "--pin-index": index,
                  } as React.CSSProperties
                }
                className={`lens-pin-drop lens-tactile absolute flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                  isSelected ? "lens-pin-radar z-10" : "z-0"
                } ${pinColorClass(pin.kind, isSelected)}`}
              >
                <span>{pin.priority}</span>
              </button>
            );
          })}

        {isScanning && (
          <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 overflow-hidden bg-zinc-950/60 text-zinc-100 backdrop-blur-[1px]">
            <div className="lens-scan-beam" aria-hidden="true" />
            <div className="relative z-10 inline-flex items-center gap-2 rounded-full bg-black/65 px-3.5 py-1.5 text-xs font-medium ring-1 ring-white/15 backdrop-blur-md">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" aria-hidden="true" />
              <span>Re-scanning photo...</span>
            </div>
          </div>
        )}
      </div>

      {/* Collapsible Maps-style Bottom Sheet */}
      <div className="lens-sheet-enter relative z-20 -mt-5 rounded-t-[1.75rem] border-t border-white/10 bg-zinc-950/92 px-5 pt-2.5 pb-6 shadow-[0_-20px_50px_rgba(0,0,0,0.75)] backdrop-blur-2xl">
        <div className="mb-3 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setSheetExpanded((prev) => !prev)}
            aria-expanded={sheetExpanded}
            className="flex flex-1 items-center gap-1.5 py-1 text-zinc-500 transition hover:text-zinc-300"
          >
            <span className="h-1 w-10 rounded-full bg-zinc-600/80" aria-hidden="true" />
            <span className="sr-only">Toggle details sheet</span>
            <ChevronDown
              className={`h-3.5 w-3.5 transition-transform duration-300 ease-out ${
                sheetExpanded ? "" : "rotate-180"
              }`}
              aria-hidden="true"
            />
          </button>

          <button
            type="button"
            disabled={askDisabled}
            aria-expanded={isAskOpen}
            title={
              askDisabled
                ? "Retake a photo to ask a question about it."
                : "Ask a question about this photo"
            }
            onClick={() => {
              setSheetExpanded(true);
              setAskOpen(!isAskOpen);
            }}
            className={`lens-tactile inline-flex min-h-8 shrink-0 items-center gap-1 rounded-full border px-2.5 text-xs font-medium ${
              isAskOpen
                ? "border-sky-400 bg-sky-400/20 text-sky-100 shadow-[0_0_16px_rgba(56,189,248,0.2)]"
                : "border-white/15 bg-zinc-900/90 text-zinc-200 hover:border-sky-400/60 hover:text-sky-100"
            } disabled:cursor-not-allowed disabled:opacity-45`}
          >
            <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
            <span>? Ask</span>
          </button>
        </div>

        {sheetExpanded && <AskDrawer pinContext={selectedPin} activeStepTitle={activeStepTitle} />}

        {scanError && (
          <div
            role="alert"
            className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-950/40 p-3 text-xs text-rose-100"
          >
            <span>{scanError}</span>
            <button
              type="button"
              disabled={isScanning}
              onClick={() => void handleRetryScan()}
              className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg bg-rose-500 px-2.5 font-semibold text-zinc-950 hover:bg-rose-400"
            >
              <RefreshCw className="h-3 w-3" aria-hidden="true" />
              <span>Try again</span>
            </button>
          </div>
        )}

        {sheetExpanded && (
          <div className="space-y-4">
            {/* Non-ok sceneStatus: calm retake guidance with zero pins */}
            {lastScan && lastScan.sceneStatus !== "ok" && (
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <AlertCircle
                    className="mt-0.5 h-5 w-5 shrink-0 text-amber-400"
                    aria-hidden="true"
                  />
                  <div className="space-y-1">
                    <h2 className="text-base font-semibold text-zinc-50">
                      Let&apos;s retake that photo
                    </h2>
                    <p className="text-sm leading-relaxed text-zinc-300">{lastScan.framingHint}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => openCamera(lastScan.mode)}
                  className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-medium text-zinc-950 transition hover:bg-emerald-400"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  <span>Retake photo</span>
                </button>
              </div>
            )}

            {/* Selected pin header */}
            {lastScan?.sceneStatus === "ok" && selectedPin && (
              <div key={selectedPin.id} className="lens-step-enter space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-zinc-50">{selectedPin.label}</h2>
                  <span className="rounded-full bg-white/[0.08] px-2.5 py-0.5 text-[11px] font-medium text-zinc-200">
                    Pin #{selectedPin.priority}
                  </span>
                </div>
                <p className="text-sm leading-relaxed text-zinc-300">{selectedPin.summary}</p>
              </div>
            )}

            {/* Back-panel: discrete GPU + cable in motherboard */}
            {isBackPanelCableSuspect && monitorCableConfirmed === null && (
              <div className="space-y-3 rounded-2xl border border-sky-500/30 bg-sky-950/30 p-3.5">
                <p className="text-sm font-medium text-sky-100">
                  Is the highlighted cable going to your monitor?
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => confirmMonitorCable(true)}
                    className="min-h-11 rounded-xl bg-sky-400 px-3 text-sm font-semibold text-zinc-950 transition hover:bg-sky-300"
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => confirmMonitorCable(false)}
                    className="min-h-11 rounded-xl border border-zinc-700 bg-zinc-900 px-3 text-sm font-medium text-zinc-100 transition hover:border-zinc-500"
                  >
                    No
                  </button>
                </div>
              </div>
            )}

            {isBackPanelCableSuspect && monitorCableConfirmed === true && (
              <div className="space-y-3">
                <div className="rounded-2xl border border-emerald-500/30 bg-emerald-950/30 p-3.5 text-sm leading-relaxed text-emerald-100">
                  Unplug this monitor cable from the upper motherboard area and plug it into the
                  horizontal ports on your dedicated graphics card lower down.
                </div>
                <button
                  type="button"
                  onClick={markResolved}
                  className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-medium text-zinc-950 transition hover:bg-emerald-400"
                >
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Fixed it!</span>
                </button>
                <button
                  type="button"
                  onClick={advanceBackPanelCableToInsideCase}
                  className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 text-sm font-medium text-zinc-100 transition hover:border-zinc-500"
                >
                  <span>Still no display → Scan inside case</span>
                </button>
                <button
                  type="button"
                  onClick={escalateToHandoff}
                  className="w-full py-1.5 text-xs font-medium text-zinc-400 underline-offset-4 hover:text-zinc-200 hover:underline"
                >
                  Still stuck
                </button>
              </div>
            )}

            {isBackPanel &&
              lastScan?.sceneStatus === "ok" &&
              isBackPanelCableSuspect &&
              monitorCableConfirmed === false && (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => openCamera("back_panel")}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 text-sm font-medium text-zinc-100 transition hover:border-zinc-500"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    <span>Retake back-of-PC photo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openCamera("inside_case")}
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-medium text-zinc-950 transition hover:bg-emerald-400"
                  >
                    <span>Scan inside case</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}

            {/* Back-panel: unclear cable or already in GPU or iGPU-only */}
            {isBackPanel && lastScan?.sceneStatus === "ok" && !isBackPanelCableSuspect && (
              <div className="space-y-2.5">
                {lastScan.displayCableLocation === "unclear" && (
                  <button
                    type="button"
                    onClick={() => openCamera("back_panel")}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 text-sm font-medium text-zinc-100 transition hover:border-zinc-500"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    <span>Retake back-of-PC photo</span>
                  </button>
                )}
                {lastScan.hasDiscreteGpu === false && (
                  <p className="text-xs text-zinc-400">
                    No separate graphics card detected (looks like integrated graphics). Let&apos;s
                    check inside the case next.
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => openCamera("inside_case")}
                  className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-medium text-zinc-950 transition hover:bg-emerald-400"
                >
                  <span>Scan inside case</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}

            {/* Inside-case / close-up: legible LED badge */}
            {!isBackPanel &&
              lastScan?.sceneStatus === "ok" &&
              lastScan.ledStatus === "legible" &&
              lastScan.ledLabel && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-950/30 px-3 py-2 text-xs font-medium text-amber-100">
                  Detected <span className="font-bold">{lastScan.ledLabel}</span> debug light
                </div>
              )}

            {/* Inside-case / close-up: glowing_illegible */}
            {!isBackPanel &&
              lastScan?.sceneStatus === "ok" &&
              lastScan.ledStatus === "glowing_illegible" && (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => openCamera("led_closeup")}
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-medium text-zinc-950 transition hover:bg-emerald-400"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    <span>Move closer &amp; scan light</span>
                  </button>
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-zinc-400">
                      Or pick the printed label next to the glowing light:
                    </p>
                    <div className="grid grid-cols-4 gap-2">
                      {MANUAL_LED_OPTIONS.map((label) => (
                        <button
                          key={label}
                          type="button"
                          onClick={() => selectManualLedLabel(label)}
                          className={`min-h-10 rounded-xl border text-xs font-semibold transition ${
                            activeBranch === label
                              ? "border-amber-400 bg-amber-400/20 text-amber-100"
                              : "border-zinc-700 bg-zinc-900 text-zinc-200 hover:border-zinc-500"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => selectManualLedLabel("general_no_led")}
                      className={`min-h-10 w-full rounded-xl border px-3 text-xs font-medium transition ${
                        activeBranch === "general_no_led"
                          ? "border-emerald-400 bg-emerald-400/15 text-emerald-100"
                          : "border-zinc-800 bg-zinc-900/70 text-zinc-300 hover:border-zinc-600"
                      }`}
                    >
                      Can&apos;t read / different code
                    </button>
                  </div>
                </div>
              )}

            {/* Inside-case / close-up: none_detected */}
            {!isBackPanel &&
              lastScan?.sceneStatus === "ok" &&
              lastScan.ledStatus === "none_detected" &&
              activeBranch !== "general_no_led" && (
                <div className="space-y-3">
                  <div className="space-y-1 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3.5">
                    <p className="text-sm font-medium text-zinc-100">
                      No motherboard debug light detected
                    </p>
                    {detectedPostCode && (
                      <p className="text-xs text-violet-300">
                        Recorded 2-digit POST code:{" "}
                        <span className="font-mono font-bold">{detectedPostCode}</span>
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => openCamera("led_closeup")}
                    className="flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-4 text-sm font-medium text-zinc-100 transition hover:border-zinc-500"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    <span>Scan closer near motherboard edge</span>
                  </button>
                  <button
                    type="button"
                    onClick={continueWithSafeChecks}
                    className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-medium text-zinc-950 transition hover:bg-emerald-400"
                  >
                    <span>Continue with top safe checks</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}

            {/* Inline Power-Off Safety Gate + 1-Step Deterministic Playbook */}
            {showPlaybook && <PlaybookPanel />}
          </div>
        )}
      </div>
    </section>
  );
}
