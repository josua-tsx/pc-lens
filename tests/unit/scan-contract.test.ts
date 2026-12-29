import { describe, expect, it } from "vitest";
import {
  Box2dSchema,
  ScanRequestSchema,
  ScanResultSchema,
  type ScanResult,
} from "@/lib/contracts/scan";
import { projectBoxToPin } from "@/lib/pin-projection";
import { createTriageStore } from "@/store/triage-store";

describe("Box2dSchema", () => {
  it("accepts valid integer coordinates within 0–1000", () => {
    expect(Box2dSchema.safeParse([0, 0, 1000, 1000]).success).toBe(true);
    expect(Box2dSchema.safeParse([120, 340, 260, 480]).success).toBe(true);
  });

  it("rejects out-of-range coordinates without clamping", () => {
    expect(Box2dSchema.safeParse([-1, 100, 500, 600]).success).toBe(false);
    expect(Box2dSchema.safeParse([100, 100, 1001, 600]).success).toBe(false);
    expect(Box2dSchema.safeParse([100, 1200, 500, 1400]).success).toBe(false);
  });

  it("rejects degenerate boxes where ymin >= ymax or xmin >= xmax", () => {
    expect(Box2dSchema.safeParse([500, 100, 500, 600]).success).toBe(false);
    expect(Box2dSchema.safeParse([600, 100, 400, 600]).success).toBe(false);
    expect(Box2dSchema.safeParse([100, 500, 400, 500]).success).toBe(false);
    expect(Box2dSchema.safeParse([100, 700, 400, 500]).success).toBe(false);
  });

  it("rejects non-integer coordinates", () => {
    expect(Box2dSchema.safeParse([10.5, 20, 300, 400]).success).toBe(false);
  });
});

describe("ScanResultSchema", () => {
  const validPin = {
    id: "pin-cable-1",
    kind: "display_cable" as const,
    label: "HDMI cable",
    box_2d: [200, 300, 400, 500] as [number, number, number, number],
    priority: 1,
    summary: "Display cable plugged into the motherboard I/O area.",
  };

  it("accepts a valid ok back_panel result with pins", () => {
    const result: ScanResult = {
      mode: "back_panel",
      sceneStatus: "ok",
      framingHint: null,
      pins: [validPin],
      hasDiscreteGpu: true,
      displayCableLocation: "motherboard",
      ledStatus: null,
      ledLabel: null,
      postCode: null,
    };

    expect(ScanResultSchema.safeParse(result).success).toBe(true);
  });

  it("rejects non-ok sceneStatus with non-empty pins", () => {
    const parsed = ScanResultSchema.safeParse({
      mode: "back_panel",
      sceneStatus: "incomplete_framing",
      framingHint: "Step back so both the top ports and lower slots fit in frame.",
      pins: [validPin],
      hasDiscreteGpu: null,
      displayCableLocation: null,
      ledStatus: null,
      ledLabel: null,
      postCode: null,
    });

    expect(parsed.success).toBe(false);
  });

  it("rejects non-ok sceneStatus without a non-empty framingHint", () => {
    const parsedEmpty = ScanResultSchema.safeParse({
      mode: "inside_case",
      sceneStatus: "unusable_blur_or_dark",
      framingHint: "   ",
      pins: [],
      hasDiscreteGpu: null,
      displayCableLocation: null,
      ledStatus: null,
      ledLabel: null,
      postCode: null,
    });

    const parsedNull = ScanResultSchema.safeParse({
      mode: "inside_case",
      sceneStatus: "not_pc",
      framingHint: null,
      pins: [],
      hasDiscreteGpu: null,
      displayCableLocation: null,
      ledStatus: null,
      ledLabel: null,
      postCode: null,
    });

    expect(parsedEmpty.success).toBe(false);
    expect(parsedNull.success).toBe(false);
  });
});

describe("ScanRequestSchema", () => {
  it("accepts valid jpeg/png/webp requests and rejects other MIME types", () => {
    for (const mimeType of ["image/jpeg", "image/png", "image/webp"] as const) {
      expect(
        ScanRequestSchema.safeParse({
          mode: "back_panel",
          imageBase64: "abc123",
          mimeType,
        }).success,
      ).toBe(true);
    }

    expect(
      ScanRequestSchema.safeParse({
        mode: "back_panel",
        imageBase64: "abc123",
        mimeType: "image/heic",
      }).success,
    ).toBe(false);
  });
});

