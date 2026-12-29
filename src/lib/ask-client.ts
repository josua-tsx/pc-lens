import { parseApiErrorMessage } from "@/lib/api-errors";
import {
  AskResponseSchema,
  type AskResponse,
  type AskTurn,
} from "@/lib/contracts/ask";
import type { AllowedImageMimeType, DetectedPin } from "@/lib/contracts/scan";
import { extractBase64FromDataUrl } from "@/lib/image-resize";

export type AskCallResult =
  | { ok: true; data: AskResponse }
  | { ok: false; error: string; aborted?: boolean };

export async function runAskQuestion(params: {
  question: string;
  dataUrl: string;
  mimeType?: AllowedImageMimeType;
  pinContext: DetectedPin | null;
  activeStepTitle: string | null;
  safetyConfirmed: boolean;
  history: AskTurn[];
  signal?: AbortSignal;
}): Promise<AskCallResult> {
  const mimeType = params.mimeType ?? "image/jpeg";
  const imageBase64 = extractBase64FromDataUrl(params.dataUrl);

  try {
    const response = await fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        question: params.question.trim(),
        imageBase64,
        mimeType,
        pinContext: params.pinContext,
        activeStepTitle: params.activeStepTitle,
        safetyConfirmed: params.safetyConfirmed,
        history: params.history,
      }),
      signal: params.signal,
    });

    if (!response.ok) {
      const message = await parseApiErrorMessage(
        response,
        "Could not answer this question right now. Please try again.",
      );
      return { ok: false, error: message };
    }

    const rawJson: unknown = await response.json();
    const validated = AskResponseSchema.safeParse(rawJson);
    if (!validated.success) {
      return {
        ok: false,
        error: "Received an unexpected answer format. Please try again.",
      };
    }

    return { ok: true, data: validated.data };
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      return { ok: false, error: "Question cancelled.", aborted: true };
    }
    return {
      ok: false,
      error: "Network error. Check your connection and try again.",
    };
  }
}
