"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { ChevronDown, Loader2 } from "lucide-react";
import { resizeBlobToJpeg } from "@/lib/image-resize";
import { SAMPLE_PC_SCENARIOS, type SamplePcScenario } from "@/lib/samples";
import { runPhotoScan } from "@/lib/scan-client";
import { useTriageStore } from "@/store/triage-store";

interface SamplePcPickerProps {
  onBeforeRun?: () => AbortController;
  defaultOpen?: boolean;
  subtle?: boolean;
  minimal?: boolean;
}

export function SamplePcPicker({
  onBeforeRun,
  defaultOpen = false,
  subtle = false,
  minimal = false,
}: SamplePcPickerProps) {
  const [open, setOpen] = useState(defaultOpen);
  const [loadingSampleId, setLoadingSampleId] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!minimal || !open) {
      return undefined;
    }

    function handlePointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [minimal, open]);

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
    <div ref={containerRef} className={minimal ? "relative" : "space-y-2"}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className={
          minimal
            ? "inline-flex items-center gap-1 py-1 text-[11.5px] font-medium text-[#6e7380] transition-colors hover:text-[#d1d5db] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            : subtle
              ? "lens-btn-titanium lens-tactile flex w-full items-center justify-center gap-1.5 rounded-[12px] px-3 py-2.5 text-[12.5px] font-medium"
              : "lens-btn-titanium lens-tactile flex min-h-11 w-full items-center justify-between rounded-[12px] px-3.5 text-sm font-medium"
        }
      >
        <span>Try sample PC</span>
        <ChevronDown
          strokeWidth={1.75}
          className={`h-3.5 w-3.5 transition-transform duration-200 ease-out ${
            minimal ? "text-[#6e7380]" : "text-[#8f94a0]"
          } ${open ? "rotate-180" : ""}`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          className={
            minimal
              ? "lens-drawer-enter mt-2 max-h-72 w-full space-y-1 overflow-y-auto rounded-2xl border border-white/[0.12] bg-[#0d0e12]/98 p-1.5 shadow-[0_24px_60px_-14px_rgba(0,0,0,0.95)] backdrop-blur-xl lg:absolute lg:right-0 lg:bottom-full lg:z-40 lg:mt-0 lg:mb-3 lg:w-[330px]"
              : "lens-drawer-enter max-h-72 space-y-1 overflow-y-auto rounded-2xl border border-white/10 bg-[#0d0e12] p-1.5"
          }
        >
          {SAMPLE_PC_SCENARIOS.map((scenario) => {
            const isLoading = loadingSampleId === scenario.id;
            return (
              <button
                key={scenario.id}
                type="button"
                disabled={isScanning}
                onClick={() => void handleSelectSample(scenario)}
                className="lens-tactile flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left hover:bg-white/[0.06] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Image
                  src={scenario.path}
                  alt=""
                  width={36}
                  height={36}
                  className="h-9 w-9 shrink-0 rounded-lg object-cover ring-1 ring-white/10"
                />
                <span className="min-w-0 flex-1">
                  <span className="block text-[13px] font-medium text-[#f3f4f6]">
                    {scenario.title}
                  </span>
                  <span className="mt-0.5 block truncate text-[11.5px] text-[#8f94a0]">
                    {scenario.subtitle}
                  </span>
                </span>
                {isLoading && (
                  <Loader2
                    className="h-4 w-4 shrink-0 animate-spin text-[#f3f4f6]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
          {localError && (
            <p role="alert" className="px-2.5 py-1.5 text-xs text-red-200">
              {localError}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
