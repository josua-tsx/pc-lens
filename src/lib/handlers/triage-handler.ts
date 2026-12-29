import { API_ERROR_STATUSES, apiErrorResponse } from "@/lib/api-errors";
import { TriageRequestSchema, TriageResponseSchema } from "@/lib/contracts/triage";
import {
  DEFAULT_GEMINI_TIMEOUT_MS,
  GeminiTimeoutError,
  GeminiUpstreamError,
  createGeminiClient,
  type GeminiJsonClient,
} from "@/lib/gemini";
import {
  TRIAGE_MODEL,
  TRIAGE_RESPONSE_SCHEMA,
  TRIAGE_SYSTEM_INSTRUCTION,
  TRIAGE_THINKING_BUDGET,
  buildTriagePrompt,
} from "@/lib/prompts/triage";

export interface TriageHandlerOptions {
  client?: GeminiJsonClient;
  timeoutMs?: number;
}

export async function handleTriagePost(
  request: Request,
  options: TriageHandlerOptions = {},
): Promise<Response> {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return apiErrorResponse(
      API_ERROR_STATUSES.badRequest,
      "INVALID_JSON",
      "Request body must be valid JSON.",
    );
  }

  const parsedRequest = TriageRequestSchema.safeParse(rawBody);
  if (!parsedRequest.success) {
    const firstIssue = parsedRequest.error.issues[0];
    return apiErrorResponse(
      API_ERROR_STATUSES.badRequest,
      "VALIDATION_ERROR",
      firstIssue?.message ?? "Please enter a short symptom description (3–280 characters).",
    );
  }

  const client = options.client ?? createGeminiClient();
  const timeoutMs = options.timeoutMs ?? DEFAULT_GEMINI_TIMEOUT_MS;

  let rawModelOutput: string;
  try {
    rawModelOutput = await client.generateJson({
      model: TRIAGE_MODEL,
      systemInstruction: TRIAGE_SYSTEM_INSTRUCTION,
      contents: buildTriagePrompt(parsedRequest.data.text),
      responseSchema: TRIAGE_RESPONSE_SCHEMA,
      thinkingBudget: TRIAGE_THINKING_BUDGET,
      timeoutMs,
    });
  } catch (error) {
    if (error instanceof GeminiTimeoutError) {
      return apiErrorResponse(
        API_ERROR_STATUSES.gatewayTimeout,
        "UPSTREAM_TIMEOUT",
        "Symptom triage timed out. Please try again.",
      );
    }
    if (error instanceof GeminiUpstreamError && error.status === API_ERROR_STATUSES.rateLimited) {
      return apiErrorResponse(
        API_ERROR_STATUSES.rateLimited,
        "RATE_LIMITED",
        "AI triage is temporarily busy. Please try again shortly.",
      );
    }
    return apiErrorResponse(
      API_ERROR_STATUSES.badGateway,
      "UPSTREAM_ERROR",
      "Could not reach symptom triage right now. Please try again.",
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawModelOutput);
  } catch {
    return apiErrorResponse(
      API_ERROR_STATUSES.badGateway,
      "INVALID_AI_OUTPUT",
      "Received an unreadable response from symptom triage. Please try again.",
    );
  }

  const parsedResponse = TriageResponseSchema.safeParse(parsedJson);
  if (!parsedResponse.success) {
    return apiErrorResponse(
      API_ERROR_STATUSES.badGateway,
      "INVALID_AI_OUTPUT",
      "Received an unexpected classification from symptom triage. Please try again.",
    );
  }

  return Response.json(parsedResponse.data, { status: 200 });
}
