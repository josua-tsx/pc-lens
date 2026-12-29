import { describe, expect, it } from "vitest";
import {
  AskRequestSchema,
  AskResponseSchema,
  AskTurnSchema,
  MAX_ASK_HISTORY_TURNS,
  MAX_ASK_TURNS,
} from "@/lib/contracts/ask";
import {
  ASK_MODEL,
  ASK_RESPONSE_SCHEMA,
  ASK_SYSTEM_INSTRUCTION,
  ASK_THINKING_BUDGET,
  buildAskPrompt,
} from "@/lib/prompts/ask";
import { createTriageStore } from "@/store/triage-store";

const VALID_PIN = {
  id: "pin-dram-1",
  kind: "debug_led" as const,
  label: "DRAM LED",
  box_2d: [380, 620, 460, 700] as [number, number, number, number],
  priority: 1,
  summary: "Amber DRAM debug light is lit.",
};

describe("Ask Zod contracts", () => {
  it("validates AskTurnSchema and trims question", () => {
    const parsed = AskTurnSchema.safeParse({
      question: "  What is this light?  ",
      answer: "That is the DRAM debug light.",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.question).toBe("What is this light?");
    }
  });

  it("rejects empty/whitespace question or empty answer in AskTurnSchema", () => {
    expect(AskTurnSchema.safeParse({ question: "   ", answer: "Hello." }).success).toBe(false);
    expect(AskTurnSchema.safeParse({ question: "Valid?", answer: "" }).success).toBe(false);
  });

  it("rejects question longer than 280 chars", () => {
    const tooLong = "a".repeat(281);
    expect(
      AskRequestSchema.safeParse({
        question: tooLong,
        imageBase64: "dGVzdA==",
        mimeType: "image/jpeg",
        pinContext: VALID_PIN,
        activeStepTitle: "Reseat RAM sticks",
        safetyConfirmed: true,
        history: [],
      }).success,
    ).toBe(false);
  });

  it("accepts nullable pinContext and nullable activeStepTitle", () => {
    const parsed = AskRequestSchema.safeParse({
      question: "What am I looking at?",
      imageBase64: "dGVzdA==",
      mimeType: "image/webp",
      pinContext: null,
      activeStepTitle: null,
      safetyConfirmed: false,
      history: [],
    });
    expect(parsed.success).toBe(true);
  });

  it("enforces MIME allowlist on AskRequestSchema", () => {
    const parsed = AskRequestSchema.safeParse({
      question: "Is this cable right?",
      imageBase64: "dGVzdA==",
      mimeType: "image/heic",
      pinContext: null,
      activeStepTitle: null,
      safetyConfirmed: true,
      history: [],
    });
    expect(parsed.success).toBe(false);
  });

  it("allows up to 4 prior turns in history and rejects 5", () => {
    const fourTurns = Array.from({ length: MAX_ASK_HISTORY_TURNS }, (_, i) => ({
      question: `Q${i + 1}`,
      answer: `A${i + 1}`,
    }));
    const fiveTurns = [...fourTurns, { question: "Q5", answer: "A5" }];

    expect(
      AskRequestSchema.safeParse({
        question: "Follow up?",
        imageBase64: "dGVzdA==",
        mimeType: "image/png",
        pinContext: VALID_PIN,
        activeStepTitle: "Reseat RAM sticks",
        safetyConfirmed: true,
        history: fourTurns,
      }).success,
    ).toBe(true);

    expect(
      AskRequestSchema.safeParse({
        question: "Too many?",
        imageBase64: "dGVzdA==",
        mimeType: "image/png",
        pinContext: VALID_PIN,
        activeStepTitle: "Reseat RAM sticks",
        safetyConfirmed: true,
        history: fiveTurns,
      }).success,
    ).toBe(false);
  });

  it("validates AskResponseSchema", () => {
    expect(AskResponseSchema.safeParse({ answer: "Check the latch." }).success).toBe(true);
    expect(AskResponseSchema.safeParse({ answer: "   " }).success).toBe(false);
  });
});

