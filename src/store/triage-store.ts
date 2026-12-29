import { create, type StoreApi } from "zustand";
import { createStore } from "zustand/vanilla";
import type { TriageBucket, TriageResponse } from "@/lib/contracts/triage";

export type SessionPhase =
  | "symptom_picker"
  | "no_power_inline"
  | "unsupported"
  | "camera"
  | "scan_stage"
  | "resolved"
  | "handoff";

export type ScanMode = "back_panel" | "inside_case" | "led_closeup";

export type ActiveBranch =
  | "no_power"
  | "back_panel_cable"
  | "CPU"
  | "DRAM"
  | "VGA"
  | "BOOT"
  | "general_no_led";

export type QuickPickBucket = Exclude<TriageBucket, "unsupported">;

export interface TriageState {
  id: string;
  phase: SessionPhase;
  symptomBucket: TriageBucket | null;
  symptomText: string | null;
  unsupportedReason: string | null;
  scanMode: ScanMode | null;
  activeBranch: ActiveBranch | null;
}

export interface TriageActions {
  selectQuickPick: (bucket: QuickPickBucket) => void;
  applyTriageResult: (result: TriageResponse, text: string) => void;
  resolveNoPowerFixed: () => void;
  advanceNoPowerToBackPanel: () => void;
  escalateNoPowerToHandoff: () => void;
  returnToSymptomPicker: () => void;
  resetSession: () => void;
}

export type TriageStore = TriageState & TriageActions;

function generateSessionId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `session-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function createInitialState(): TriageState {
  return {
    id: generateSessionId(),
    phase: "symptom_picker",
    symptomBucket: null,
    symptomText: null,
    unsupportedReason: null,
    scanMode: null,
    activeBranch: null,
  };
}

function routeForBucket(bucket: TriageBucket): Pick<
  TriageState,
  "phase" | "symptomBucket" | "scanMode" | "activeBranch"
> {
  switch (bucket) {
    case "no_display":
      return {
        phase: "camera",
        symptomBucket: "no_display",
        scanMode: "back_panel",
        activeBranch: null,
      };
    case "debug_light":
      return {
        phase: "camera",
        symptomBucket: "debug_light",
        scanMode: "inside_case",
        activeBranch: null,
      };
    case "no_power":
      return {
        phase: "no_power_inline",
        symptomBucket: "no_power",
        scanMode: null,
        activeBranch: "no_power",
      };
    case "unsupported":
      return {
        phase: "unsupported",
        symptomBucket: "unsupported",
        scanMode: null,
        activeBranch: null,
      };
  }
}

export function createTriageStore(): StoreApi<TriageStore> {
  return createStore<TriageStore>((set) => ({
    ...createInitialState(),
    selectQuickPick: (bucket) => {
      set({
        ...routeForBucket(bucket),
        symptomText: null,
        unsupportedReason: null,
      });
    },
    applyTriageResult: (result, text) => {
      set({
        ...routeForBucket(result.bucket),
        symptomText: text.trim(),
        unsupportedReason: result.bucket === "unsupported" ? result.reason : null,
      });
    },
    resolveNoPowerFixed: () => {
      set({
        phase: "resolved",
        activeBranch: "no_power",
      });
    },
    advanceNoPowerToBackPanel: () => {
      set({
        phase: "camera",
        symptomBucket: "no_display",
        scanMode: "back_panel",
        activeBranch: null,
      });
    },
    escalateNoPowerToHandoff: () => {
      set({
        phase: "handoff",
        activeBranch: "no_power",
      });
    },
    returnToSymptomPicker: () => {
      set({
        phase: "symptom_picker",
        unsupportedReason: null,
      });
    },
    resetSession: () => {
      set(createInitialState());
    },
  }));
}

export const useTriageStore = create<TriageStore>((set) => ({
  ...createInitialState(),
  selectQuickPick: (bucket) => {
    set({
      ...routeForBucket(bucket),
      symptomText: null,
      unsupportedReason: null,
    });
  },
  applyTriageResult: (result, text) => {
    set({
      ...routeForBucket(result.bucket),
      symptomText: text.trim(),
      unsupportedReason: result.bucket === "unsupported" ? result.reason : null,
    });
  },
  resolveNoPowerFixed: () => {
    set({
      phase: "resolved",
      activeBranch: "no_power",
    });
  },
  advanceNoPowerToBackPanel: () => {
    set({
      phase: "camera",
      symptomBucket: "no_display",
      scanMode: "back_panel",
      activeBranch: null,
    });
  },
  escalateNoPowerToHandoff: () => {
    set({
      phase: "handoff",
      activeBranch: "no_power",
    });
  },
  returnToSymptomPicker: () => {
    set({
      phase: "symptom_picker",
      unsupportedReason: null,
    });
  },
  resetSession: () => {
    set(createInitialState());
  },
}));
