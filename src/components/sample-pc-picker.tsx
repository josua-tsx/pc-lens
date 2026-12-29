"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Loader2, Sparkles } from "lucide-react";
import { resizeBlobToJpeg } from "@/lib/image-resize";
import { SAMPLE_PC_SCENARIOS, type SamplePcScenario } from "@/lib/samples";
import { runPhotoScan } from "@/lib/scan-client";
import { useTriageStore } from "@/store/triage-store";

interface SamplePcPickerProps {
  onBeforeRun?: () => AbortController;
  defaultOpen?: boolean;
  subtle?: boolean;
}

export function SamplePcPicker({
  onBeforeRun,
  defaultOpen = false,
  subtle = false,
}: SamplePcPickerProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [loadingSampleId, setLoadingSampleId] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const isScanning = useTriageStore((state) => state.isScanning);
  const openCamera = useTriageStore((state) => state.openCamera);
  const setActivePhoto = useTriageStore((state) => state.setActivePhoto);
  const setScanning = useTriageStore((state) => state.setScanning);
  const setScanError = useTriageStore((state) => state.setScanError);
  const applyScanResult = useTriageStore((state) => state.applyScanResult);

  async function handleSelectSample(scenario: SamplePcScenario) {
    if (isScanning) {
      return;
    }

    setLocalError(null);
    setLoadingSampleId(scenario.id);
    const controller = onBeforeRun ? onBeforeRun() : new AbortController();

    try {
      const response = await fetch(scenario.path, { signal: controller.signal });
      if (!response.ok) {
        throw new Error("Could not load sample photo.");
      }

      const blob = await response.blob();
      const resized = await resizeBlobToJpeg(blob);

      openCamera(scenario.mode);
      setActivePhoto(resized.dataUrl);
      setScanning(true);

      const result = await runPhotoScan({
        mode: scenario.mode,
        dataUrl: resized.dataUrl,
        mimeType: resized.mimeType,
        signal: controller.signal,
      });

      if (result.ok) {
        applyScanResult(result.data);
      } else if (!result.aborted) {
        setScanError(result.error);
      }
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        return;
      }
      setLocalError("Could not load that sample photo. Please try again.");
      setScanning(false);
    } finally {
      setLoadingSampleId(null);
    }
  }

  return (
    <div className="space-y-2.5">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className={
          subtle
            ? "flex w-full items-center justify-center gap-1.5 rounded-xl border border-zinc-800/80 bg-zinc-900/40 px-3 py-2.5 text-xs font-medium text-zinc-300 transition hover:border-zinc-700 hover:bg-zinc-900 hover:text-zinc-100"
            : "flex min-h-11 w-full items-center justify-between rounded-xl border border-zinc-800 bg-zinc-900/70 px-3.5 text-sm font-medium text-zinc-200 transition hover:border-zinc-600 hover:bg-zinc-900"
        }
      >
        <span className="inline-flex items-center gap-2">
          <Sparkles className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
          <span>Try sample PC</span>
        </span>
        {open ? (
          <ChevronUp className="h-4 w-4 text-zinc-400" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-4 w-4 text-zinc-400" aria-hidden="true" />
        )}
      </button>

      {open && (
        <div className="max-h-72 space-y-2 overflow-y-auto rounded-2xl border border-zinc-800 bg-zinc-900/70 p-2.5">
          {SAMPLE_PC_SCENARIOS.map((scenario) => {
            const isLoading = loadingSampleId === scenario.id;
            return (
              <button
                key={scenario.id}
                type="button"
                disabled={isScanning}
                onClick={() => void handleSelectSample(scenario)}
                className="flex w-full items-center gap-3 rounded-xl border border-zinc-800/80 bg-zinc-950/70 p-2.5 text-left transition hover:border-zinc-600 hover:bg-zinc-900 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-medium text-zinc-100">{scenario.title}</span>
                  <span className="mt-0.5 block text-[11px] text-zinc-400">
                    {scenario.subtitle}
                  </span>
                </span>
                {isLoading && (
                  <Loader2
                    className="h-4 w-4 shrink-0 animate-spin text-emerald-400"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
          {localError && (
            <p role="alert" className="px-2 py-1 text-xs text-rose-300">
              {localError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
