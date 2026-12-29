import { describe, expect, it } from "vitest";
import {
  GeminiTimeoutError,
  GeminiUpstreamError,
  type GeminiJsonClient,
} from "@/lib/gemini";
import { handleScanPost } from "@/lib/handlers/scan-handler";

function createRequest(body: unknown, contentType = "application/json"): Request {
  return new Request("http://127.0.0.1:3000/api/scan", {
    method: "POST",
    headers: { "Content-Type": contentType },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function stubClient(impl: () => Promise<string>): GeminiJsonClient {
  return {
    generateJson: async () => impl(),
  };
}

const VALID_SCAN_REQUEST = {
  mode: "back_panel",
  imageBase64: "dGVzdA==",
  mimeType: "image/jpeg",
};

describe("POST /api/scan handler", () => {
  it("returns 200 with a valid back_panel ScanResult", async () => {
    const response = await handleScanPost(createRequest(VALID_SCAN_REQUEST), {
      client: stubClient(async () =>
        JSON.stringify({
          mode: "back_panel",
          sceneStatus: "ok",
          framingHint: null,
          pins: [
            {
              id: "pin-cable-1",
              kind: "display_cable",
              label: "HDMI cable",
              box_2d: [150, 250, 300, 420],
              priority: 1,
              summary: "Cable is connected to the motherboard area.",
            },
          ],
          hasDiscreteGpu: true,
          displayCableLocation: "motherboard",
          ledStatus: null,
          ledLabel: null,
          postCode: null,
        }),
      ),
    });

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.sceneStatus).toBe("ok");
    expect(data.hasDiscreteGpu).toBe(true);
    expect(data.displayCableLocation).toBe("motherboard");
    expect(data.pins).toHaveLength(1);
  });

  it("returns 200 with a valid inside_case ScanResult", async () => {
    const response = await handleScanPost(
      createRequest({ ...VALID_SCAN_REQUEST, mode: "inside_case" }),
      {
        client: stubClient(async () =>
          JSON.stringify({
            mode: "inside_case",
            sceneStatus: "ok",
            framingHint: null,
            pins: [
              {
                id: "pin-dram",
                kind: "debug_led",
                label: "DRAM LED",
                box_2d: [380, 620, 460, 700],
                priority: 1,
                summary: "Amber DRAM debug light is lit.",
              },
            ],
            hasDiscreteGpu: null,
            displayCableLocation: null,
            ledStatus: "legible",
            ledLabel: "DRAM",
            postCode: null,
          }),
        ),
      },
    );

    expect(response.status).toBe(200);
    const data = await response.json();
    expect(data.ledStatus).toBe("legible");
    expect(data.ledLabel).toBe("DRAM");
  });

  it("returns 502 when sceneStatus !== ok includes pins", async () => {
    const response = await handleScanPost(createRequest(VALID_SCAN_REQUEST), {
      client: stubClient(async () =>
        JSON.stringify({
          mode: "back_panel",
          sceneStatus: "incomplete_framing",
          framingHint: "Step back so both zones are visible.",
          pins: [
            {
              id: "pin-1",
              kind: "motherboard_io",
              label: "Motherboard I/O",
              box_2d: [100, 100, 200, 200],
              priority: 1,
              summary: "Top I/O ports.",
            },
          ],
          hasDiscreteGpu: null,
          displayCableLocation: null,
          ledStatus: null,
          ledLabel: null,
          postCode: null,
        }),
      ),
    });

    expect(response.status).toBe(502);
    const data = await response.json();
    expect(data.error.code).toBe("INVALID_AI_OUTPUT");
  });

  it("returns 502 when AI returns out-of-range box_2d", async () => {
    const response = await handleScanPost(createRequest(VALID_SCAN_REQUEST), {
      client: stubClient(async () =>
        JSON.stringify({
          mode: "back_panel",
          sceneStatus: "ok",
          framingHint: null,
          pins: [
            {
              id: "pin-bad",
              kind: "display_cable",
              label: "Cable",
              box_2d: [100, 200, 1050, 400],
              priority: 1,
              summary: "Out of range.",
            },
          ],
          hasDiscreteGpu: true,
          displayCableLocation: "motherboard",
          ledStatus: null,
          ledLabel: null,
          postCode: null,
        }),
      ),
    });

    expect(response.status).toBe(502);
    const data = await response.json();
    expect(data.error.code).toBe("INVALID_AI_OUTPUT");
  });

  it("returns 502 when AI returns degenerate box_2d", async () => {
    const response = await handleScanPost(createRequest(VALID_SCAN_REQUEST), {
      client: stubClient(async () =>
        JSON.stringify({
          mode: "back_panel",
          sceneStatus: "ok",
          framingHint: null,
          pins: [
            {
              id: "pin-degen",
              kind: "display_cable",
              label: "Cable",
              box_2d: [400, 200, 400, 500],
              priority: 1,
              summary: "Zero height.",
            },
          ],
          hasDiscreteGpu: true,
          displayCableLocation: "motherboard",
          ledStatus: null,
          ledLabel: null,
          postCode: null,
        }),
      ),
    });

    expect(response.status).toBe(502);
    const data = await response.json();
    expect(data.error.code).toBe("INVALID_AI_OUTPUT");
  });

  it("returns 400 on malformed request JSON", async () => {
    const response = await handleScanPost(createRequest("{bad json"));
    expect(response.status).toBe(400);
    const data = await response.json();
    expect(data.error.code).toBe("INVALID_JSON");
  });

  it("returns 502 on malformed AI JSON output", async () => {
    const response = await handleScanPost(createRequest(VALID_SCAN_REQUEST), {
      client: stubClient(async () => "not valid json {"),
    });
    expect(response.status).toBe(502);
    const data = await response.json();
    expect(data.error.code).toBe("INVALID_AI_OUTPUT");
  });

  it("returns 413 when payload exceeds 1.5 MB", async () => {
    const oversized = "a".repeat(1.6 * 1024 * 1024);
    const response = await handleScanPost(
      createRequest({ ...VALID_SCAN_REQUEST, imageBase64: oversized }),
    );
    expect(response.status).toBe(413);
    const data = await response.json();
    expect(data.error.code).toBe("PAYLOAD_TOO_LARGE");
  });

  it("returns 415 on unsupported image MIME type", async () => {
    const response = await handleScanPost(
      createRequest({ ...VALID_SCAN_REQUEST, mimeType: "image/heic" }),
    );
    expect(response.status).toBe(415);
    const data = await response.json();
    expect(data.error.code).toBe("UNSUPPORTED_MEDIA_TYPE");
  });

  it("returns 504 on Gemini timeout", async () => {
    const response = await handleScanPost(createRequest(VALID_SCAN_REQUEST), {
      client: stubClient(async () => {
        throw new GeminiTimeoutError("Timed out");
      }),
    });
    expect(response.status).toBe(504);
    const data = await response.json();
    expect(data.error.code).toBe("UPSTREAM_TIMEOUT");
  });

  it("returns 429 on upstream Gemini rate limit", async () => {
    const response = await handleScanPost(createRequest(VALID_SCAN_REQUEST), {
      client: stubClient(async () => {
        throw new GeminiUpstreamError("Quota exceeded", 429);
      }),
    });
    expect(response.status).toBe(429);
    const data = await response.json();
    expect(data.error.code).toBe("RATE_LIMITED");
  });
});
