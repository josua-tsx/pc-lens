import { describe, expect, it } from "vitest";
import { BEEP_CODES, getBeepCodeById } from "@/lib/beep-codes";
import { ScanRequestSchema } from "@/lib/contracts/scan";
import { TriageBucketSchema } from "@/lib/contracts/triage";
import { formatHandoffSummary } from "@/lib/handoff";
import { createTriageStore } from "@/store/triage-store";

describe("v1.2 beep codes & contracts", () => {
  it("exposes valid rhythm patterns and lookup for common beep codes", () => {
    expect(BEEP_CODES.length).toBeGreaterThanOrEqual(8);
    for (const entry of BEEP_CODES) {
      expect(entry.rhythm.length).toBeGreaterThan(0);
      expect(getBeepCodeById(entry.id)?.title).toBe(entry.title);
    }
    expect(getBeepCodeById("1-long-2-short")?.recommendedBranch).toBe("VGA");
    expect(getBeepCodeById("3-short")?.recommendedBranch).toBe("DRAM");
    expect(getBeepCodeById("5-short")?.recommendedBranch).toBe("CPU");
    expect(getBeepCodeById("1-short")?.suggestBackPanel).toBe(true);
    expect(getBeepCodeById("unknown")).toBeNull();
  });

  it("accepts all new physical triage buckets and optional scan focus", () => {
    for (const bucket of [
      "beep_codes",
      "cooling_airflow",
      "storage_missing",
      "front_panel",
    ] as const) {
      expect(TriageBucketSchema.safeParse(bucket).success).toBe(true);
    }
    expect(TriageBucketSchema.safeParse("bsod").success).toBe(false);

    expect(
      ScanRequestSchema.safeParse({
        mode: "inside_case",
        focus: "front_panel",
        imageBase64: "abc",
        mimeType: "image/jpeg",
      }).success,
    ).toBe(true);
  });
});

describe("v1.2 store routing & handoff", () => {
  it("routes beep_codes, cooling_airflow, storage_missing, and front_panel cleanly", () => {
    const store = createTriageStore();

    store.getState().selectQuickPick("beep_codes");
    expect(store.getState().phase).toBe("beep_decoder");

    store.getState().applyBeepCodeSelection("1-long-2-short", "VGA");
    expect(store.getState().phase).toBe("scan_stage");
    expect(store.getState().activeBranch).toBe("VGA");
    expect(store.getState().detectedBeepPattern).toBe("1-long-2-short");
    expect(store.getState().safetyConfirmed).toBe(false);

    store.getState().applyBeepCodeSelection("1-short", "back_panel");
    expect(store.getState().phase).toBe("camera");
    expect(store.getState().scanMode).toBe("back_panel");

    store.getState().selectQuickPick("no_power");
    store.getState().advanceNoPowerToFrontPanel();
    expect(store.getState().phase).toBe("camera");
    expect(store.getState().scanMode).toBe("inside_case");
    expect(store.getState().activeBranch).toBe("front_panel");

    store.getState().selectQuickPick("cooling_airflow");
    expect(store.getState().activeBranch).toBe("cooling_airflow");
    expect(store.getState().scanMode).toBe("inside_case");

    // Non-LED inside_case scan preserves specialized activeBranch
    store.getState().applyScanResult({
      mode: "inside_case",
      sceneStatus: "ok",
      framingHint: null,
      pins: [],
      hasDiscreteGpu: null,
      displayCableLocation: null,
      ledStatus: "none_detected",
      ledLabel: null,
      postCode: null,
    });
    expect(store.getState().activeBranch).toBe("cooling_airflow");
  });

  it("includes decoded beep code in handoff summary", () => {
    const summary = formatHandoffSummary({
      symptomBucket: "beep_codes",
      symptomText: null,
      backPanelSummary: null,
      monitorCableConfirmed: null,
      lastScan: null,
      detectedPostCode: null,
      detectedBeepPattern: "3-short",
      activeBranch: "DRAM",
      completedCheckIds: ["reseat-ram"],
    });
    expect(summary).toContain("Beep code: 3 short beeps (Memory (RAM) check failed)");
  });
});
