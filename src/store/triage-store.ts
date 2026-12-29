import { create, type StateCreator, type StoreApi } from "zustand";
import { createStore } from "zustand/vanilla";
import type {
  DisplayCableLocation,
  LedLabel,
  ScanMode,
  ScanResult,
} from "@/lib/contracts/scan";
import type { TriageBucket, TriageResponse } from "@/lib/contracts/triage";

export type SessionPhase =
  | "symptom_picker"
  | "no_power_inline"
  | "unsupported"
  | "camera"
  | "scan_stage"
  | "resolved"
  | "handoff";

export type { ScanMode };

export type ActiveBranch =
  | "no_power"
  | "back_panel_cable"
  | "CPU"
  | "DRAM"
  | "VGA"
  | "BOOT"
  | "general_no_led";

export type QuickPickBucket = Exclude<TriageBucket, "unsupported">;

export interface BackPanelSummary {
  hasDiscreteGpu: boolean | null;
  displayCableLocation: DisplayCableLocation | null;
}

export interface TriageState {
  id: string;
  phase: SessionPhase;
  symptomBucket: TriageBucket | null;
  symptomText: string | null;
  unsupportedReason: string | null;
  scanMode: ScanMode | null;
  activeBranch: ActiveBranch | null;
  activePhotoDataUrl: string | null;
  lastScan: ScanResult | null;
  backPanelSummary: BackPanelSummary | null;
  selectedPinId: string | null;
  monitorCableConfirmed: boolean | null;
  detectedPostCode: string | null;
  scanError: string | null;
  isScanning: boolean;
}

export interface TriageActions {
  selectQuickPick: (bucket: QuickPickBucket) => void;
  applyTriageResult: (result: TriageResponse, text: string) => void;
  resolveNoPowerFixed: () => void;
  advanceNoPowerToBackPanel: () => void;
  escalateNoPowerToHandoff: () => void;
  returnToSymptomPicker: () => void;
  openCamera: (mode: ScanMode) => void;
  setActivePhoto: (dataUrl: string) => void;
  setScanning: (isScanning: boolean) => void;
  setScanError: (message: string | null) => void;
  applyScanResult: (result: ScanResult) => void;
  selectPin: (pinId: string | null) => void;
  confirmMonitorCable: (confirmed: boolean) => void;
  selectManualLedLabel: (label: LedLabel | "general_no_led") => void;
  continueWithSafeChecks: () => void;
  markResolved: () => void;
  escalateToHandoff: () => void;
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
    activePhotoDataUrl: null,
    lastScan: null,
    backPanelSummary: null,
    selectedPinId: null,
    monitorCableConfirmed: null,
    detectedPostCode: null,
    scanError: null,
    isScanning: false,
  };
}

function routeForBucket(
  bucket: TriageBucket,
): Pick<TriageState, "phase" | "symptomBucket" | "scanMode" | "activeBranch"> {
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

function pickPrimaryPinId(result: ScanResult): string | null {
  if (result.sceneStatus !== "ok" || result.pins.length === 0) {
    return null;
  }
  const sorted = [...result.pins].sort((a, b) => a.priority - b.priority);
  return sorted[0]?.id ?? null;
}

const triageStateCreator: StateCreator<TriageStore> = (set) => ({
  ...createInitialState(),
  selectQuickPick: (bucket) => {
    set({
      ...routeForBucket(bucket),
      symptomText: null,
      unsupportedReason: null,
      scanError: null,
      isScanning: false,
    });
  },
  applyTriageResult: (result, text) => {
    set({
      ...routeForBucket(result.bucket),
      symptomText: text.trim(),
      unsupportedReason: result.bucket === "unsupported" ? result.reason : null,
      scanError: null,
      isScanning: false,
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
      scanError: null,
      isScanning: false,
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
      scanError: null,
      isScanning: false,
    });
  },
  openCamera: (mode) => {
    set({
      phase: "camera",
      scanMode: mode,
      scanError: null,
      isScanning: false,
      lastScan: null,
      selectedPinId: null,
      monitorCableConfirmed: null,
    });
  },
  setActivePhoto: (dataUrl) => {
    set({
      activePhotoDataUrl: dataUrl,
      scanError: null,
    });
  },
  setScanning: (isScanning) => {
    set({ isScanning });
  },
  setScanError: (message) => {
    set({ scanError: message, isScanning: false });
  },
  applyScanResult: (result) => {
    set((state) => {
      const nextBackPanelSummary =
        result.mode === "back_panel" && result.sceneStatus === "ok"
          ? {
              hasDiscreteGpu: result.hasDiscreteGpu,
              displayCableLocation: result.displayCableLocation,
            }
          : state.backPanelSummary;

      let nextActiveBranch = state.activeBranch;
      if (
        (result.mode === "inside_case" || result.mode === "led_closeup") &&
        result.sceneStatus === "ok" &&
        result.ledStatus === "legible" &&
        result.ledLabel
      ) {
        nextActiveBranch = result.ledLabel;
      }

      const nextPostCode =
        result.postCode && result.postCode.trim().length > 0
          ? result.postCode.trim()
          : state.detectedPostCode;

      return {
        phase: "scan_stage",
        scanMode: result.mode,
        lastScan: result,
        backPanelSummary: nextBackPanelSummary,
        selectedPinId: pickPrimaryPinId(result),
        monitorCableConfirmed: null,
        activeBranch: nextActiveBranch,
        detectedPostCode: nextPostCode,
        scanError: null,
        isScanning: false,
      };
    });
  },
  selectPin: (pinId) => {
    set({ selectedPinId: pinId });
  },
  confirmMonitorCable: (confirmed) => {
    set((state) => ({
      monitorCableConfirmed: confirmed,
      activeBranch: confirmed ? "back_panel_cable" : state.activeBranch,
    }));
  },
  selectManualLedLabel: (label) => {
    set({ activeBranch: label });
  },
  continueWithSafeChecks: () => {
    set({ activeBranch: "general_no_led" });
  },
  markResolved: () => {
    set({ phase: "resolved" });
  },
  escalateToHandoff: () => {
    set({ phase: "handoff" });
  },
  resetSession: () => {
    set(createInitialState());
  },
});

export function createTriageStore(): StoreApi<TriageStore> {
  return createStore<TriageStore>(triageStateCreator);
}

export const useTriageStore = create<TriageStore>(triageStateCreator);
