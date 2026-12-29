"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import { AlertCircle, Camera, Loader2, RefreshCw, RotateCcw, Upload } from "lucide-react";
import { SamplePcPicker } from "@/components/sample-pc-picker";
import { ImageFormatError, resizeImageFile } from "@/lib/image-resize";
import { runPhotoScan } from "@/lib/scan-client";
import { useTriageStore } from "@/store/triage-store";

interface PhotoUploadFallbackProps {
  fallbackNotice?: string | null;
  initialFormatError?: string | null;
  onRetryCamera?: () => void;
}

export function PhotoUploadFallback({
  fallbackNotice = null,
  initialFormatError = null,
  onRetryCamera,
}: PhotoUploadFallbackProps = {}) {
  const scanMode = useTriageStore((state) => state.scanMode) ?? "back_panel";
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
    scanMode === "led_closeup"
      ? "Upload a closer photo of the glowing motherboard LED so its printed label is readable."
      : scanMode === "inside_case"
        ? "Upload a clear photo showing the motherboard edge near the RAM and power connectors."
        : "Stand back slightly so both the top motherboard ports and lower graphics card slots fit in the photo.";

  return (
    <section className="flex flex-1 flex-col justify-between gap-6 px-5 py-6">
      <div className="space-y-5">
        <header className="flex items-start justify-between gap-3">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/20 bg-sky-400/10 px-3 py-1 text-xs font-medium text-sky-300">
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Photo upload</span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">{modeHeading}</h1>
            <p className="text-sm leading-relaxed text-zinc-400">{modeHint}</p>
            {fallbackNotice && (
              <p
                role="status"
                className="flex items-start gap-2 rounded-xl border border-zinc-800 bg-zinc-900/80 px-3 py-2 text-xs leading-relaxed text-zinc-300"
              >
                <Camera className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
                <span>{fallbackNotice}</span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={resetSession}
            aria-label="Start over"
            className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg border border-zinc-800 bg-zinc-900 px-2.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-600 hover:text-zinc-100"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">Reset</span>
          </button>
        </header>

        {activePhotoDataUrl ? (
          <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-zinc-900 shadow-[0_12px_40px_rgba(0,0,0,0.45)]">
            <img
              src={activePhotoDataUrl}
              alt="Captured PC photo"
              className="max-h-72 w-full object-contain"
            />
            {isScanning && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 overflow-hidden bg-zinc-950/60 text-zinc-100 backdrop-blur-[1px]">
                <div className="lens-scan-beam" aria-hidden="true" />
                <div className="relative z-10 inline-flex items-center gap-2 rounded-full bg-black/65 px-3.5 py-1.5 text-xs font-medium ring-1 ring-white/15 backdrop-blur-md">
                  <Loader2
                    className="h-3.5 w-3.5 animate-spin text-emerald-400"
                    aria-hidden="true"
                  />
                  <span>Scanning hardware photo...</span>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="lens-surface flex flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-zinc-700/90 px-5 py-10 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-zinc-900/90 text-zinc-300 shadow-[0_8px_24px_rgba(0,0,0,0.35)]">
              <Upload className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-zinc-100">Upload a JPG, PNG, or WebP photo</p>
              <p className="text-xs text-zinc-400">Resized right on your device before scanning.</p>
            </div>
          </div>
        )}

        {scanError && (
          <div
            role="alert"
            className="lens-step-enter flex flex-col gap-3 rounded-2xl border border-rose-500/30 bg-rose-950/40 p-3.5 text-xs text-rose-100 backdrop-blur-md"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" aria-hidden="true" />
              <p className="leading-relaxed">{scanError}</p>
            </div>
            {activePhotoDataUrl && (
              <button
                type="button"
                disabled={isScanning}
                onClick={() => void scanDataUrl(activePhotoDataUrl)}
                className="lens-tactile inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-xl bg-rose-500 px-3 text-xs font-semibold text-zinc-950 hover:bg-rose-400 disabled:opacity-60"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Try again</span>
              </button>
            )}
          </div>
        )}

        {formatError && (
          <p
            role="alert"
            className="lens-step-enter flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-950/40 px-3 py-2.5 text-xs text-amber-100"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <span>{formatError}</span>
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
          className="lens-tactile flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-medium text-zinc-950 hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isScanning ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Upload className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{activePhotoDataUrl ? "Choose a different photo" : "Upload photo"}</span>
        </button>

        <SamplePcPicker onBeforeRun={startNewController} subtle />

        {onRetryCamera && (
          <button
            type="button"
            disabled={isScanning}
            onClick={onRetryCamera}
            className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl text-xs font-medium text-zinc-400 transition hover:text-zinc-200 disabled:opacity-50"
          >
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Try camera again</span>
          </button>
        )}
      </div>
    </section>
  );
}
