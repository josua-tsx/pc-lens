import { describe, expect, it } from "vitest";
import { API_ERROR_STATUSES, createApiErrorEnvelope } from "@/lib/api-errors";
import {
  MAX_SYMPTOM_LENGTH,
  MIN_SYMPTOM_LENGTH,
  TriageRequestSchema,
  TriageResponseSchema,
} from "@/lib/contracts/triage";
import { createTriageStore } from "@/store/triage-store";

describe("createApiErrorEnvelope", () => {
  it("wraps code and message in the shared error envelope", () => {
    expect(createApiErrorEnvelope("VALIDATION_ERROR", "Symptom is too short.")).toEqual({
      error: {
        code: "VALIDATION_ERROR",
        message: "Symptom is too short.",
      },
    });
  });

  it("exposes standard HTTP error status codes", () => {
    expect(API_ERROR_STATUSES).toEqual({
      badRequest: 400,
      payloadTooLarge: 413,
      unsupportedMediaType: 415,
      rateLimited: 429,
      badGateway: 502,
      gatewayTimeout: 504,
    });
  });
});

describe("TriageRequestSchema", () => {
  it("trims valid input and accepts boundary lengths", () => {
    expect(TriageRequestSchema.parse({ text: "  abc  " })).toEqual({ text: "abc" });
    expect(TriageRequestSchema.parse({ text: "a".repeat(MIN_SYMPTOM_LENGTH) })).toEqual({
      text: "aaa",
    });
    expect(TriageRequestSchema.parse({ text: "a".repeat(MAX_SYMPTOM_LENGTH) })).toEqual({
      text: "a".repeat(MAX_SYMPTOM_LENGTH),
    });
  });

  it("rejects empty, whitespace-only, too-short, and too-long input", () => {
    expect(TriageRequestSchema.safeParse({ text: "" }).success).toBe(false);
    expect(TriageRequestSchema.safeParse({ text: "   " }).success).toBe(false);
    expect(TriageRequestSchema.safeParse({ text: "hi" }).success).toBe(false);
    expect(TriageRequestSchema.safeParse({ text: "a".repeat(281) }).success).toBe(false);
    expect(TriageRequestSchema.safeParse({}).success).toBe(false);
  });
});

describe("TriageResponseSchema", () => {
  it("accepts all four valid buckets with a non-empty reason", () => {
    for (const bucket of ["no_display", "debug_light", "no_power", "unsupported"] as const) {
      const parsed = TriageResponseSchema.safeParse({
        bucket,
        reason: "Classified from symptom description.",
      });
      expect(parsed.success).toBe(true);
    }
  });

  it("rejects unknown buckets or empty reasons", () => {
    expect(TriageResponseSchema.safeParse({ bucket: "bsod", reason: "Bad bucket" }).success).toBe(
      false,
    );
    expect(TriageResponseSchema.safeParse({ bucket: "no_display", reason: "   " }).success).toBe(
      false,
    );
  });
});

describe("triage store routing", () => {
  it("routes quick-pick cards directly without needing an API result", () => {
    const store = createTriageStore();

    store.getState().selectQuickPick("no_display");
    expect(store.getState().phase).toBe("camera");
    expect(store.getState().scanMode).toBe("back_panel");
    expect(store.getState().symptomBucket).toBe("no_display");

    store.getState().selectQuickPick("debug_light");
    expect(store.getState().phase).toBe("camera");
    expect(store.getState().scanMode).toBe("inside_case");
    expect(store.getState().symptomBucket).toBe("debug_light");

    store.getState().selectQuickPick("no_power");
    expect(store.getState().phase).toBe("no_power_inline");
    expect(store.getState().scanMode).toBeNull();
    expect(store.getState().symptomBucket).toBe("no_power");
    expect(store.getState().activeBranch).toBe("no_power");
  });

  it("handles all three no_power inline exits", () => {
    const store = createTriageStore();

    store.getState().selectQuickPick("no_power");
    store.getState().resolveNoPowerFixed();
    expect(store.getState().phase).toBe("resolved");

    store.getState().selectQuickPick("no_power");
    store.getState().advanceNoPowerToBackPanel();
    expect(store.getState().phase).toBe("camera");
    expect(store.getState().scanMode).toBe("back_panel");
    expect(store.getState().symptomBucket).toBe("no_display");

    store.getState().selectQuickPick("no_power");
    store.getState().escalateNoPowerToHandoff();
    expect(store.getState().phase).toBe("handoff");
    expect(store.getState().activeBranch).toBe("no_power");
  });

  it("routes free-text triage results including unsupported", () => {
    const store = createTriageStore();

    store
      .getState()
      .applyTriageResult(
        { bucket: "unsupported", reason: "Windows blue screen issues are outside v1 scope." },
        "Windows gives me a blue screen",
      );
    expect(store.getState().phase).toBe("unsupported");
    expect(store.getState().symptomBucket).toBe("unsupported");
    expect(store.getState().symptomText).toBe("Windows gives me a blue screen");
    expect(store.getState().unsupportedReason).toBe(
      "Windows blue screen issues are outside v1 scope.",
    );

    store.getState().returnToSymptomPicker();
    expect(store.getState().phase).toBe("symptom_picker");
    expect(store.getState().unsupportedReason).toBeNull();

    store
      .getState()
      .applyTriageResult(
        { bucket: "debug_light", reason: "User sees a glowing orange light inside the PC." },
        "Orange LED glowing on board",
      );
    expect(store.getState().phase).toBe("camera");
    expect(store.getState().scanMode).toBe("inside_case");
    expect(store.getState().symptomBucket).toBe("debug_light");
    expect(store.getState().symptomText).toBe("Orange LED glowing on board");
  });

  it("resets session state cleanly on resetSession", () => {
    const store = createTriageStore();
    const initialId = store.getState().id;

    store.getState().selectQuickPick("no_power");
    store.getState().resetSession();

    const state = store.getState();
    expect(state.id).not.toBe(initialId);
    expect(state.phase).toBe("symptom_picker");
    expect(state.symptomBucket).toBeNull();
    expect(state.symptomText).toBeNull();
    expect(state.unsupportedReason).toBeNull();
    expect(state.scanMode).toBeNull();
    expect(state.activeBranch).toBeNull();
  });
});
