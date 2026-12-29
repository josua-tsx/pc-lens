import { beforeEach, describe, expect, it } from "vitest";
import { formatHandoffSummary } from "@/lib/handoff";
import {
  getPlaybookSteps,
  isInternalBranch,
  PLAYBOOK_BRANCHES,
  type PlaybookStep,
} from "@/lib/playbook";
import { clearAllPhotos, deletePhoto, loadPhoto, savePhoto } from "@/lib/photo-storage";
import { createTriageStore, SESSION_STORAGE_KEY, type ActiveBranch } from "@/store/triage-store";

const ALL_BRANCHES: readonly ActiveBranch[] = [
  "no_power",
  "back_panel_cable",
  "CPU",
  "DRAM",
  "VGA",
  "BOOT",
  "general_no_led",
  "front_panel",
  "cooling_airflow",
  "storage_missing",
];

const INTERNAL_BRANCHES: readonly ActiveBranch[] = [
  "CPU",
  "DRAM",
  "VGA",
  "BOOT",
  "general_no_led",
  "front_panel",
  "cooling_airflow",
  "storage_missing",
];

const FORBIDDEN_PATTERNS: readonly RegExp[] = [
  /\bflash(?:ing)?\s+(?:the\s+)?bios\b/i,
  /\bbios\s+flash\b/i,
  /\bbios\s+update\b/i,
  /\bupdate\s+(?:the\s+)?bios\b/i,
  /\bremove\s+(?:the\s+)?cpu\b/i,
  /\bpull\s+(?:the\s+)?cpu\b/i,
  /\bcpu\s+socket\s+removal\b/i,
  /\bopen\s+(?:the\s+)?psu\b/i,
  /\bopen\s+(?:the\s+)?power\s+supply\b/i,
  /\bdisassemble\s+(?:the\s+)?psu\b/i,
  /\bdelete\s+(?:the\s+)?drivers?\b/i,
  /\buninstall\s+(?:the\s+)?drivers?\b/i,
  /\bddu\b/i,
];

function serializeStep(step: PlaybookStep): string {
  return [step.title, step.instruction, step.whyItHelps, step.visualCue].join(" ");
}

function createMemoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear() {
      data.clear();
    },
    getItem(key: string) {
      return data.has(key) ? (data.get(key) ?? null) : null;
    },
    key(index: number) {
      return Array.from(data.keys())[index] ?? null;
    },
    removeItem(key: string) {
      data.delete(key);
    },
    setItem(key: string, value: string) {
      data.set(key, value);
    },
  };
}

