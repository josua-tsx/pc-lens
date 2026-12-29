"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import {
  Camera,
  Flashlight,
  FlashlightOff,
  Loader2,
  RotateCcw,
  Sparkles,
  Upload,
  X,
} from "lucide-react";
import { PhotoUploadFallback } from "@/components/photo-upload-fallback";
import { SamplePcPicker } from "@/components/sample-pc-picker";
import type { ScanMode } from "@/lib/contracts/scan";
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

export function CameraViewfinder() {
  const scanMode = useTriageStore((state) => state.scanMode) ?? "back_panel";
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
      className="relative flex h-dvh w-full flex-col justify-between overflow-hidden bg-black"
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
        className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/80 via-black/40 to-transparent"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/90 via-black/55 to-transparent"
        aria-hidden="true"
      />

      {/* Corner framing brackets */}
      <div
        data-testid="framing-brackets"
        className="pointer-events-none absolute inset-x-7 inset-y-28 sm:inset-x-8 sm:inset-y-32"
        aria-hidden="true"
      >
        <span className="absolute left-0 top-0 h-8 w-8 rounded-tl-xl border-l-[3px] border-t-[3px] border-emerald-400/90 shadow-[0_0_14px_rgba(52,211,153,0.4)]" />
        <span className="absolute right-0 top-0 h-8 w-8 rounded-tr-xl border-r-[3px] border-t-[3px] border-emerald-400/90 shadow-[0_0_14px_rgba(52,211,153,0.4)]" />
        <span className="absolute bottom-0 left-0 h-8 w-8 rounded-bl-xl border-b-[3px] border-l-[3px] border-emerald-400/90 shadow-[0_0_14px_rgba(52,211,153,0.4)]" />
        <span className="absolute bottom-0 right-0 h-8 w-8 rounded-br-xl border-b-[3px] border-r-[3px] border-emerald-400/90 shadow-[0_0_14px_rgba(52,211,153,0.4)]" />
      </div>

      {/* Lens scan beam during capture / analysis */}
      {(cameraStatus === "capturing" || isScanning) && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div className="lens-scan-beam" />
        </div>
      )}

      {/* Top overlay bar */}
      <header className="relative z-10 flex items-center justify-between gap-2 px-4 pt-4">
        <div className="inline-flex min-h-9 items-center gap-2 rounded-full bg-black/50 px-3 text-xs font-medium text-zinc-100 ring-1 ring-white/15 backdrop-blur-xl">
          <Camera className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
          <span>{MODE_HEADINGS[scanMode]}</span>
        </div>

        <div className="flex items-center gap-2">
          {torchSupported && (
            <button
              type="button"
              onClick={() => void handleToggleTorch()}
              aria-pressed={torchOn}
              aria-label={torchOn ? "Turn off flash" : "Turn on flash"}
              className={`lens-tactile inline-flex h-10 w-10 items-center justify-center rounded-full ring-1 backdrop-blur-xl ${
                torchOn
                  ? "bg-amber-400 text-zinc-950 ring-amber-200/80 shadow-[0_0_20px_rgba(251,191,36,0.5)]"
                  : "bg-black/50 text-zinc-100 ring-white/20 hover:bg-black/75"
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
            className="lens-tactile inline-flex h-10 items-center gap-1 rounded-full bg-black/50 px-3 text-xs font-medium text-zinc-100 ring-1 ring-white/20 backdrop-blur-xl hover:bg-black/75"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </header>

      {/* Center initializing / capturing status */}
      {(cameraStatus === "initializing" || cameraStatus === "capturing" || isScanning) && (
        <div className="pointer-events-none relative z-10 flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/65 px-4 py-2 text-xs font-medium text-zinc-100 backdrop-blur-md">
            <Loader2 className="h-4 w-4 animate-spin text-emerald-400" aria-hidden="true" />
            <span>
              {cameraStatus === "initializing"
                ? "Opening rear camera..."
                : "Scanning hardware photo..."}
            </span>
          </div>
        </div>
      )}

      {/* Bottom angle hint & controls */}
      <div className="relative z-10 flex flex-col gap-3 px-4 pb-6">
        {torchError && (
          <p
            role="status"
            className="mx-auto rounded-full border border-amber-400/30 bg-amber-950/75 px-3 py-1 text-[11px] font-medium text-amber-100 backdrop-blur-md"
          >
            {torchError}
          </p>
        )}

        <p
          data-testid="angle-hint"
          className="mx-auto max-w-full rounded-full border border-white/15 bg-black/65 px-3.5 py-1.5 text-center text-xs font-medium text-zinc-100 backdrop-blur-md"
        >
          {ANGLE_HINTS[scanMode]}
        </p>

        {showSampleSheet && (
          <div className="lens-drawer-enter rounded-2xl border border-white/15 bg-zinc-950/90 p-3 backdrop-blur-xl">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-medium text-zinc-200">Choose a sample PC photo</span>
              <button
                type="button"
                onClick={() => setShowSampleSheet(false)}
                aria-label="Close sample picker"
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100"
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
              className="lens-tactile inline-flex min-h-11 items-center gap-1.5 rounded-full bg-black/55 px-3.5 text-xs font-medium text-zinc-100 ring-1 ring-white/20 backdrop-blur-xl hover:bg-black/80 disabled:opacity-50"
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
              className="lens-tactile group relative flex h-[74px] w-[74px] items-center justify-center rounded-full border-[3px] border-white bg-white/15 p-1 shadow-[0_0_28px_rgba(255,255,255,0.2)] active:scale-90 disabled:opacity-50"
            >
              <span className="flex h-full w-full items-center justify-center rounded-full bg-white text-[11px] font-semibold tracking-wide text-zinc-950 transition duration-200 group-hover:scale-95 group-hover:bg-emerald-400">
                Scan
              </span>
            </button>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              disabled={isScanning}
              onClick={() => setShowSampleSheet((open) => !open)}
              className="lens-tactile inline-flex min-h-11 items-center gap-1.5 rounded-full bg-black/55 px-3.5 text-xs font-medium text-zinc-100 ring-1 ring-white/20 backdrop-blur-xl hover:bg-black/80 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
              <span>Try sample PC</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
