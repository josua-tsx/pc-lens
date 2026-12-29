import { parseApiErrorMessage } from "@/lib/api-errors";
import {
  ScanResultSchema,
  type ScanFocus,
  type ScanMode,
  type ScanResult,
} from "@/lib/contracts/scan";
import { extractBase64FromDataUrl } from "@/lib/image-resize";

export type ScanCallResult =
  { ok: true; data: ScanResult } | { ok: false; error: string; aborted?: boolean };

export async function runPhotoScan(params: {
  mode: ScanMode;
  focus?: ScanFocus;
  dataUrl: string;
  mimeType?: "image/jpeg" | "image/png" | "image/webp";
  signal?: AbortSignal;
}): Promise<ScanCallResult> {
  const mimeType = params.mimeType ?? "image/jpeg";
  const imageBase64 = extractBase64FromDataUrl(params.dataUrl);

  try {
    const response = await fetch("/api/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: params.mode,
        ...(params.focus ? { focus: params.focus } : {}),
        imageBase64,
        mimeType,
      }),
      signal: params.signal,
    });

    if (!response.ok) {
      const message = await parseApiErrorMessage(
        response,
        "Could not scan this photo right now. Please try again.",
      );
      return { ok: false, error: message };
    }

    const rawJson: unknown = await response.json();
    const validated = ScanResultSchema.safeParse(rawJson);
    if (!validated.success) {
      return {
        ok: false,
        error: "Received an unexpected scan result. Please try again.",
      };
    }

    return { ok: true, data: validated.data };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return { ok: false, error: "Scan cancelled.", aborted: true };
    }
    return {
      ok: false,
      error: "Network error. Check your connection and try again.",
    };
  }
}