describe("Deterministic Playbook Engine", () => {
  it("defines ordered, non-empty reversible steps for all 7 branches", () => {
    for (const branch of ALL_BRANCHES) {
      const steps = getPlaybookSteps(branch);
      expect(steps.length, `branch ${branch} must have steps`).toBeGreaterThan(0);

      const ids = steps.map((s) => s.id);
      expect(new Set(ids).size, `branch ${branch} step ids must be unique`).toBe(ids.length);

      for (const step of steps) {
        expect(step.title.trim().length).toBeGreaterThan(0);
        expect(step.instruction.trim().length).toBeGreaterThan(0);
        expect(step.whyItHelps.trim().length).toBeGreaterThan(0);
        expect(step.visualCue.trim().length).toBeGreaterThan(0);
        expect(typeof step.requiresPowerOff).toBe("boolean");
      }
    }

    expect(Object.keys(PLAYBOOK_BRANCHES).sort()).toEqual([...ALL_BRANCHES].sort());
  });

  it("marks internal case branches correctly", () => {
    for (const branch of INTERNAL_BRANCHES) {
      expect(isInternalBranch(branch)).toBe(true);
      const steps = getPlaybookSteps(branch);
      expect(steps.every((s) => s.requiresPowerOff)).toBe(true);
    }

    expect(isInternalBranch("no_power")).toBe(false);
    expect(isInternalBranch("back_panel_cable")).toBe(false);
    expect(isInternalBranch(null)).toBe(false);
  });

  it("orders DRAM and general_no_led with safe reversible checks", () => {
    const dramTitles = getPlaybookSteps("DRAM").map((s) => s.title.toLowerCase());
    expect(dramTitles.some((t) => t.includes("reseat") && t.includes("ram"))).toBe(true);
    expect(dramTitles.some((t) => t.includes("1 stick") || t.includes("one stick"))).toBe(true);
    expect(dramTitles.some((t) => t.includes("cmos"))).toBe(true);

    const generalTitles = getPlaybookSteps("general_no_led").map((s) => s.title.toLowerCase());
    expect(generalTitles.some((t) => t.includes("ram"))).toBe(true);
    expect(generalTitles.some((t) => t.includes("power") || t.includes("cable"))).toBe(true);
    expect(generalTitles.some((t) => t.includes("cmos"))).toBe(true);
  });

  it("never recommends BIOS flashing, CPU removal, PSU opening, or driver deletion", () => {
    for (const branch of ALL_BRANCHES) {
      for (const step of getPlaybookSteps(branch)) {
        const text = serializeStep(step);
        for (const pattern of FORBIDDEN_PATTERNS) {
          expect(text, `Forbidden advice matched ${pattern} in ${branch}/${step.id}`).not.toMatch(
            pattern,
          );
        }
      }
    }
  });
});

describe("Hand-Off Card Formatter", () => {
  it("formats symptom, preserved back-panel result, LED/POST code, and completed checks", () => {
    const dramSteps = getPlaybookSteps("DRAM");
    const summary = formatHandoffSummary({
      symptomBucket: "no_display",
      symptomText: "Fans spin but my monitor says no signal",
      backPanelSummary: {
        hasDiscreteGpu: true,
        displayCableLocation: "motherboard",
      },
      monitorCableConfirmed: true,
      lastScan: {
        mode: "inside_case",
        sceneStatus: "ok",
        framingHint: null,
        pins: [],
        hasDiscreteGpu: null,
        displayCableLocation: null,
        ledStatus: "legible",
        ledLabel: "DRAM",
        postCode: "55",
      },
      detectedPostCode: "55",
      activeBranch: "DRAM",
      completedCheckIds: [dramSteps[0]!.id, dramSteps[1]!.id],
    });

    expect(summary).toContain("Fans spin but my monitor says no signal");
    expect(summary).toMatch(/discrete gpu/i);
    expect(summary).toMatch(/motherboard/i);
    expect(summary).toMatch(/confirmed/i);
    expect(summary).toContain("DRAM");
    expect(summary).toContain("55");
    expect(summary).toContain(dramSteps[0]!.title);
    expect(summary).toContain(dramSteps[1]!.title);
  });

  it("handles minimal no_power state cleanly without null/undefined leakage", () => {
    const summary = formatHandoffSummary({
      symptomBucket: "no_power",
      symptomText: null,
      backPanelSummary: null,
      monitorCableConfirmed: null,
      lastScan: null,
      detectedPostCode: null,
      activeBranch: "no_power",
      completedCheckIds: [],
    });

    expect(summary).not.toMatch(/\bnull\b|\bundefined\b/i);
    expect(summary).toMatch(/no power/i);
    expect(summary).toMatch(/none completed yet/i);
  });
});

describe("photo-storage graceful fallback", () => {
  it("supports save, load, delete, and clearAll when IndexedDB is unavailable", async () => {
    const id = "photo-test-1";
    const dataUrl = "data:image/jpeg;base64,/9j/4AAQSkZJRg==";

    const saved = await savePhoto(id, dataUrl);
    expect(saved.ok).toBe(true);
    expect(saved.degraded).toBe(true);

    expect(await loadPhoto(id)).toBe(dataUrl);

    await deletePhoto(id);
    expect(await loadPhoto(id)).toBeNull();

    await savePhoto("p1", dataUrl);
    await savePhoto("p2", dataUrl);
    await clearAllPhotos();
    expect(await loadPhoto("p1")).toBeNull();
    expect(await loadPhoto("p2")).toBeNull();
  });
});

