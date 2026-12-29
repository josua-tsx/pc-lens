import { GoogleGenAI, type ContentListUnion, type Schema } from "@google/genai";

export const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";
export const DEFAULT_GEMINI_TIMEOUT_MS = 20_000;

export interface GeminiGenerateJsonParams {
  model: string;
  systemInstruction: string;
  contents: ContentListUnion;
  responseSchema: Schema;
  thinkingBudget: number;
  timeoutMs?: number;
}

export interface GeminiJsonClient {
  generateJson(params: GeminiGenerateJsonParams): Promise<string>;
}

export class GeminiTimeoutError extends Error {
  constructor(message = "Timed out waiting for Gemini.") {
    super(message);
    this.name = "GeminiTimeoutError";
  }
}

export class GeminiUpstreamError extends Error {
  readonly status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = "GeminiUpstreamError";
    this.status = status;
  }
}

function getUpstreamStatus(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null) {
    return undefined;
  }
  const maybeStatus = (error as { status?: unknown }).status;
  if (typeof maybeStatus === "number") {
    return maybeStatus;
  }
  const maybeCode = (error as { code?: unknown }).code;
  if (typeof maybeCode === "number") {
    return maybeCode;
  }
  return undefined;
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
}

export function createGeminiClient(apiKey = process.env.GEMINI_API_KEY): GeminiJsonClient {
  return {
    async generateJson(params: GeminiGenerateJsonParams): Promise<string> {
      if (!apiKey || apiKey.trim().length === 0) {
        throw new GeminiUpstreamError("GEMINI_API_KEY is not configured on the server.");
      }

      const ai = new GoogleGenAI({ apiKey });
      const timeoutMs = params.timeoutMs ?? DEFAULT_GEMINI_TIMEOUT_MS;
      const controller = new AbortController();
      const timeoutId = setTimeout(() => {
        controller.abort();
      }, timeoutMs);

      try {
        const response = await ai.models.generateContent({
          model: params.model,
          contents: params.contents,
          config: {
            systemInstruction: params.systemInstruction,
            responseMimeType: "application/json",
            responseSchema: params.responseSchema,
            thinkingConfig: {
              thinkingBudget: params.thinkingBudget,
            },
            abortSignal: controller.signal,
          },
        });

        const text = response.text;
        if (typeof text !== "string" || text.trim().length === 0) {
          throw new GeminiUpstreamError("Gemini returned an empty response.");
        }
        return text;
      } catch (error) {
        if (controller.signal.aborted || isAbortError(error)) {
          throw new GeminiTimeoutError(
            `Gemini request exceeded the ${Math.round(timeoutMs / 1000)}s timeout.`,
          );
        }
        if (error instanceof GeminiTimeoutError || error instanceof GeminiUpstreamError) {
          throw error;
        }
        const status = getUpstreamStatus(error);
        const message =
          error instanceof Error ? error.message : "Failed to reach Gemini upstream service.";
        throw new GeminiUpstreamError(message, status);
      } finally {
        clearTimeout(timeoutId);
      }
    },
  };
}
