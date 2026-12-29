"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { Camera, Loader2, RefreshCw, RotateCcw, Upload } from "lucide-react";
import { SamplePcPicker } from "@/components/sample-pc-picker";
import type { ScanFocus } from "@/lib/contracts/scan";
import { ImageFormatError, resizeImageFile } from "@/lib/image-resize";
import { runPhotoScan } from "@/lib/scan-client";
import { useTriageStore } from "@/store/triage-store";

interface PhotoUploadFallbackProps {
  fallbackNotice?: string | null;
  initialFormatError?: string | null;
  onRetryCamera?: () => void;
}

function toScanFocus(branch: string | null): ScanFocus | undefined {
  if (branch === "front_panel" || branch === "cooling_airflow" || branch === "storage_missing") {
    return branch;
  }
  return undefined;
}

export function PhotoUploadFallback({
  fallbackNotice = null,
  initialFormatError = null,
  onRetryCamera,
}: PhotoUploadFallbackProps = {}) {
  const scanMode = useTriageStore((state) => state.scanMode) ?? "back_panel";
  const activeBranch = useTriageStore((state) => state.activeBranch);
  const scanFocus = scanMode === "inside_case" ? toScanFocus(activeBranch) : undefined;
  const activePhotoDataUrl = useTriageStore((state) => state.activePhotoDataUrl);
  const isScanning = useTriageStore((state) => state.isScanning);
  const scanError = useTriageStore((state) => state.scanError);
  const setActivePhoto = useTriageStore((state) => state.setActivePhoto);
  const setScanning = useTriageStore((state) => state.setScanning);
  const setScanError = useTriageStore((state) => state.setScanError);
  const applyScanResult = useTriageStore((state) => state.applyScanResult);
  const resetSession = useTriageStore((state) => state.resetSession);

  const [formatError, setFormatError] = useState<string | null>(initialFormatError);
  const abortControllerRef = useRef<AbortController | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  function startNewController(): AbortController {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    return controller;
  }

  async function scanDataUrl(dataUrl: string) {
    const controller = startNewController();
    setScanError(null);
    setScanning(true);

    const result = await runPhotoScan({
      mode: scanMode,
      focus: scanFocus,
      dataUrl,
      mimeType: "image/jpeg",
      signal: controller.signal,
    });

    if (result.ok) {
      applyScanResult(result.data);
    } else if (!result.aborted) {
      setScanError(result.error);
    }
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || isScanning) {
      return;
    }

    setFormatError(null);
    setScanError(null);

    try {
      const resized = await resizeImageFile(file);
      setActivePhoto(resized.dataUrl);
      await scanDataUrl(resized.dataUrl);
    } catch (error) {
      if (error instanceof ImageFormatError) {
        setFormatError(error.message);
        return;
      }
      setFormatError("Could not process this image. Please upload a JPG, PNG, or WebP photo.");
    }
  }

  const modeHeading =
    scanMode === "led_closeup"
      ? "Close-up of debug light"
      : scanMode === "inside_case"
        ? "Inside-case scan"
        : "Back-of-PC scan";

  const modeHint =
    scanFocus === "front_panel"
      ? "Upload a clear photo of the bottom-right corner of the motherboard where the thin case-button wires plug in."
      : scanFocus === "cooling_airflow"
        ? "Upload a wide photo inside your case showing the CPU cooler, fans, and fan headers near the top edge."
        : scanFocus === "storage_missing"
          ? "Upload a photo showing your M.2 SSD slot and/or the flat SATA cables going to your drive."
          : scanMode === "led_closeup"
            ? "Upload a closer photo of the glowing motherboard LED so its printed label is readable."
            : scanMode === "inside_case"
              ? "Upload a clear photo showing the motherboard edge near the RAM and power connectors."
              : "Stand back slightly so both the top motherboard ports and lower graphics card slots fit in the photo.";

  return (
    <section className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-between gap-6 px-5 py-6 sm:justify-center sm:py-12">
      <div className="space-y-5">
        <header className="flex items-start justify-between gap-3">
          <div className="space-y-2">
            <p className="text-[12.5px] font-medium text-[#8f94a0]">Photo upload</p>
            <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.03em] text-[#f3f4f6]">
              {modeHeading}
            </h1>
            <p className="text-sm leading-relaxed text-[#aeb2bc]">{modeHint}</p>
            {fallbackNotice && (
              <p
                role="status"
                className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-xs leading-relaxed text-[#aeb2bc]"
              >
                {fallbackNotice}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={resetSession}
            aria-label="Start over"
            className="lens-hud-btn lens-tactile inline-flex min-h-9 shrink-0 items-center gap-1.5 px-2.5 text-xs font-medium"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">Reset</span>
          </button>
        </header>

        {activePhotoDataUrl ? (
          <div className="relative overflow-hidden rounded-2xl border border-white/[0.14] bg-[#030304] shadow-[0_24px_60px_-24px_rgba(0,0,0,0.95),inset_0_1px_0_rgba(255,255,255,0.16)]">
            <img
              src={activePhotoDataUrl}
              alt="Captured PC photo"
              className="max-h-[42dvh] w-full object-contain"
            />
            {isScanning && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 overflow-hidden bg-[#030304]/60 text-[#f3f4f6] backdrop-blur-[1px]">
                <div className="lens-scan-beam" aria-hidden="true" />
                <div className="relative z-10 inline-flex items-center gap-2.5 rounded-xl border border-white/[0.16] bg-[#08090c]/88 px-4 py-2 text-[12.5px] font-medium backdrop-blur-md">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-white" aria-hidden="true" />
                  <span>Scanning hardware photo...</span>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="lens-card flex flex-col items-center justify-center gap-3 rounded-2xl border-dashed border-white/[0.16] px-5 py-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-[13px] border border-white/[0.1] bg-[#0a0b0e] text-[#f3f4f6] shadow-[inset_0_2px_6px_rgba(0,0,0,0.65)]">
              <Upload className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-[#f3f4f6]">Upload a JPG, PNG, or WebP photo</p>
              <p className="text-xs text-[#aeb2bc]">
                Resized right on your device before scanning.
              </p>
            </div>
          </div>
        )}

        {scanError && (
          <div
            role="alert"
            className="lens-step-enter flex flex-col gap-3 rounded-2xl border border-red-400/20 bg-red-950/25 p-3.5 text-xs text-red-100"
          >
            <p className="leading-relaxed">{scanError}</p>
            {activePhotoDataUrl && (
              <button
                type="button"
                disabled={isScanning}
                onClick={() => void scanDataUrl(activePhotoDataUrl)}
                className="lens-btn-chrome lens-tactile inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl px-3 text-xs font-semibold disabled:opacity-60"
              >
                <RefreshCw strokeWidth={1.75} className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Try again</span>
              </button>
            )}
          </div>
        )}

        {formatError && (
          <p
            role="alert"
            className="lens-step-enter rounded-xl border border-red-400/20 bg-red-950/25 px-3 py-2.5 text-xs text-red-100"
          >
            {formatError}
          </p>
        )}
      </div>

      <div className="space-y-3">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/*"
          onChange={(event) => void handleFileChange(event)}
          className="sr-only"
          aria-label="Upload PC photo"
        />
        <button
          type="button"
          disabled={isScanning}
          onClick={() => fileInputRef.current?.click()}
          className="lens-btn-chrome lens-tactile flex min-h-12 w-full items-center justify-center gap-2 rounded-[13px] px-4 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isScanning ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Upload className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{activePhotoDataUrl ? "Choose a different photo" : "Upload photo"}</span>
        </button>

        <div className="space-y-1.5">
          <p className="text-center text-xs text-[#8f94a0]">
            Need to see how it works first? Try a real sample photo.
          </p>
          <SamplePcPicker onBeforeRun={startNewController} subtle />
        </div>

        {onRetryCamera && (
          <button
            type="button"
            disabled={isScanning}
            onClick={onRetryCamera}
            className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl text-xs font-medium text-[#aeb2bc] transition hover:text-[#f3f4f6] disabled:opacity-50"
          >
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Try camera again</span>
          </button>
        )}
      </div>
    </section>
  );
}
