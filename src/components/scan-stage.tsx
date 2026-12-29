"use client";

import { Fragment, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Camera, ChevronDown, Loader2, RefreshCw, RotateCcw } from "lucide-react";
import { AskDrawer } from "@/components/ask-drawer";
import { PlaybookPanel } from "@/components/playbook-panel";
import type { DetectedPin, LedLabel, ScanFocus } from "@/lib/contracts/scan";
import { projectBoxToPin, type Dimensions } from "@/lib/pin-projection";
import { getPlaybookSteps, isInternalBranch } from "@/lib/playbook";
import { lookupPostCode, normalizePostCode } from "@/lib/post-codes";
import { runPhotoScan } from "@/lib/scan-client";
import { useTriageStore } from "@/store/triage-store";

const MANUAL_LED_OPTIONS: readonly LedLabel[] = ["CPU", "DRAM", "VGA", "BOOT"];

function pinColorClass(kind: DetectedPin["kind"], isSelected: boolean): string {
  const ring = isSelected
    ? "scale-110 border-2 border-white ring-[6px] ring-white/20"
    : "border-[1.5px] border-white/80 hover:scale-105";
  if (kind === "debug_led") {
    return `bg-[#f59e0b] text-[#050507] shadow-[0_6px_24px_rgba(245,158,11,0.48)] ${ring}`;
  }
  return `lens-pin-chrome shadow-[0_6px_20px_rgba(0,0,0,0.7)] ${ring}`;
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
  const setManualPostCode = useTriageStore((state) => state.setManualPostCode);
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
  const [manualCodeInput, setManualCodeInput] = useState("");
  const [manualCodeError, setManualCodeError] = useState<string | null>(null);
  const [containerSize, setContainerSize] = useState<Dimensions>({ width: 0, height: 0 });
  const [naturalSize, setNaturalSize] = useState<Dimensions>({ width: 0, height: 0 });
  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) {
      return;
    }

    const syncRect = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setContainerSize({ width: rect.width, height: rect.height });
      }
    };

    syncRect();

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", syncRect);
      return () => window.removeEventListener("resize", syncRect);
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
  }, [activePhotoDataUrl]);

  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
      setNaturalSize({
        width: img.naturalWidth,
        height: img.naturalHeight,
      });
    }
  }, [activePhotoDataUrl]);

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

  const postCodeInfo = useMemo(() => lookupPostCode(detectedPostCode), [detectedPostCode]);

  function handleManualPostCodeSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = normalizePostCode(manualCodeInput);
    if (!normalized) {
      setManualCodeError("Enter a 2-character hex code (e.g. 55, d6, A2).");
      return;
    }
    setManualCodeError(null);
    setManualPostCode(normalized);
    setManualCodeInput("");
  }

  async function handleRetryScan() {
    if (!activePhotoDataUrl || !lastScan || isScanning) {
      return;
    }
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setScanning(true);
    setScanError(null);

    const focus: ScanFocus | undefined =
      activeBranch === "front_panel" ||
      activeBranch === "cooling_airflow" ||
      activeBranch === "storage_missing"
        ? activeBranch
        : undefined;

    const result = await runPhotoScan({
      mode: lastScan.mode,
      focus,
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
      className="relative flex h-dvh w-full flex-col overflow-hidden bg-[#030304] lg:grid lg:grid-cols-[minmax(0,1fr)_420px] xl:grid-cols-[minmax(0,1fr)_440px]"
    >
      {/* Photo Stage Pane (top on mobile, full-height left pane on desktop) */}
      <div
        data-photo-surface="true"
        className="relative flex min-h-0 flex-1 flex-col bg-[#030304] lg:h-dvh"
      >
        {/* Floating top bar scoped to photo pane */}
        <header className="absolute inset-x-0 top-0 z-20 flex items-center justify-between gap-2 bg-gradient-to-b from-[#030304]/85 via-[#030304]/38 to-transparent px-4 pt-3 pb-7">
          <button
            type="button"
            onClick={() => openCamera(effectiveMode)}
            className="lens-hud-btn lens-tactile inline-flex min-h-9 items-center gap-1.5 px-3 text-[12.5px] font-medium"
          >
            <Camera strokeWidth={1.75} className="h-3.5 w-3.5 text-[#aeb2bc]" aria-hidden="true" />
            <span>Retake</span>
          </button>

          <span className="text-[12.5px] font-medium text-[#f3f4f6]/90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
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
            className="lens-hud-btn lens-tactile inline-flex min-h-9 items-center gap-1.5 px-3 text-[12.5px] font-medium"
          >
            <RotateCcw strokeWidth={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">Start over</span>
          </button>
        </header>

        {/* Zero-padded exact-fit photo container so box_2d pins align pixel-perfectly */}
        <div
          ref={stageRef}
          className="relative flex h-full w-full flex-1 items-center justify-center overflow-hidden bg-[#030304]"
        >
          {activePhotoDataUrl ? (
            <img
              ref={imgRef}
              src={activePhotoDataUrl}
              alt="Captured PC photo"
              onLoad={(event) => {
                const img = event.currentTarget;
                setNaturalSize({
                  width: img.naturalWidth,
                  height: img.naturalHeight,
                });
                const stage = stageRef.current;
                if (stage) {
                  const rect = stage.getBoundingClientRect();
                  if (rect.width > 0 && rect.height > 0) {
                    setContainerSize({ width: rect.width, height: rect.height });
                  }
                }
              }}
              className="h-full w-full object-contain select-none"
            />
          ) : photoMissingOnReload ? (
            <div
              role="status"
              data-testid="photo-missing-banner"
              className="lens-card mx-5 flex max-w-sm flex-col items-center gap-3 rounded-2xl p-5 text-center"
            >
              <div className="space-y-1">
                <p className="text-sm font-medium text-[#f3f4f6]">
                  Your saved photo was cleared by the browser
                </p>
                <p className="text-xs leading-relaxed text-[#aeb2bc]">
                  Your active step and checklist are still safe below. Retake a photo if you want to
                  re-scan or use Ask later.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openCamera(effectiveMode)}
                className="lens-btn-chrome lens-tactile inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold"
              >
                <span>Retake photo</span>
              </button>
            </div>
          ) : (
            <div className="lens-card mx-5 flex max-w-sm flex-col items-center gap-3 rounded-2xl p-5 text-center">
              <div className="space-y-1">
                <p className="text-sm font-medium text-[#f3f4f6]">
                  Follow the safe checks directly — no photo needed
                </p>
                <p className="text-xs leading-relaxed text-[#aeb2bc]">
                  Want help finding a part or using ? Ask? Take a quick photo inside your case
                  anytime.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openCamera("inside_case")}
                className="lens-btn-titanium lens-tactile inline-flex min-h-10 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold"
              >
                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Take inside-case photo</span>
              </button>
            </div>
          )}

          {/* Sculpted chrome / LED pinpoint tappable pins (hidden when photo is missing) */}
          {activePhotoDataUrl &&
            pins.map((pin, index) => {
              const projected = projectBoxToPin(pin.box_2d, containerSize, naturalSize);
              const isSelected = selectedPin?.id === pin.id;
              const flipLeft = projected.leftPct > 62;
              return (
                <Fragment key={pin.id}>
                  <button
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
                    className={`lens-pin-drop lens-tactile absolute flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-xs font-bold tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                      isSelected ? "lens-pin-radar z-10" : "z-0"
                    } ${pinColorClass(pin.kind, isSelected)}`}
                  >
                    <span>{pin.priority}</span>
                  </button>
                  {isSelected && (
                    <span
                      aria-hidden="true"
                      style={{
                        left: flipLeft
                          ? `calc(${projected.leftPct}% - 22px)`
                          : `calc(${projected.leftPct}% + 22px)`,
                        top: `${projected.topPct}%`,
                      }}
                      className={`pointer-events-none absolute z-10 rounded-[7px] border border-white/10 bg-[#08090c]/88 px-2 py-1 text-[11px] font-medium whitespace-nowrap text-[#f3f4f6] shadow-lg backdrop-blur-md ${
                        flipLeft ? "-translate-x-full -translate-y-1/2" : "-translate-y-1/2"
                      }`}
                    >
                      {pin.label}
                    </span>
                  )}
                </Fragment>
              );
            })}

          {isScanning && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 overflow-hidden bg-[#030304]/60 text-[#f3f4f6] backdrop-blur-[1px]">
              <div className="lens-scan-beam" aria-hidden="true" />
              <div className="relative z-10 inline-flex items-center gap-2.5 rounded-xl border border-white/[0.16] bg-[#08090c]/88 px-4 py-2 text-[12.5px] font-medium backdrop-blur-md">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-white" aria-hidden="true" />
                <span>Re-scanning photo...</span>
              </div>
            </div>
          )}
        </div>

        {/* Desktop bottom-left quiet hint */}
        {activePhotoDataUrl && pins.length > 0 && (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 hidden bg-gradient-to-t from-[#030304]/78 to-transparent px-5 pt-8 pb-4 lg:block">
            <p className="text-[12.5px] text-[#f3f4f6]/78 tabular-nums">
              {pins.length} pin{pins.length === 1 ? "" : "s"} found · Tap any pin to inspect
            </p>
          </div>
        )}
      </div>

      {/* Collapsible Smoked-Glass Bottom Sheet (mobile) / Machined Side Inspector (desktop lg+) */}
      <aside className="lens-sheet-enter relative z-20 max-h-[52dvh] shrink-0 overflow-y-auto rounded-t-[24px] border-t border-white/[0.13] bg-[#0b0c10]/95 px-5 pt-2.5 pb-6 shadow-[0_-20px_50px_rgba(0,0,0,0.82)] backdrop-blur-2xl lg:h-dvh lg:max-h-none lg:rounded-none lg:border-t-0 lg:border-l lg:border-white/10 lg:bg-[#0a0b0e] lg:px-6 lg:py-6 lg:shadow-none">
        <div className="mb-3.5 flex items-center justify-between gap-2 lg:mb-4">
          <button
            type="button"
            onClick={() => setSheetExpanded((prev) => !prev)}
            aria-expanded={sheetExpanded}
            className="flex flex-1 items-center gap-1.5 py-1 text-[#8f94a0] transition hover:text-[#f3f4f6] lg:hidden"
          >
            <span className="h-1 w-10 rounded-full bg-white/22" aria-hidden="true" />
            <span className="sr-only">Toggle details sheet</span>
            <ChevronDown
              strokeWidth={1.75}
              className={`h-3.5 w-3.5 transition-transform duration-300 ease-out ${
                sheetExpanded ? "" : "rotate-180"
              }`}
              aria-hidden="true"
            />
          </button>

          <span className="hidden text-[13px] font-medium text-[#8f94a0] lg:block">Inspection</span>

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
            className={`lens-tactile inline-flex min-h-8 shrink-0 items-center rounded-[10px] px-3 text-xs font-medium ${
              isAskOpen ? "lens-btn-chrome font-semibold" : "lens-hud-btn"
            } disabled:cursor-not-allowed disabled:opacity-40`}
          >
            <span>? Ask</span>
          </button>
        </div>

        {sheetExpanded && <AskDrawer pinContext={selectedPin} activeStepTitle={activeStepTitle} />}

        {scanError && (
          <div
            role="alert"
            className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-red-400/20 bg-red-950/25 p-3 text-xs text-red-100"
          >
            <span>{scanError}</span>
            <button
              type="button"
              disabled={isScanning}
              onClick={() => void handleRetryScan()}
              className="lens-btn-chrome lens-tactile inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg px-2.5 font-semibold"
            >
              <RefreshCw strokeWidth={1.75} className="h-3 w-3" aria-hidden="true" />
              <span>Try again</span>
            </button>
          </div>
        )}

        {sheetExpanded && (
          <div className="space-y-4">
            {/* Non-ok sceneStatus: calm retake guidance with zero pins */}
            {lastScan && lastScan.sceneStatus !== "ok" && (
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <p className="text-[12.5px] font-medium text-[#8f94a0]">Retake needed</p>
                  <h2 className="text-xl font-semibold tracking-[-0.025em] text-[#f3f4f6]">
                    Let&apos;s retake that photo
                  </h2>
                  <p className="text-sm leading-relaxed text-[#aeb2bc]">{lastScan.framingHint}</p>
                </div>
                <button
                  type="button"
                  onClick={() => openCamera(lastScan.mode)}
                  className="lens-btn-chrome lens-tactile flex min-h-12 w-full items-center justify-center rounded-[13px] px-4 text-sm font-semibold"
                >
                  Retake photo
                </button>
              </div>
            )}

            {/* Inside-case / close-up: legible LED inline indicator (no pill box) */}
            {!isBackPanel &&
              lastScan?.sceneStatus === "ok" &&
              lastScan.ledStatus === "legible" &&
              lastScan.ledLabel && (
                <p className="inline-flex items-center gap-2 text-[12.5px] font-medium text-[#aeb2bc]">
                  <span
                    className="h-2 w-2 rounded-full bg-[#f59e0b] shadow-[0_0_8px_#f59e0b]"
                    aria-hidden="true"
                  />
                  <span>
                    Detected{" "}
                    <strong className="font-semibold text-[#f3f4f6]">{lastScan.ledLabel}</strong>{" "}
                    debug light
                  </span>
                </p>
              )}

            {/* Selected pin header */}
            {lastScan?.sceneStatus === "ok" && selectedPin && (
              <div key={selectedPin.id} className="lens-step-enter space-y-1">
                {pins.length > 0 && (
                  <p className="text-xs font-medium text-[#8f94a0] tabular-nums">
                    Pin {selectedPin.priority} of {pins.length}
                  </p>
                )}
                <h2 className="text-[20px] leading-snug font-semibold tracking-[-0.025em] text-[#f3f4f6]">
                  {selectedPin.label}
                </h2>
                <p className="text-[13.5px] leading-relaxed text-[#aeb2bc]">
                  {selectedPin.summary}
                </p>
              </div>
            )}

            {/* Back-panel: discrete GPU + cable in motherboard */}
            {isBackPanelCableSuspect && monitorCableConfirmed === null && (
              <div className="lens-card space-y-3 rounded-2xl p-4">
                <p className="text-sm font-semibold text-[#f3f4f6]">
                  Is the highlighted cable going to your monitor?
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => confirmMonitorCable(true)}
                    className="lens-btn-chrome lens-tactile min-h-11 rounded-xl px-3 text-sm font-semibold"
                  >
                    Yes
                  </button>
                  <button
                    type="button"
                    onClick={() => confirmMonitorCable(false)}
                    className="lens-btn-titanium lens-tactile min-h-11 rounded-xl px-3 text-sm font-semibold"
                  >
                    No
                  </button>
                </div>
              </div>
            )}

            {isBackPanelCableSuspect && monitorCableConfirmed === true && (
              <div className="space-y-2.5">
                <div className="lens-card rounded-2xl p-4 text-sm leading-relaxed text-[#f3f4f6]">
                  Unplug this monitor cable from the upper motherboard area and plug it into the
                  horizontal ports on your dedicated graphics card lower down.
                </div>
                <button
                  type="button"
                  onClick={markResolved}
                  className="lens-btn-chrome lens-tactile flex min-h-12 w-full items-center justify-center rounded-[13px] px-4 text-sm font-semibold"
                >
                  Fixed it!
                </button>
                <button
                  type="button"
                  onClick={advanceBackPanelCableToInsideCase}
                  className="lens-btn-titanium lens-tactile flex min-h-11 w-full items-center justify-center rounded-xl px-4 text-sm font-medium"
                >
                  Still no display → Scan inside case
                </button>
                <button
                  type="button"
                  onClick={escalateToHandoff}
                  className="w-full py-1.5 text-xs font-medium text-[#8f94a0] transition hover:text-[#f3f4f6]"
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
                    className="lens-btn-titanium lens-tactile flex min-h-11 w-full items-center justify-center rounded-xl px-4 text-sm font-medium"
                  >
                    Retake back-of-PC photo
                  </button>
                  <button
                    type="button"
                    onClick={() => openCamera("inside_case")}
                    className="lens-btn-chrome lens-tactile flex min-h-12 w-full items-center justify-center rounded-[13px] px-4 text-sm font-semibold"
                  >
                    Scan inside case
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
                    className="lens-btn-titanium lens-tactile flex min-h-11 w-full items-center justify-center rounded-xl px-4 text-sm font-medium"
                  >
                    Retake back-of-PC photo
                  </button>
                )}
                {lastScan.hasDiscreteGpu === false && (
                  <p className="text-xs leading-relaxed text-[#aeb2bc]">
                    No separate graphics card detected (looks like integrated graphics). Let&apos;s
                    check inside the case next.
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => openCamera("inside_case")}
                  className="lens-btn-chrome lens-tactile flex min-h-12 w-full items-center justify-center rounded-[13px] px-4 text-sm font-semibold"
                >
                  Scan inside case
                </button>
              </div>
            )}

            {/* Inside-case / close-up: decoded 2-digit POST / Q-Code card */}
            {!isBackPanel && lastScan?.sceneStatus === "ok" && detectedPostCode && (
              <div data-testid="post-code-card" className="lens-card space-y-2 rounded-2xl p-3.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#aeb2bc]">
                    Recorded 2-digit POST code:{" "}
                    <span className="font-semibold text-[#f3f4f6] tabular-nums">
                      {detectedPostCode}
                    </span>
                  </span>
                  <div className="flex items-center gap-2.5">
                    {postCodeInfo && (
                      <span className="text-[11.5px] font-medium text-[#8f94a0]">
                        {postCodeInfo.category}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setManualPostCode(null)}
                      className="text-[11.5px] font-medium text-[#8f94a0] transition hover:text-[#f3f4f6]"
                    >
                      Change
                    </button>
                  </div>
                </div>
                {postCodeInfo ? (
                  <>
                    <p className="text-sm font-semibold text-[#f3f4f6]">{postCodeInfo.title}</p>
                    <p className="text-xs leading-relaxed text-[#aeb2bc]">
                      {postCodeInfo.explanation}
                    </p>
                    {postCodeInfo.recommendedBranch &&
                      activeBranch !== postCodeInfo.recommendedBranch && (
                        <button
                          type="button"
                          onClick={() => selectManualLedLabel(postCodeInfo.recommendedBranch!)}
                          className="lens-btn-titanium lens-tactile mt-1 flex min-h-9 w-full items-center justify-center rounded-[10px] px-3 text-xs font-semibold"
                        >
                          Check {postCodeInfo.recommendedBranch} steps
                        </button>
                      )}
                  </>
                ) : (
                  <p className="text-xs leading-relaxed text-[#aeb2bc]">
                    Board-specific code recorded for your hand-off summary.
                  </p>
                )}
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
                    className="lens-btn-chrome lens-tactile flex min-h-12 w-full items-center justify-center rounded-[13px] px-4 text-sm font-semibold"
                  >
                    Move closer &amp; scan light
                  </button>
                  <div className="space-y-2">
                    <p className="text-xs font-medium text-[#8f94a0]">
                      Or pick the printed label next to the glowing light:
                    </p>
                    <div className="grid grid-cols-4 gap-2">
                      {MANUAL_LED_OPTIONS.map((label) => (
                        <button
                          key={label}
                          type="button"
                          onClick={() => selectManualLedLabel(label)}
                          className={`lens-tactile min-h-10 rounded-[10px] text-xs font-semibold ${
                            activeBranch === label ? "lens-btn-chrome" : "lens-btn-titanium"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => selectManualLedLabel("general_no_led")}
                      className={`lens-tactile min-h-10 w-full rounded-[10px] px-3 text-xs font-medium ${
                        activeBranch === "general_no_led" ? "lens-btn-chrome" : "lens-btn-titanium"
                      }`}
                    >
                      Can&apos;t read / different code
                    </button>
                  </div>
                  {!detectedPostCode && (
                    <form
                      onSubmit={handleManualPostCodeSubmit}
                      className="space-y-2 border-t border-white/[0.08] pt-3"
                      noValidate
                    >
                      <label
                        htmlFor="manual-post-code-illegible"
                        className="block text-xs font-medium text-[#8f94a0]"
                      >
                        Have a 2-digit code on your board?
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="manual-post-code-illegible"
                          type="text"
                          value={manualCodeInput}
                          onChange={(event) => {
                            setManualCodeInput(event.target.value);
                            if (manualCodeError) setManualCodeError(null);
                          }}
                          maxLength={2}
                          placeholder="e.g. 55, d6"
                          className="min-h-10 min-w-0 flex-1 rounded-[10px] border border-white/[0.14] bg-[#0a0b0e] px-3 text-[13px] text-[#f3f4f6] uppercase placeholder:normal-case placeholder:text-[#8f94a0] focus:border-white/30 focus:outline-none"
                        />
                        <button
                          type="submit"
                          className="lens-btn-titanium lens-tactile min-h-10 shrink-0 rounded-[10px] px-3.5 text-xs font-semibold"
                        >
                          Look up
                        </button>
                      </div>
                      {manualCodeError && (
                        <p role="alert" className="text-xs text-red-200">
                          {manualCodeError}
                        </p>
                      )}
                    </form>
                  )}
                </div>
              )}

            {/* Inside-case / close-up: none_detected */}
            {!isBackPanel &&
              lastScan?.sceneStatus === "ok" &&
              lastScan.ledStatus === "none_detected" &&
              activeBranch !== "general_no_led" && (
                <div className="space-y-3">
                  <div className="lens-card space-y-2.5 rounded-2xl p-3.5">
                    <p className="text-sm font-semibold text-[#f3f4f6]">
                      No motherboard debug light detected
                    </p>
                    {!detectedPostCode && (
                      <form onSubmit={handleManualPostCodeSubmit} className="space-y-2" noValidate>
                        <label
                          htmlFor="manual-post-code-none"
                          className="block text-xs font-medium text-[#8f94a0]"
                        >
                          Have a 2-digit code on your board?
                        </label>
                        <div className="flex gap-2">
                          <input
                            id="manual-post-code-none"
                            type="text"
                            value={manualCodeInput}
                            onChange={(event) => {
                              setManualCodeInput(event.target.value);
                              if (manualCodeError) setManualCodeError(null);
                            }}
                            maxLength={2}
                            placeholder="e.g. 55, d6"
                            className="min-h-10 min-w-0 flex-1 rounded-[10px] border border-white/[0.14] bg-[#0a0b0e] px-3 text-[13px] text-[#f3f4f6] uppercase placeholder:normal-case placeholder:text-[#8f94a0] focus:border-white/30 focus:outline-none"
                          />
                          <button
                            type="submit"
                            className="lens-btn-titanium lens-tactile min-h-10 shrink-0 rounded-[10px] px-3.5 text-xs font-semibold"
                          >
                            Look up
                          </button>
                        </div>
                        {manualCodeError && (
                          <p role="alert" className="text-xs text-red-200">
                            {manualCodeError}
                          </p>
                        )}
                      </form>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => openCamera("led_closeup")}
                    className="lens-btn-titanium lens-tactile flex min-h-11 w-full items-center justify-center rounded-xl px-4 text-sm font-medium"
                  >
                    Scan closer near motherboard edge
                  </button>
                  <button
                    type="button"
                    onClick={continueWithSafeChecks}
                    className="lens-btn-chrome lens-tactile flex min-h-12 w-full items-center justify-center rounded-[13px] px-4 text-sm font-semibold"
                  >
                    Continue with top safe checks
                  </button>
                </div>
              )}

            {/* Inline Power-Off Safety Gate + 1-Step Deterministic Playbook */}
            {showPlaybook && <PlaybookPanel />}
          </div>
        )}
      </aside>
    </section>
  );
}
