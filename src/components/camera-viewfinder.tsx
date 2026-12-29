"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { Flashlight, FlashlightOff, Loader2, RotateCcw, Upload, X } from "lucide-react";
import { PhotoUploadFallback } from "@/components/photo-upload-fallback";
import { SamplePcPicker } from "@/components/sample-pc-picker";
import type { ScanFocus, ScanMode } from "@/lib/contracts/scan";
import { ImageFormatError, resizeBlobToJpeg, resizeImageFile } from "@/lib/image-resize";
import { runPhotoScan } from "@/lib/scan-client";
import { useTriageStore } from "@/store/triage-store";

type TorchCapabilities = MediaTrackCapabilities & { torch?: boolean };
type TorchConstraintSet = MediaTrackConstraintSet & { torch?: boolean };

type CameraStatus = "initializing" | "active" | "capturing" | "fallback";

const ANGLE_HINTS: Record<ScanMode, string> = {
  back_panel: "Don't open the PC yet · Fit whole back in frame",
  inside_case: "PC stays ON · Hands off · Point inside at motherboard",
  led_closeup: "Hold steady · Fill frame with the glowing light & label",
};

const MODE_HEADINGS: Record<ScanMode, string> = {
  back_panel: "Back-of-PC scan",
  inside_case: "Inside-case scan",
  led_closeup: "Close-up of debug light",
};

const MODE_SHORT: Record<ScanMode, string> = {
  back_panel: "Back of PC",
  inside_case: "Inside case",
  led_closeup: "LED close-up",
};

function getCameraFallbackMessage(error: unknown): string {
  if (error instanceof DOMException || (error instanceof Error && "name" in error)) {
    const name = error.name;
    if (name === "NotAllowedError" || name === "PermissionDeniedError") {
      return "Camera permission was denied. Upload a photo or try a sample PC instead.";
    }
    if (name === "NotFoundError" || name === "DevicesNotFoundError") {
      return "No camera was found on this device. Upload a photo or try a sample PC instead.";
    }
    if (name === "NotReadableError" || name === "TrackStartError") {
      return "Your camera is in use by another app. Upload a photo or try a sample PC instead.";
    }
  }
  return "Live camera isn't available right now. Upload a photo or try a sample PC instead.";
}

function stopMediaStream(stream: MediaStream | null): void {
  if (!stream) {
    return;
  }
  for (const track of stream.getTracks()) {
    track.stop();
  }
}

function detectTorchSupport(track: MediaStreamTrack | undefined): boolean {
  if (!track || typeof track.getCapabilities !== "function") {
    return false;
  }
  try {
    const capabilities = track.getCapabilities() as TorchCapabilities;
    return "torch" in capabilities && Boolean(capabilities.torch);
  } catch {
    return false;
  }
}

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality = 0.92): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Could not capture frame from camera."));
          return;
        }
        resolve(blob);
      },
      "image/jpeg",
      quality,
    );
  });
}

const FOCUS_HINTS: Record<ScanFocus, string> = {
  front_panel: "Point at bottom-right motherboard edge (thin case-button wires)",
  cooling_airflow: "Point at CPU cooler, fans & top fan plugs",
  storage_missing: "Point at M.2 SSD slot & flat drive cables",
};

function toScanFocus(branch: string | null): ScanFocus | undefined {
  if (branch === "front_panel" || branch === "cooling_airflow" || branch === "storage_missing") {
    return branch;
  }
  return undefined;
}

