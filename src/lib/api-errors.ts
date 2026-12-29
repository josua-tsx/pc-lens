import { NextResponse } from "next/server";

export const API_ERROR_STATUSES = {
  badRequest: 400,
  payloadTooLarge: 413,
  unsupportedMediaType: 415,
  rateLimited: 429,
  badGateway: 502,
  gatewayTimeout: 504,
} as const;

export type ApiErrorStatus = (typeof API_ERROR_STATUSES)[keyof typeof API_ERROR_STATUSES];

export interface ApiErrorEnvelope {
  error: {
    code: string;
    message: string;
  };
}

export function createApiErrorEnvelope(code: string, message: string): ApiErrorEnvelope {
  return {
    error: {
      code,
      message,
    },
  };
}

export function apiErrorResponse(
  status: ApiErrorStatus,
  code: string,
  message: string,
): NextResponse<ApiErrorEnvelope> {
  return NextResponse.json(createApiErrorEnvelope(code, message), { status });
}

export async function parseApiErrorMessage(
  response: Response,
  fallbackMessage: string,
): Promise<string> {
  if (response.status === API_ERROR_STATUSES.rateLimited) {
    return "Too many requests right now. Please wait a moment and try again.";
  }
  if (response.status === API_ERROR_STATUSES.payloadTooLarge) {
    return "Request payload is too large. Please try a smaller photo.";
  }
  if (response.status === API_ERROR_STATUSES.gatewayTimeout) {
    return "The request timed out. Please try again.";
  }

  try {
    const data = (await response.json()) as Partial<ApiErrorEnvelope>;
    const message = data.error?.message;
    if (typeof message === "string" && message.trim().length > 0) {
      return message;
    }
  } catch {
    // Non-JSON gateway or WAF response; fall through to friendly fallback.
  }

  return fallbackMessage;
}
