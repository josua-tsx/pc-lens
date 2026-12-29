import { API_ERROR_STATUSES, apiErrorResponse } from "@/lib/api-errors";
import {
  AskRequestSchema,
  AskResponseSchema,
  MAX_ASK_BODY_BYTES,
} from "@/lib/contracts/ask";
import { ALLOWED_IMAGE_MIME_TYPES } from "@/lib/contracts/scan";
import {
  DEFAULT_GEMINI_TIMEOUT_MS,
  GeminiTimeoutError,
  GeminiUpstreamError,
  createGeminiClient,
  type GeminiJsonClient,
} from "@/lib/gemini";
import {
  ASK_MODEL,
  ASK_RESPONSE_SCHEMA,
  ASK_SYSTEM_INSTRUCTION,
  ASK_THINKING_BUDGET,
  buildAskPrompt,
} from "@/lib/prompts/ask";

export interface AskHandlerOptions {
  client?: GeminiJsonClient;
  timeoutMs?: number;
}

export async function handleAskPost(
  request: Request,
  options: AskHandlerOptions = {},
): Promise<Response> {
  const contentLengthHeader = request.headers.get("content-length");
  if (contentLengthHeader) {
    const contentLength = Number.parseInt(contentLengthHeader, 10);
    if (!Number.isNaN(contentLength) && contentLength > MAX_ASK_BODY_BYTES) {
      return apiErrorResponse(
        API_ERROR_STATUSES.payloadTooLarge,
        "PAYLOAD_TOO_LARGE",
        "Request payload exceeds the 1.5 MB limit. Please try a smaller photo.",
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

  if (Buffer.byteLength(rawText, "utf8") > MAX_ASK_BODY_BYTES) {
    return apiErrorResponse(
      API_ERROR_STATUSES.payloadTooLarge,
      "PAYLOAD_TOO_LARGE",
      "Request payload exceeds the 1.5 MB limit. Please try a smaller photo.",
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

  const parsedRequest = AskRequestSchema.safeParse(rawBody);
  if (!parsedRequest.success) {
    const firstIssue = parsedRequest.error.issues[0];
    return apiErrorResponse(
      API_ERROR_STATUSES.badRequest,
      "VALIDATION_ERROR",
      firstIssue?.message ?? "Invalid question request.",
    );
  }

  const client = options.client ?? createGeminiClient();
  const timeoutMs = options.timeoutMs ?? DEFAULT_GEMINI_TIMEOUT_MS;

  let rawModelOutput: string;
  try {
    rawModelOutput = await client.generateJson({
      model: ASK_MODEL,
      systemInstruction: ASK_SYSTEM_INSTRUCTION,
      contents: [
        {
          role: "user",
          parts: [
            {
              text: buildAskPrompt({
                question: parsedRequest.data.question,
                pinContext: parsedRequest.data.pinContext,
                activeStepTitle: parsedRequest.data.activeStepTitle,
                safetyConfirmed: parsedRequest.data.safetyConfirmed,
                history: parsedRequest.data.history,
              }),
            },
            {
              inlineData: {
                data: parsedRequest.data.imageBase64,
                mimeType: parsedRequest.data.mimeType,
              },
            },
          ],
        },
      ],
      responseSchema: ASK_RESPONSE_SCHEMA,
      thinkingBudget: ASK_THINKING_BUDGET,
      timeoutMs,
    });
  } catch (error) {
    if (error instanceof GeminiTimeoutError) {
      return apiErrorResponse(
        API_ERROR_STATUSES.gatewayTimeout,
        "UPSTREAM_TIMEOUT",
        "Answer request timed out. Please try again.",
      );
    }
    if (error instanceof GeminiUpstreamError && error.status === API_ERROR_STATUSES.rateLimited) {
      return apiErrorResponse(
        API_ERROR_STATUSES.rateLimited,
        "RATE_LIMITED",
        "Ask is temporarily busy. Please wait a moment and try again.",
      );
    }
    return apiErrorResponse(
      API_ERROR_STATUSES.badGateway,
      "UPSTREAM_ERROR",
      "Could not answer this question right now. Please try again.",
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawModelOutput);
  } catch {
    return apiErrorResponse(
      API_ERROR_STATUSES.badGateway,
      "INVALID_AI_OUTPUT",
      "Received an unreadable answer. Please try again.",
    );
  }

  const parsedResponse = AskResponseSchema.safeParse(parsedJson);
  if (!parsedResponse.success) {
    return apiErrorResponse(
      API_ERROR_STATUSES.badGateway,
      "INVALID_AI_OUTPUT",
      "Received an unexpected answer format. Please try again.",
    );
  }

  return Response.json(parsedResponse.data, { status: 200 });
}