describe("TriageStore safetyConfirmed auto-relock & recovery invariants", () => {
  beforeEach(() => {
    const storage = createMemoryStorage();
    Object.defineProperty(globalThis, "sessionStorage", {
      value: storage,
      configurable: true,
      writable: true,
    });
  });

  it("auto-relocks safetyConfirmed on all 3 mandatory triggers", () => {
    const store = createTriageStore();

    // Set up DRAM branch and unlock safety gate
    store.getState().selectManualLedLabel("DRAM");
    store.getState().setSafetyConfirmed(true);
    expect(store.getState().safetyConfirmed).toBe(true);

    // Trigger 1: phase transitions to camera with inside_case or led_closeup
    store.getState().openCamera("inside_case");
    expect(store.getState().safetyConfirmed).toBe(false);

    store.getState().setSafetyConfirmed(true);
    store.getState().openCamera("led_closeup");
    expect(store.getState().safetyConfirmed).toBe(false);

    store.getState().setSafetyConfirmed(true);
    store.getState().selectQuickPick("debug_light");
    expect(store.getState().safetyConfirmed).toBe(false);

    // Trigger 2: advancing currentStepIndex to another requiresPowerOff: true step
    store.getState().selectManualLedLabel("DRAM");
    store.getState().setSafetyConfirmed(true);
    expect(store.getState().currentStepIndex).toBe(0);
    store.getState().advancePlaybookStep();
    expect(store.getState().currentStepIndex).toBe(1);
    expect(store.getState().completedCheckIds).toHaveLength(1);
    expect(store.getState().safetyConfirmed).toBe(false);

    // Trigger 3: activeBranch changes
    store.getState().setSafetyConfirmed(true);
    store.getState().selectManualLedLabel("VGA");
    expect(store.getState().safetyConfirmed).toBe(false);
    expect(store.getState().currentStepIndex).toBe(0);
  });

  it("escalates to handoff after completing the final playbook step", () => {
    const store = createTriageStore();
    const steps = getPlaybookSteps("BOOT");

    store.getState().selectManualLedLabel("BOOT");
    for (let i = 0; i < steps.length; i += 1) {
      store.getState().setSafetyConfirmed(true);
      store.getState().advancePlaybookStep();
    }

    expect(store.getState().phase).toBe("handoff");
    expect(store.getState().completedCheckIds).toEqual(steps.map((s) => s.id));
  });

  it("persists session without large photo data URL and recovers when photo blob is missing", async () => {
    const store = createTriageStore();
    store.getState().setActivePhoto("data:image/jpeg;base64,VERY_LARGE_PAYLOAD");
    store.getState().applyScanResult({
      mode: "back_panel",
      sceneStatus: "ok",
      framingHint: null,
      pins: [],
      hasDiscreteGpu: true,
      displayCableLocation: "motherboard",
      ledStatus: null,
      ledLabel: null,
      postCode: null,
    });
    store.getState().confirmMonitorCable(true);
    store.getState().applyScanResult({
      mode: "inside_case",
      sceneStatus: "ok",
      framingHint: null,
      pins: [
        {
          id: "pin-dram",
          kind: "debug_led",
          label: "DRAM LED",
          box_2d: [400, 600, 480, 680],
          priority: 1,
          summary: "DRAM LED glowing.",
        },
      ],
      hasDiscreteGpu: null,
      displayCableLocation: null,
      ledStatus: "legible",
      ledLabel: "DRAM",
      postCode: "55",
    });
    store.getState().setSafetyConfirmed(true);
    store.getState().advancePlaybookStep();

    const raw = globalThis.sessionStorage.getItem(SESSION_STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(raw).not.toContain("VERY_LARGE_PAYLOAD");

    // Simulate missing/evicted IndexedDB blob
    await clearAllPhotos();

    const freshStore = createTriageStore();
    await freshStore.getState().hydrateFromStorage();

    expect(freshStore.getState().hydrated).toBe(true);
    expect(freshStore.getState().activePhotoId).toBeNull();
    expect(freshStore.getState().activePhotoDataUrl).toBeNull();
    expect(freshStore.getState().photoMissingOnReload).toBe(true);
    expect(freshStore.getState().activeBranch).toBe("DRAM");
    expect(freshStore.getState().currentStepIndex).toBe(1);
    expect(freshStore.getState().completedCheckIds).toHaveLength(1);
    expect(freshStore.getState().backPanelSummary).toEqual({
      hasDiscreteGpu: true,
      displayCableLocation: "motherboard",
    });
    expect(freshStore.getState().detectedPostCode).toBe("55");
  });

  it("clears sessionStorage and resets store state on resetSession()", async () => {
    const store = createTriageStore();
    store.getState().setActivePhoto("data:image/jpeg;base64,ABC");
    store.getState().selectManualLedLabel("CPU");
    store.getState().setSafetyConfirmed(true);

    expect(globalThis.sessionStorage.getItem(SESSION_STORAGE_KEY)).not.toBeNull();

    store.getState().resetSession();
    expect(globalThis.sessionStorage.getItem(SESSION_STORAGE_KEY)).toBeNull();
    expect(store.getState().activeBranch).toBeNull();
    expect(store.getState().activePhotoId).toBeNull();
    expect(store.getState().activePhotoDataUrl).toBeNull();
    expect(store.getState().safetyConfirmed).toBe(false);
    expect(store.getState().currentStepIndex).toBe(0);
    expect(store.getState().completedCheckIds).toEqual([]);
    expect(store.getState().photoMissingOnReload).toBe(false);
  });

  it("preserves monitorCableConfirmed and move-cable-to-gpu across back_panel -> inside_case -> handoff", () => {
    const store = createTriageStore();
    store.getState().applyScanResult({
      mode: "back_panel",
      sceneStatus: "ok",
      framingHint: null,
      pins: [],
      hasDiscreteGpu: true,
      displayCableLocation: "motherboard",
      ledStatus: null,
      ledLabel: null,
      postCode: null,
    });
    store.getState().confirmMonitorCable(true);
    store.getState().setSafetyConfirmed(true);

    store.getState().advanceBackPanelCableToInsideCase();
    expect(store.getState().phase).toBe("camera");
    expect(store.getState().scanMode).toBe("inside_case");
    expect(store.getState().safetyConfirmed).toBe(false);
    expect(store.getState().monitorCableConfirmed).toBe(true);
    expect(store.getState().completedCheckIds).toContain("move-cable-to-gpu");

    store.getState().applyScanResult({
      mode: "inside_case",
      sceneStatus: "ok",
      framingHint: null,
      pins: [],
      hasDiscreteGpu: null,
      displayCableLocation: null,
      ledStatus: "legible",
      ledLabel: "DRAM",
      postCode: null,
    });
    expect(store.getState().monitorCableConfirmed).toBe(true);

    const summary = formatHandoffSummary({
      symptomBucket: store.getState().symptomBucket,
      symptomText: store.getState().symptomText,
      backPanelSummary: store.getState().backPanelSummary,
      monitorCableConfirmed: store.getState().monitorCableConfirmed,
      lastScan: store.getState().lastScan,
      detectedPostCode: store.getState().detectedPostCode,
      activeBranch: store.getState().activeBranch,
      completedCheckIds: store.getState().completedCheckIds,
    });

    expect(summary).toContain("(confirmed going to monitor)");
    expect(summary).toContain("- Move display cable to the graphics card");
  });
});
