import { describe, expect, it } from "vitest";
import { MAX_ASK_BODY_BYTES } from "@/lib/contracts/ask";
import {
  GeminiTimeoutError,
  GeminiUpstreamError,
  type GeminiGenerateJsonParams,
  type GeminiJsonClient,
} from "@/lib/gemini";
import { handleAskPost } from "@/lib/handlers/ask-handler";

function createRequest(body: unknown, contentType = "application/json"): Request {
  return new Request("http://127.0.0.1:3000/api/ask", {
    method: "POST",
    headers: { "Content-Type": contentType },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function stubClient(
  impl: (params: GeminiGenerateJsonParams) => Promise<string>,
): GeminiJsonClient {
  return {
    generateJson: impl,
  };
}

const VALID_ASK_REQUEST = {
  question: "Is this the right latch to push?",
  imageBase64: "dGVzdA==",
  mimeType: "image/jpeg",
  pinContext: {
    id: "pin-dram",
    kind: "debug_led",
    label: "DRAM LED",
    box_2d: [380, 620, 460, 700],
    priority: 1,
    summary: "Amber DRAM debug light is lit.",
  },
  activeStepTitle: "Reseat RAM sticks",
  safetyConfirmed: true,
  history: [],
};

describe("POST /api/ask handler", () => {
  it("returns 200 with a valid answer and calls gemini-2.5-flash with thinkingBudget 0", async () => {
    let capturedParams: GeminiGenerateJsonParams | undefined;

    const response = await handleAskPost(createRequest(VALID_ASK_REQUEST), {
      client: stubClient(async (params) => {
        capturedParams = params;
        return JSON.stringify({
          answer: "Yes, press the small plastic latch at the top of the RAM slot until it clicks.",
        });
      }),
    });

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.answer).toContain("plastic latch");
    expect(capturedParams?.model).toBe("gemini-2.5-flash");
    expect(capturedParams?.thinkingBudget).toBe(0);
  });

  it("returns 400 on empty or whitespace question", async () => {
    const response = await handleAskPost(
      createRequest({ ...VALID_ASK_REQUEST, question: "   " }),
      { client: stubClient(async () => JSON.stringify({ answer: "unused" })) },
    );

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 400 when history.length === 5", async () => {
    const fiveTurns = Array.from({ length: 5 }, (_, i) => ({
      question: `Q${i + 1}`,
      answer: `A${i + 1}`,
    }));

    const response = await handleAskPost(
      createRequest({ ...VALID_ASK_REQUEST, history: fiveTurns }),
      { client: stubClient(async () => JSON.stringify({ answer: "unused" })) },
    );

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 400 on malformed JSON", async () => {
    const response = await handleAskPost(createRequest("{not-json"), {
      client: stubClient(async () => JSON.stringify({ answer: "unused" })),
    });

    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error.code).toBe("INVALID_JSON");
  });

  it("returns 413 when payload exceeds 1.5 MB", async () => {
    const hugeBase64 = "a".repeat(MAX_ASK_BODY_BYTES + 100);
    const response = await handleAskPost(
      createRequest({ ...VALID_ASK_REQUEST, imageBase64: hugeBase64 }),
      { client: stubClient(async () => JSON.stringify({ answer: "unused" })) },
    );

    expect(response.status).toBe(413);
    const data = await response.json();
    expect(data.error.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("returns 415 on unsupported image MIME type", async () => {
    const response = await handleAskPost(
      createRequest({ ...VALID_ASK_REQUEST, mimeType: "image/heic" }),
      { client: stubClient(async () => JSON.stringify({ answer: "unused" })) },
    );

    expect(response.status).toBe(415);
    const data = await response.json();
    expect(data.error.code).toBe("UNSUPPORTED_MEDIA_TYPE");
  });

  it("returns 504 on Gemini timeout", async () => {
    const response = await handleAskPost(createRequest(VALID_ASK_REQUEST), {
      client: stubClient(async () => {
        throw new GeminiTimeoutError("Timed out.");
      }),
    });

    expect(response.status).toBe(504);
    const data = await response.json();
    expect(data.error.code).toBe("UPSTREAM_TIMEOUT");
  });

  it("returns 502 on invalid AI JSON", async () => {
    const response = await handleAskPost(createRequest(VALID_ASK_REQUEST), {
      client: stubClient(async () => "not valid json"),
    });

    expect(response.status).toBe(502);
    const data = await response.json();
    expect(data.error.code).toBe("INVALID_AI_OUTPUT");
  });

  it("returns 429 on upstream rate limit", async () => {
    const response = await handleAskPost(createRequest(VALID_ASK_REQUEST), {
      client: stubClient(async () => {
        throw new GeminiUpstreamError("Rate limited", 429);
      }),
    });

    expect(response.status).toBe(429);
    const data = await response.json();
    expect(data.error.code).toBe("RATE_LIMITED");
  });
});
