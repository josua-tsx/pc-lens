import { API_ERROR_STATUSES, apiErrorResponse } from "@/lib/api-errors";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_SCAN_BODY_BYTES,
  ScanRequestSchema,
  ScanResultSchema,
} from "@/lib/contracts/scan";
import {
  DEFAULT_GEMINI_TIMEOUT_MS,
  GeminiTimeoutError,
  GeminiUpstreamError,
  createGeminiClient,
  type GeminiJsonClient,
} from "@/lib/gemini";
import {
  SCAN_MODEL,
  SCAN_RESPONSE_SCHEMA,
  SCAN_SYSTEM_INSTRUCTION,
  buildScanPrompt,
  getScanThinkingBudget,
} from "@/lib/prompts/scan";

export interface ScanHandlerOptions {
  client?: GeminiJsonClient;
  timeoutMs?: number;
  thinkingBudget?: number;
}

export async function handleScanPost(
  request: Request,
  options: ScanHandlerOptions = {},
): Promise<Response> {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number.parseInt(contentLengthHeader, 10);
    if (!Number.isNaN(contentLength) && contentLength > MAX_SCAN_BODY_BYTES) {
      return apiErrorResponse(
        API_ERROR_STATUSES.payloadTooLarge,
        "PAYLOAD_TOO_LARGE",
        "Photo payload exceeds the 1.5 MB limit. Please upload a smaller image.",
      );
    }
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return apiErrorResponse(
      API_ERROR_STATUSES.badRequest,
      "INVALID_JSON",
      "Could not read request body.",
    );
  }

  if (Buffer.byteLength(rawText, "utf8") > MAX_SCAN_BODY_BYTES) {
    return apiErrorResponse(
      API_ERROR_STATUSES.payloadTooLarge,
      "PAYLOAD_TOO_LARGE",
      "Photo payload exceeds the 1.5 MB limit. Please upload a smaller image.",
    );
  }

  let rawBody: unknown;
  try {
    rawBody = JSON.parse(rawText);
  } catch {
    return apiErrorResponse(
      API_ERROR_STATUSES.badRequest,
      "INVALID_JSON",
      "Request body must be valid JSON.",
    );
  }

  if (typeof rawBody === "object" && rawBody !== null && "mimeType" in rawBody) {
    const maybeMime = (rawBody as { mimeType?: unknown }).mimeType;
    if (
      typeof maybeMime === "string" &&
      !(ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(maybeMime)
    ) {
      return apiErrorResponse(
        API_ERROR_STATUSES.unsupportedMediaType,
        "UNSUPPORTED_MEDIA_TYPE",
        "Unsupported image format. Please use a JPG, PNG, or WebP photo.",
      );
    }
  }

  const parsedRequest = ScanRequestSchema.safeParse(rawBody);
  if (!parsedRequest.success) {
    const firstIssue = parsedRequest.error.issues[0];
    return apiErrorResponse(
      API_ERROR_STATUSES.badRequest,
      "VALIDATION_ERROR",
      firstIssue?.message ?? "Invalid scan request.",
    );
  }

  const client = options.client ?? createGeminiClient();
  const timeoutMs = options.timeoutMs ?? DEFAULT_GEMINI_TIMEOUT_MS;
  const thinkingBudget = options.thinkingBudget ?? getScanThinkingBudget();

  let rawModelOutput: string;
  try {
    rawModelOutput = await client.generateJson({
      model: SCAN_MODEL,
      systemInstruction: SCAN_SYSTEM_INSTRUCTION,
      contents: [
        {
          role: "user",
          parts: [
            { text: buildScanPrompt(parsedRequest.data.mode, parsedRequest.data.focus) },
            {
              inlineData: {
                data: parsedRequest.data.imageBase64,
                mimeType: parsedRequest.data.mimeType,
              },
            },
          ],
        },
      ],
      responseSchema: SCAN_RESPONSE_SCHEMA,
      thinkingBudget,
      timeoutMs,
    });
  } catch (error) {
    if (error instanceof GeminiTimeoutError) {
      return apiErrorResponse(
        API_ERROR_STATUSES.gatewayTimeout,
        "UPSTREAM_TIMEOUT",
        "Photo scan timed out. Please try again.",
      );
    }
    if (error instanceof GeminiUpstreamError && error.status === API_ERROR_STATUSES.rateLimited) {
      return apiErrorResponse(
        API_ERROR_STATUSES.rateLimited,
        "RATE_LIMITED",
        "AI scan is temporarily busy. Please wait a moment and try again.",
      );
    }
    return apiErrorResponse(
      API_ERROR_STATUSES.badGateway,
      "UPSTREAM_ERROR",
      "Could not analyze this photo right now. Please try again.",
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawModelOutput);
  } catch {
    return apiErrorResponse(
      API_ERROR_STATUSES.badGateway,
      "INVALID_AI_OUTPUT",
      "Received an unreadable response from photo scan. Please try again.",
    );
  }

  const parsedResponse = ScanResultSchema.safeParse(parsedJson);
  if (!parsedResponse.success) {
    return apiErrorResponse(
      API_ERROR_STATUSES.badGateway,
      "INVALID_AI_OUTPUT",
      "Received an unexpected scan result. Please try again.",
    );
  }

  return Response.json(parsedResponse.data, { status: 200 });
}
