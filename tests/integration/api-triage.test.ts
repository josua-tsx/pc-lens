import { describe, expect, it, vi } from "vitest";
import { GeminiTimeoutError, GeminiUpstreamError, type GeminiJsonClient } from "@/lib/gemini";
import { handleTriagePost } from "@/lib/handlers/triage-handler";

function makeRequest(body: unknown): Request {
  return new Request("http://127.0.0.1:3000/api/triage", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function makeStubClient(impl: GeminiJsonClient["generateJson"]): GeminiJsonClient {
  return { generateJson: vi.fn(impl) };
}

describe("POST /api/triage handler", () => {
  it("returns a validated triage response and calls Gemini with thinkingBudget 0", async () => {
    const client = makeStubClient(async () =>
      JSON.stringify({
        bucket: "no_display",
        reason: "The PC turns on but the monitor stays blank.",
      }),
    );

    const response = await handleTriagePost(makeRequest({ text: "PC fans spin, no signal" }), {
      client,
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      bucket: "no_display",
      reason: "The PC turns on but the monitor stays blank.",
    });
    expect(client.generateJson).toHaveBeenCalledTimes(1);
    expect(client.generateJson).toHaveBeenCalledWith(
      expect.objectContaining({
        model: "gemini-2.5-flash",
        thinkingBudget: 0,
        timeoutMs: 20_000,
      }),
    );
  });

  it("returns 400 for malformed JSON body without calling Gemini", async () => {
    const client = makeStubClient(async () => "");
    const response = await handleTriagePost(makeRequest("{bad json"), { client });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: {
        code: "INVALID_JSON",
        message: expect.any(String),
      },
    });
    expect(client.generateJson).not.toHaveBeenCalled();
  });

  it.each([
    ["empty string", ""],
    ["whitespace only", "   "],
    ["too short", "hi"],
    ["too long", "x".repeat(281)],
  ])("returns 400 for %s input without calling Gemini", async (_label, text) => {
    const client = makeStubClient(async () => "");
    const response = await handleTriagePost(makeRequest({ text }), { client });

    expect(response.status).toBe(400);
    const body = (await response.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe("VALIDATION_ERROR");
    expect(body.error.message.length).toBeGreaterThan(0);
    expect(client.generateJson).not.toHaveBeenCalled();
  });

  it("returns 502 when Gemini returns malformed JSON", async () => {
    const client = makeStubClient(async () => "{not valid json");
    const response = await handleTriagePost(makeRequest({ text: "My screen is black" }), {
      client,
    });

    expect(response.status).toBe(502);
    const body = (await response.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe("INVALID_AI_OUTPUT");
  });

  it("returns 502 when Gemini returns an invalid bucket", async () => {
    const client = makeStubClient(async () =>
      JSON.stringify({ bucket: "windows_bsod", reason: "Looks like a driver crash." }),
    );
    const response = await handleTriagePost(makeRequest({ text: "Blue screen on boot" }), {
      client,
    });

    expect(response.status).toBe(502);
    const body = (await response.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe("INVALID_AI_OUTPUT");
  });

  it("returns 504 on Gemini timeout", async () => {
    const client = makeStubClient(async () => {
      throw new GeminiTimeoutError("Timed out waiting for Gemini.");
    });
    const response = await handleTriagePost(makeRequest({ text: "Light on motherboard" }), {
      client,
    });

    expect(response.status).toBe(504);
    const body = (await response.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe("UPSTREAM_TIMEOUT");
  });

  it("returns 429 on upstream Gemini rate limit", async () => {
    const client = makeStubClient(async () => {
      throw new GeminiUpstreamError("Quota exceeded", 429);
    });
    const response = await handleTriagePost(makeRequest({ text: "Computer will not turn on" }), {
      client,
    });

    expect(response.status).toBe(429);
    const body = (await response.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe("RATE_LIMITED");
  });

  it("returns 413 for payloads exceeding 1.5 MB without calling Gemini", async () => {
    const client = makeStubClient(async () => "");
    const oversizedBody = JSON.stringify({ text: "a".repeat(1.6 * 1024 * 1024) });
    const response = await handleTriagePost(makeRequest(oversizedBody), { client });

    expect(response.status).toBe(413);
    const body = (await response.json()) as { error: { code: string; message: string } };
    expect(body.error.code).toBe("PAYLOAD_TOO_LARGE");
    expect(client.generateJson).not.toHaveBeenCalled();
  });
});