describe("projectBoxToPin", () => {
  it("maps normalized [ymin, xmin, ymax, xmax] to exact percentages when image matches container", () => {
    const projected = projectBoxToPin([200, 300, 400, 700]);
    expect(projected.centerX).toBeCloseTo(0.5, 5);
    expect(projected.centerY).toBeCloseTo(0.3, 5);
    expect(projected.leftPct).toBeCloseTo(50, 5);
    expect(projected.topPct).toBeCloseTo(30, 5);
  });

  it("accounts for object-contain letterboxing inside a taller mobile viewport", () => {
    // Container: 400x800 (ratio 0.5). Natural image: 1000x1000 (ratio 1.0).
    // Rendered image is 400x400 centered vertically (offsetY = 200).
    const projected = projectBoxToPin(
      [0, 0, 500, 1000],
      { width: 400, height: 800 },
      { width: 1000, height: 1000 },
    );

    // Center of box in image: x = 0.5, y = 0.25
    // Rendered X: 0.5 * 400 = 200 -> 50%
    // Rendered Y: 200 + 0.25 * 400 = 300 -> 37.5%
    expect(projected.leftPct).toBeCloseTo(50, 5);
    expect(projected.topPct).toBeCloseTo(37.5, 5);
  });

  it("accounts for object-contain pillarboxing inside a wider desktop viewport", () => {
    // Container: 800x400 (ratio 2.0). Natural image: 1000x1000 (ratio 1.0).
    // Rendered image is 400x400 centered horizontally (offsetX = 200).
    const projected = projectBoxToPin(
      [0, 0, 1000, 500],
      { width: 800, height: 400 },
      { width: 1000, height: 1000 },
    );

    // Center of box in image: x = 0.25, y = 0.5
    // Rendered X: 200 + 0.25 * 400 = 300 -> 37.5%
    // Rendered Y: 0.5 * 400 = 200 -> 50%
    expect(projected.leftPct).toBeCloseTo(37.5, 5);
    expect(projected.topPct).toBeCloseTo(50, 5);
  });
});

describe("TriageStore scan transitions", () => {
  it("auto-selects lowest priority pin and preserves backPanelSummary across inside_case scans", () => {
    const store = createTriageStore();

    store.getState().setActivePhoto("data:image/jpeg;base64,back");
    store.getState().applyScanResult({
      mode: "back_panel",
      sceneStatus: "ok",
      framingHint: null,
      pins: [
        {
          id: "pin-gpu",
          kind: "gpu_ports",
          label: "GPU ports",
          box_2d: [500, 200, 650, 800],
          priority: 2,
          summary: "Graphics card ports.",
        },
        {
          id: "pin-cable",
          kind: "display_cable",
          label: "Display cable",
          box_2d: [150, 300, 300, 500],
          priority: 1,
          summary: "Cable is plugged into the motherboard.",
        },
      ],
      hasDiscreteGpu: true,
      displayCableLocation: "motherboard",
      ledStatus: null,
      ledLabel: null,
      postCode: null,
    });

    expect(store.getState().phase).toBe("scan_stage");
    expect(store.getState().selectedPinId).toBe("pin-cable");
    expect(store.getState().backPanelSummary).toEqual({
      hasDiscreteGpu: true,
      displayCableLocation: "motherboard",
    });

    store.getState().confirmMonitorCable(true);
    expect(store.getState().monitorCableConfirmed).toBe(true);
    expect(store.getState().activeBranch).toBe("back_panel_cable");

    // Advance to inside-case scan; backPanelSummary must remain preserved.
    store.getState().openCamera("inside_case");
    store.getState().setActivePhoto("data:image/jpeg;base64,inside");
    store.getState().applyScanResult({
      mode: "inside_case",
      sceneStatus: "ok",
      framingHint: null,
      pins: [
        {
          id: "pin-led",
          kind: "debug_led",
          label: "DRAM LED",
          box_2d: [400, 600, 480, 680],
          priority: 1,
          summary: "Amber DRAM light glowing.",
        },
      ],
      hasDiscreteGpu: null,
      displayCableLocation: null,
      ledStatus: "legible",
      ledLabel: "DRAM",
      postCode: "55",
    });

    expect(store.getState().backPanelSummary).toEqual({
      hasDiscreteGpu: true,
      displayCableLocation: "motherboard",
    });
    expect(store.getState().activeBranch).toBe("DRAM");
    expect(store.getState().detectedPostCode).toBe("55");
    expect(store.getState().selectedPinId).toBe("pin-led");

    // Reset clears everything.
    store.getState().resetSession();
    expect(store.getState().backPanelSummary).toBeNull();
    expect(store.getState().activePhotoDataUrl).toBeNull();
    expect(store.getState().lastScan).toBeNull();
    expect(store.getState().detectedPostCode).toBeNull();
    expect(store.getState().selectedPinId).toBeNull();
  });

  it("handles manual label fallback and safe checks branch", () => {
    const store = createTriageStore();

    store.getState().selectManualLedLabel("VGA");
    expect(store.getState().activeBranch).toBe("VGA");

    store.getState().selectManualLedLabel("general_no_led");
    expect(store.getState().activeBranch).toBe("general_no_led");
  });
});