export function CameraViewfinder() {
  const scanMode = useTriageStore((state) => state.scanMode) ?? "back_panel";
  const activeBranch = useTriageStore((state) => state.activeBranch);
  const scanFocus = scanMode === "inside_case" ? toScanFocus(activeBranch) : undefined;
  const activePhotoDataUrl = useTriageStore((state) => state.activePhotoDataUrl);
  const scanError = useTriageStore((state) => state.scanError);
  const isScanning = useTriageStore((state) => state.isScanning);
  const setActivePhoto = useTriageStore((state) => state.setActivePhoto);
  const setScanning = useTriageStore((state) => state.setScanning);
  const setScanError = useTriageStore((state) => state.setScanError);
  const applyScanResult = useTriageStore((state) => state.applyScanResult);
  const resetSession = useTriageStore((state) => state.resetSession);

  const showingExistingPhoto = Boolean(activePhotoDataUrl) && (isScanning || Boolean(scanError));

  const [cameraStatus, setCameraStatus] = useState<CameraStatus>("initializing");
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [fallbackFormatError, setFallbackFormatError] = useState<string | null>(null);
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [torchError, setTorchError] = useState<string | null>(null);
  const [showSampleSheet, setShowSampleSheet] = useState(false);
  const [retryCounter, setRetryCounter] = useState(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const releaseTracks = useCallback(() => {
    const stream = streamRef.current;
    streamRef.current = null;
    stopMediaStream(stream);
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const stopActiveStream = useCallback(() => {
    releaseTracks();
    setTorchOn(false);
    setTorchSupported(false);
  }, [releaseTracks]);

  const switchToFallback = useCallback(
    (notice: string | null) => {
      stopActiveStream();
      setFallbackNotice(notice);
      setCameraStatus("fallback");
    },
    [stopActiveStream],
  );

  const startNewController = useCallback(() => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    return controller;
  }, []);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    if (showingExistingPhoto) {
      releaseTracks();
      return;
    }

    let cancelled = false;

    async function startCamera() {
      await Promise.resolve();
      if (cancelled || typeof window === "undefined") {
        return;
      }

      setTorchError(null);
      setShowSampleSheet(false);

      if (!window.isSecureContext) {
        if (!cancelled) {
          switchToFallback(
            "Live camera requires HTTPS. Upload a photo or try a sample PC instead.",
          );
        }
        return;
      }

      if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
        if (!cancelled) {
          switchToFallback(
            "Live camera isn't available in this browser. Upload a photo or try a sample PC instead.",
          );
        }
        return;
      }

      setCameraStatus("initializing");
      setFallbackNotice(null);

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: "environment" },
          audio: false,
        });

        if (cancelled) {
          stopMediaStream(stream);
          return;
        }

        streamRef.current = stream;
        const videoTrack = stream.getVideoTracks()[0];
        setTorchSupported(detectTorchSupport(videoTrack));
        setTorchOn(false);

        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          const playPromise = video.play();
          if (playPromise && typeof playPromise.catch === "function") {
            void playPromise.catch(() => {
              // Some browsers auto-play muted inline streams without resolving play() immediately.
            });
          }
          if (video.videoWidth === 0) {
            await new Promise<void>((resolve) => {
              let settled = false;
              const done = () => {
                if (settled) return;
                settled = true;
                video.removeEventListener("loadeddata", done);
                video.removeEventListener("loadedmetadata", done);
                window.clearTimeout(timeoutId);
                resolve();
              };
              const timeoutId = window.setTimeout(done, 1500);
              video.addEventListener("loadeddata", done, { once: true });
              video.addEventListener("loadedmetadata", done, { once: true });
            });
          }
        }

        if (!cancelled) {
          setCameraStatus("active");
        }
      } catch (error) {
        if (!cancelled) {
          switchToFallback(getCameraFallbackMessage(error));
        }
      }
    }

    void startCamera();

    return () => {
      cancelled = true;
      releaseTracks();
    };
  }, [scanMode, retryCounter, showingExistingPhoto, releaseTracks, switchToFallback]);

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
      setCameraStatus("fallback");
    }
  }

  async function handleToggleTorch() {
    const videoTrack = streamRef.current?.getVideoTracks()[0];
    if (!videoTrack || !torchSupported) {
      return;
    }

    const next = !torchOn;
    setTorchError(null);

    try {
      await videoTrack.applyConstraints({
        advanced: [{ torch: next } as TorchConstraintSet],
      });
      setTorchOn(next);
    } catch {
      setTorchError("Couldn't toggle flash on this device.");
    }
  }

  async function handleShutterCapture() {
    if (cameraStatus !== "active" || isScanning) {
      return;
    }

    const video = videoRef.current;
    if (!video || video.videoWidth <= 0 || video.videoHeight <= 0) {
      switchToFallback("Camera frame isn't ready yet. Upload a photo or try a sample PC instead.");
      return;
    }

    setCameraStatus("capturing");
    setTorchError(null);

    try {
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        throw new Error("Canvas context unavailable.");
      }

      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      stopActiveStream();

      const rawBlob = await canvasToJpegBlob(canvas);
      const resized = await resizeBlobToJpeg(rawBlob);
      setActivePhoto(resized.dataUrl);
      await scanDataUrl(resized.dataUrl);
    } catch {
      switchToFallback("Could not capture a photo from the camera. Please upload a photo instead.");
    }
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || isScanning) {
      return;
    }

    stopActiveStream();

    try {
      const resized = await resizeImageFile(file);
      setActivePhoto(resized.dataUrl);
      setFallbackNotice(null);
      setCameraStatus("fallback");
      await scanDataUrl(resized.dataUrl);
    } catch (error) {
      const message =
        error instanceof ImageFormatError
          ? error.message
          : "Could not process this image. Please upload a JPG, PNG, or WebP photo.";
      setFallbackFormatError(message);
      switchToFallback(null);
    }
  }

  function handleReset() {
    abortControllerRef.current?.abort();
    stopActiveStream();
    resetSession();
  }

  function handleRetryCamera() {
    setFallbackNotice(null);
    setFallbackFormatError(null);
    setScanError(null);
    setRetryCounter((count) => count + 1);
  }

  if (cameraStatus === "fallback" || showingExistingPhoto || Boolean(scanError)) {
    return (
      <PhotoUploadFallback
        fallbackNotice={showingExistingPhoto || scanError ? null : fallbackNotice}
        initialFormatError={fallbackFormatError}
        onRetryCamera={handleRetryCamera}
      />
    );
  }

  return (
    <section
      data-photo-surface="true"
      className="relative flex h-dvh w-full flex-col justify-between overflow-hidden bg-[#030304]"
      aria-label={MODE_HEADINGS[scanMode]}
    >
      {/* Live rear-camera video stage */}
      <video
        ref={videoRef}
        playsInline
        muted
        autoPlay
        className="absolute inset-0 h-full w-full object-cover"
      />

      {/* Subtle gradient scrims for legible overlays */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#030304]/85 via-[#030304]/40 to-transparent"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#030304]/95 via-[#030304]/60 to-transparent"
        aria-hidden="true"
      />

      {/* Corner framing brackets + center reticle */}
      <div
        data-testid="framing-brackets"
        className="pointer-events-none absolute inset-x-7 inset-y-28 mx-auto max-w-xl sm:inset-x-10"
        aria-hidden="true"
      >
        <span className="absolute top-0 left-0 h-7 w-7 rounded-tl-lg border-t-2 border-l-2 border-white/85" />
        <span className="absolute top-0 right-0 h-7 w-7 rounded-tr-lg border-t-2 border-r-2 border-white/85" />
        <span className="absolute bottom-0 left-0 h-7 w-7 rounded-bl-lg border-b-2 border-l-2 border-white/85" />
        <span className="absolute right-0 bottom-0 h-7 w-7 rounded-br-lg border-r-2 border-b-2 border-white/85" />
        <span className="absolute top-1/2 left-1/2 flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-white/45">
          <span className="h-1 w-1 rounded-full bg-white" />
        </span>
      </div>

      {/* Lens scan beam during capture / analysis */}
      {(cameraStatus === "capturing" || isScanning) && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div className="lens-scan-beam" />
        </div>
      )}

      {/* Top overlay bar */}
      <header className="relative z-10 mx-auto flex w-full max-w-lg items-center justify-between gap-2 px-4 pt-4">
        <span className="text-[15px] font-semibold tracking-[-0.015em] text-[#f3f4f6] drop-shadow-[0_2px_10px_rgba(0,0,0,0.75)]">
          {MODE_SHORT[scanMode]}
        </span>

        <div className="flex items-center gap-2">
          {torchSupported && (
            <button
              type="button"
              onClick={() => void handleToggleTorch()}
              aria-pressed={torchOn}
              aria-label={torchOn ? "Turn off flash" : "Turn on flash"}
              className={`lens-tactile inline-flex h-9 w-9 items-center justify-center rounded-[10px] ${
                torchOn ? "lens-btn-chrome" : "lens-hud-btn"
              }`}
            >
              {torchOn ? (
                <FlashlightOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Flashlight className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={handleReset}
            aria-label="Start over"
            className="lens-hud-btn lens-tactile inline-flex h-9 items-center gap-1.5 px-3 text-[12.5px] font-medium"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </header>

      {/* Center initializing / capturing status */}
      {(cameraStatus === "initializing" || cameraStatus === "capturing" || isScanning) && (
        <div className="pointer-events-none relative z-10 flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
          <div className="inline-flex items-center gap-2.5 rounded-xl border border-white/[0.16] bg-[#08090c]/85 px-4 py-2.5 text-[12.5px] font-medium text-[#f3f4f6] backdrop-blur-md">
            <Loader2 className="h-4 w-4 animate-spin text-white" aria-hidden="true" />
            <span>
              {cameraStatus === "initializing"
                ? "Opening rear camera..."
                : "Scanning hardware photo..."}
            </span>
          </div>
        </div>
      )}

      {/* Bottom angle hint & controls */}
      <div className="relative z-10 mx-auto flex w-full max-w-lg flex-col gap-3.5 px-4 pb-7">
        {torchError && (
          <p
            role="status"
            className="mx-auto rounded-[10px] border border-white/15 bg-[#08090c]/85 px-3 py-1.5 text-[11.5px] font-medium text-[#f3f4f6] backdrop-blur-md"
          >
            {torchError}
          </p>
        )}

        <p
          data-testid="angle-hint"
          className="mx-auto max-w-full rounded-[10px] bg-[#08090c]/75 px-3.5 py-2 text-center text-[12.5px] font-medium text-[#f3f4f6] backdrop-blur-md"
        >
          {scanFocus ? FOCUS_HINTS[scanFocus] : ANGLE_HINTS[scanMode]}
        </p>

        {showSampleSheet && (
          <div className="lens-drawer-enter rounded-2xl border border-white/[0.14] bg-[#0b0c10]/95 p-3 backdrop-blur-xl">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium text-[#f3f4f6]">Choose a sample PC photo</span>
              <button
                type="button"
                onClick={() => setShowSampleSheet(false)}
                aria-label="Close sample picker"
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#aeb2bc] transition hover:bg-white/[0.08] hover:text-[#f3f4f6]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <SamplePcPicker
              defaultOpen
              onBeforeRun={() => {
                stopActiveStream();
                return startNewController();
              }}
              subtle
            />
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/*"
          onChange={(event) => void handleFileChange(event)}
          className="sr-only"
          aria-label="Upload PC photo"
        />

        <div className="grid grid-cols-3 items-center gap-3 pt-1">
          <div className="flex justify-start">
            <button
              type="button"
              disabled={isScanning}
              onClick={() => fileInputRef.current?.click()}
              className="lens-hud-btn lens-tactile inline-flex min-h-11 items-center gap-1.5 px-3.5 text-[13px] font-medium disabled:opacity-50"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Upload</span>
            </button>
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              disabled={cameraStatus !== "active" || isScanning}
              onClick={() => void handleShutterCapture()}
              aria-label="Scan"
              className="lens-tactile group relative flex h-[78px] w-[78px] items-center justify-center rounded-full border-2 border-white/90 bg-white/[0.08] p-1 shadow-[0_10px_34px_rgba(0,0,0,0.72),inset_0_1px_0_rgba(255,255,255,0.4)] active:scale-90 disabled:opacity-50"
            >
              <span className="lens-pin-chrome flex h-full w-full items-center justify-center rounded-full text-xs font-semibold transition duration-200 group-hover:scale-95">
                Scan
              </span>
            </button>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={isScanning}
              onClick={() => setShowSampleSheet((open) => !open)}
              className="lens-hud-btn lens-tactile inline-flex min-h-11 items-center px-3.5 text-[13px] font-medium disabled:opacity-50"
            >
              <span>Try sample PC</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
