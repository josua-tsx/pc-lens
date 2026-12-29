import { describe, expect, it } from "vitest";
import { getAskSuggestions } from "@/lib/ask-suggestions";
import { formatHandoffSummary } from "@/lib/handoff";
import { lookupPostCode, normalizePostCode } from "@/lib/post-codes";

describe("post-codes lookup", () => {
  it("normalizes valid 2-char hex codes and rejects invalid inputs", () => {
    expect(normalizePostCode("55")).toBe("55");
    expect(normalizePostCode(" d6 ")).toBe("D6");
    expect(normalizePostCode("a2")).toBe("A2");
    expect(normalizePostCode("")).toBeNull();
    expect(normalizePostCode("ZZ")).toBeNull();
    expect(normalizePostCode("123")).toBeNull();
    expect(normalizePostCode(null)).toBeNull();
    expect(normalizePostCode(undefined)).toBeNull();
  });

  it("maps common DRAM, CPU, VGA, BOOT, and INFO codes cleanly", () => {
    expect(lookupPostCode("55")?.recommendedBranch).toBe("DRAM");
    expect(lookupPostCode("c5")?.category).toBe("DRAM");
    expect(lookupPostCode("00")?.recommendedBranch).toBe("CPU");
    expect(lookupPostCode("d6")?.recommendedBranch).toBe("VGA");
    expect(lookupPostCode("A2")?.recommendedBranch).toBe("BOOT");
    expect(lookupPostCode("15")?.category).toBe("INFO");
    expect(lookupPostCode("15")?.recommendedBranch).toBeNull();
    expect(lookupPostCode("AA")?.category).toBe("INFO");
    expect(lookupPostCode("9F")).toBeNull();
  });
});

describe("getAskSuggestions", () => {
  it("returns step-specific RAM suggestions for single-stick and reseat steps", () => {
    const single = getAskSuggestions(null, "Boot with 1 stick of RAM");
    expect(single).toEqual(["Which RAM slot is A2?", "How long does memory training take?"]);

    const reseat = getAskSuggestions(
      {
        id: "p1",
        kind: "debug_led",
        label: "DRAM LED",
        box_2d: [400, 600, 480, 680],
        priority: 1,
        summary: "Amber DRAM light",
      },
      "Reseat RAM sticks",
    );
    expect(reseat[0]).toContain("RAM");
  });

  it("returns display cable suggestions for back-panel pins", () => {
    const cable = getAskSuggestions(
      {
        id: "p1",
        kind: "display_cable",
        label: "Display cable",
        box_2d: [100, 100, 200, 200],
        priority: 1,
        summary: "Cable in mobo",
      },
      null,
    );
    expect(cable[0]).toContain("GPU");
  });

  it("returns calm defaults when pin and step are absent", () => {
    expect(getAskSuggestions(null, null)).toEqual([
      "What am I looking at here?",
      "Is it safe to touch this right now?",
    ]);
  });
});

describe("handoff summary Q-Code enrichment", () => {
  it("includes decoded POST code title when recognized", () => {
    const text = formatHandoffSummary({
      symptomBucket: "debug_light",
      symptomText: null,
      backPanelSummary: null,
      monitorCableConfirmed: null,
      lastScan: null,
      detectedPostCode: "55",
      activeBranch: "DRAM",
      completedCheckIds: ["reseat-ram"],
    });
    expect(text).toContain("2-digit POST code: 55 (Memory not installed or not detected)");
  });
});