describe("Ask prompt builder", () => {
  it("configures gemini-2.5-flash with thinkingBudget 0 and JSON schema", () => {
    expect(ASK_MODEL).toBe("gemini-2.5-flash");
    expect(ASK_THINKING_BUDGET).toBe(0);
    expect(ASK_RESPONSE_SCHEMA.required).toContain("answer");
  });

  it("includes safety guardrails and 2-3 sentence cap in system instruction", () => {
    expect(ASK_SYSTEM_INSTRUCTION).toMatch(/2.?3 sentences/i);
    expect(ASK_SYSTEM_INSTRUCTION).toMatch(/BIOS/i);
    expect(ASK_SYSTEM_INSTRUCTION).toMatch(/CPU/i);
    expect(ASK_SYSTEM_INSTRUCTION).toMatch(/PSU/i);
    expect(ASK_SYSTEM_INSTRUCTION).toMatch(/driver/i);
  });

  it("explicitly instructs refusal to touch internals when safetyConfirmed is false", () => {
    const prompt = buildAskPrompt({
      question: "Can I pull out the RAM right now?",
      pinContext: VALID_PIN,
      activeStepTitle: "Reseat RAM sticks",
      safetyConfirmed: false,
      history: [{ question: "What is lit?", answer: "The DRAM LED is lit." }],
    });

    expect(prompt).toMatch(/safetyConfirmed:\s*false/i);
    expect(prompt).toMatch(/O \(OFF\)/i);
    expect(prompt).toMatch(/front power button/i);
    expect(prompt).toContain("DRAM LED");
    expect(prompt).toContain("Reseat RAM sticks");
    expect(prompt).toContain("What is lit?");
  });
});

describe("Triage store askHistory invariants", () => {
  it("caps askHistory at 5 turns and resets on new photo or resetSession", () => {
    const store = createTriageStore();

    for (let i = 1; i <= 7; i += 1) {
      store.getState().addAskTurn({
        question: `Question ${i}`,
        answer: `Answer ${i}`,
      });
    }
    expect(store.getState().askHistory).toHaveLength(MAX_ASK_TURNS);
    expect(store.getState().askHistory[0]?.question).toBe("Question 1");
    expect(store.getState().askHistory[4]?.question).toBe("Question 5");

    // New photo resets askHistory
    store.getState().setActivePhoto("data:image/jpeg;base64,ZmFrZQ==");
    expect(store.getState().askHistory).toEqual([]);

    store.getState().addAskTurn({ question: "Q1", answer: "A1" });
    expect(store.getState().askHistory).toHaveLength(1);

    // resetSession clears askHistory and transient UI state
    store.getState().setAskOpen(true);
    store.getState().setAskError("Oops");
    store.getState().setAsking(true);
    store.getState().resetSession();

    expect(store.getState().askHistory).toEqual([]);
    expect(store.getState().isAskOpen).toBe(false);
    expect(store.getState().askError).toBeNull();
    expect(store.getState().isAsking).toBe(false);
  });

  it("resets askHistory when a new scan result is applied or camera opens", () => {
    const store = createTriageStore();
    store.getState().addAskTurn({ question: "Q1", answer: "A1" });
    expect(store.getState().askHistory).toHaveLength(1);

    store.getState().applyScanResult({
      mode: "inside_case",
      sceneStatus: "ok",
      framingHint: null,
      pins: [VALID_PIN],
      hasDiscreteGpu: null,
      displayCableLocation: null,
      ledStatus: "legible",
      ledLabel: "DRAM",
      postCode: null,
    });
    expect(store.getState().askHistory).toEqual([]);

    store.getState().addAskTurn({ question: "Q2", answer: "A2" });
    store.getState().openCamera("led_closeup");
    expect(store.getState().askHistory).toEqual([]);
  });
});
