import { create, type StateCreator, type StoreApi } from "zustand";
import { createStore } from "zustand/vanilla";
import { MAX_ASK_TURNS, type AskTurn } from "@/lib/contracts/ask";
import type { DisplayCableLocation, LedLabel, ScanMode, ScanResult } from "@/lib/contracts/scan";
import type { TriageBucket, TriageResponse } from "@/lib/contracts/triage";
import { clearAllPhotos, loadPhoto, savePhoto } from "@/lib/photo-storage";
import { getPlaybookSteps } from "@/lib/playbook";
import { normalizePostCode } from "@/lib/post-codes";

export const SESSION_STORAGE_KEY = "pc-lens-session-v1";

export type SessionPhase =
  | "symptom_picker"
  | "no_power_inline"
  | "beep_decoder"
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
  | "general_no_led"
  | "front_panel"
  | "cooling_airflow"
  | "storage_missing";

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
  activePhotoId: string | null;
  activePhotoDataUrl: string | null;
  lastScan: ScanResult | null;
  backPanelSummary: BackPanelSummary | null;
  selectedPinId: string | null;
  monitorCableConfirmed: boolean | null;
  safetyConfirmed: boolean;
  currentStepIndex: number;
  completedCheckIds: string[];
  detectedPostCode: string | null;
  detectedBeepPattern: string | null;
  askHistory: AskTurn[];
  isAskOpen: boolean;
  isAsking: boolean;
  askError: string | null;
  photoMissingOnReload: boolean;
  storageDegraded: boolean;
  hydrated: boolean;
  scanError: string | null;
  isScanning: boolean;
}

interface PersistedTriageSession {
  id: string;
  phase: SessionPhase;
  symptomBucket: TriageBucket | null;
  symptomText: string | null;
  unsupportedReason: string | null;
  scanMode: ScanMode | null;
  activeBranch: ActiveBranch | null;
  activePhotoId: string | null;
  lastScan: ScanResult | null;
  backPanelSummary: BackPanelSummary | null;
  selectedPinId: string | null;
  monitorCableConfirmed: boolean | null;
  safetyConfirmed: boolean;
  currentStepIndex: number;
  completedCheckIds: string[];
  detectedPostCode: string | null;
  detectedBeepPattern: string | null;
  askHistory: AskTurn[];
}

export interface TriageActions {
  selectQuickPick: (bucket: QuickPickBucket) => void;
  applyTriageResult: (result: TriageResponse, text: string) => void;
  resolveNoPowerFixed: () => void;
  advanceNoPowerToBackPanel: () => void;
  advanceNoPowerToFrontPanel: () => void;
  escalateNoPowerToHandoff: () => void;
  applyBeepCodeSelection: (
    patternId: string,
    target: "DRAM" | "VGA" | "CPU" | "back_panel",
  ) => void;
  returnToSymptomPicker: () => void;
  openCamera: (mode: ScanMode) => void;
  advanceBackPanelCableToInsideCase: () => void;
  setActivePhoto: (dataUrl: string) => void;
  setScanning: (isScanning: boolean) => void;
  setScanError: (message: string | null) => void;
  applyScanResult: (result: ScanResult) => void;
  selectPin: (pinId: string | null) => void;
  confirmMonitorCable: (confirmed: boolean) => void;
  selectManualLedLabel: (label: LedLabel | "general_no_led") => void;
  setManualPostCode: (rawCode: string | null) => void;
  continueWithSafeChecks: () => void;
  setSafetyConfirmed: (confirmed: boolean) => void;
  advancePlaybookStep: () => void;
  addAskTurn: (turn: AskTurn) => void;
  setAskOpen: (isOpen: boolean) => void;
  setAsking: (isAsking: boolean) => void;
  setAskError: (message: string | null) => void;
  hydrateFromStorage: () => Promise<void>;
  markResolved: () => void;
  escalateToHandoff: () => void;
  resetSession: () => void;
}

export type TriageStore = TriageState & TriageActions;

function generateId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function createInitialState(hydrated = false): TriageState {
  return {
    id: generateId("session"),
    phase: "symptom_picker",
    symptomBucket: null,
    symptomText: null,
    unsupportedReason: null,
    scanMode: null,
    activeBranch: null,
    activePhotoId: null,
    activePhotoDataUrl: null,
    lastScan: null,
    backPanelSummary: null,
    selectedPinId: null,
    monitorCableConfirmed: null,
    safetyConfirmed: false,
    currentStepIndex: 0,
    completedCheckIds: [],
    detectedPostCode: null,
    detectedBeepPattern: null,
    askHistory: [],
    isAskOpen: false,
    isAsking: false,
    askError: null,
    photoMissingOnReload: false,
    storageDegraded: false,
    hydrated,
    scanError: null,
    isScanning: false,
  };
}

function getSessionStorage(): Storage | null {
  try {
    if (typeof globalThis !== "undefined" && "sessionStorage" in globalThis) {
      return globalThis.sessionStorage ?? null;
    }
  } catch {
    return null;
  }
  return null;
}

function persistSession(state: TriageState): void {
  const storage = getSessionStorage();
  if (!storage) {
    return;
  }

  const snapshot: PersistedTriageSession = {
    id: state.id,
    phase: state.phase,
    symptomBucket: state.symptomBucket,
    symptomText: state.symptomText,
    unsupportedReason: state.unsupportedReason,
    scanMode: state.scanMode,
    activeBranch: state.activeBranch,
    activePhotoId: state.activePhotoId,
    lastScan: state.lastScan,
    backPanelSummary: state.backPanelSummary,
    selectedPinId: state.selectedPinId,
    monitorCableConfirmed: state.monitorCableConfirmed,
    safetyConfirmed: state.safetyConfirmed,
    currentStepIndex: state.currentStepIndex,
    completedCheckIds: state.completedCheckIds,
    detectedPostCode: state.detectedPostCode,
    detectedBeepPattern: state.detectedBeepPattern,
    askHistory: state.askHistory,
  };

  try {
    storage.setItem(SESSION_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Graceful no-op when sessionStorage quota is exceeded or blocked.
  }
}

function clearPersistedSession(): void {
  const storage = getSessionStorage();
  if (!storage) {
    return;
  }
  try {
    storage.removeItem(SESSION_STORAGE_KEY);
  } catch {
    // Graceful no-op.
  }
}

function shouldRelockForCamera(phase: SessionPhase, scanMode: ScanMode | null): boolean {
  return phase === "camera" && (scanMode === "inside_case" || scanMode === "led_closeup");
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
    case "beep_codes":
      return {
        phase: "beep_decoder",
        symptomBucket: "beep_codes",
        scanMode: null,
        activeBranch: null,
      };
    case "cooling_airflow":
      return {
        phase: "camera",
        symptomBucket: "cooling_airflow",
        scanMode: "inside_case",
        activeBranch: "cooling_airflow",
      };
    case "storage_missing":
      return {
        phase: "camera",
        symptomBucket: "storage_missing",
        scanMode: "inside_case",
        activeBranch: "storage_missing",
      };
    case "front_panel":
      return {
        phase: "camera",
        symptomBucket: "front_panel",
        scanMode: "inside_case",
        activeBranch: "front_panel",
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

const triageStateCreator: StateCreator<TriageStore> = (set, get) => {
  const setAndPersist = (
    updater: Partial<TriageState> | ((state: TriageState) => Partial<TriageState>),
  ) => {
    set((state) => {
      const partial = typeof updater === "function" ? updater(state) : updater;
      const next = { ...state, ...partial };
      persistSession(next);
      return partial;
    });
  };

  return {
    ...createInitialState(false),

    selectQuickPick: (bucket) => {
      setAndPersist((state) => {
        const routed = routeForBucket(bucket);
        const branchChanged = routed.activeBranch !== state.activeBranch;
        return {
          ...routed,
          symptomText: null,
          unsupportedReason: null,
          scanError: null,
          isScanning: false,
          currentStepIndex: branchChanged ? 0 : state.currentStepIndex,
          safetyConfirmed:
            branchChanged || shouldRelockForCamera(routed.phase, routed.scanMode)
              ? false
              : state.safetyConfirmed,
        };
      });
    },

    applyTriageResult: (result, text) => {
      setAndPersist((state) => {
        const routed = routeForBucket(result.bucket);
        const branchChanged = routed.activeBranch !== state.activeBranch;
        return {
          ...routed,
          symptomText: text.trim(),
          unsupportedReason: result.bucket === "unsupported" ? result.reason : null,
          scanError: null,
          isScanning: false,
          currentStepIndex: branchChanged ? 0 : state.currentStepIndex,
          safetyConfirmed:
            branchChanged || shouldRelockForCamera(routed.phase, routed.scanMode)
              ? false
              : state.safetyConfirmed,
        };
      });
    },

    resolveNoPowerFixed: () => {
      setAndPersist((state) => ({
        phase: "resolved",
        activeBranch: "no_power",
        safetyConfirmed: state.activeBranch !== "no_power" ? false : state.safetyConfirmed,
        currentStepIndex: state.activeBranch !== "no_power" ? 0 : state.currentStepIndex,
      }));
    },

    advanceNoPowerToBackPanel: () => {
      setAndPersist((state) => ({
        phase: "camera",
        symptomBucket: "no_display",
        scanMode: "back_panel",
        activeBranch: null,
        safetyConfirmed: state.activeBranch !== null ? false : state.safetyConfirmed,
        currentStepIndex: 0,
        scanError: null,
        isScanning: false,
      }));
    },

    advanceNoPowerToFrontPanel: () => {
      setAndPersist({
        phase: "camera",
        symptomBucket: "front_panel",
        scanMode: "inside_case",
        activeBranch: "front_panel",
        safetyConfirmed: false,
        currentStepIndex: 0,
        scanError: null,
        isScanning: false,
      });
    },

    applyBeepCodeSelection: (patternId, target) => {
      if (target === "back_panel") {
        setAndPersist({
          phase: "camera",
          scanMode: "back_panel",
          detectedBeepPattern: patternId,
          activeBranch: null,
          safetyConfirmed: false,
          currentStepIndex: 0,
          scanError: null,
          isScanning: false,
        });
        return;
      }

      setAndPersist({
        phase: "scan_stage",
        scanMode: "inside_case",
        detectedBeepPattern: patternId,
        activeBranch: target,
        lastScan: null,
        selectedPinId: null,
        safetyConfirmed: false,
        currentStepIndex: 0,
        scanError: null,
        isScanning: false,
      });
    },

    escalateNoPowerToHandoff: () => {
      setAndPersist((state) => ({
        phase: "handoff",
        activeBranch: "no_power",
        safetyConfirmed: state.activeBranch !== "no_power" ? false : state.safetyConfirmed,
      }));
    },

    returnToSymptomPicker: () => {
      setAndPersist({
        phase: "symptom_picker",
        unsupportedReason: null,
        scanError: null,
        isScanning: false,
      });
    },

    openCamera: (mode) => {
      setAndPersist((state) => ({
        phase: "camera",
        scanMode: mode,
        scanError: null,
        isScanning: false,
        lastScan: null,
        selectedPinId: null,
        monitorCableConfirmed: mode === "back_panel" ? null : state.monitorCableConfirmed,
        askHistory: [],
        isAskOpen: false,
        isAsking: false,
        askError: null,
        photoMissingOnReload: false,
        // Mandatory auto-relock when opening inside_case or led_closeup camera
        safetyConfirmed: shouldRelockForCamera("camera", mode) ? false : state.safetyConfirmed,
      }));
    },

    advanceBackPanelCableToInsideCase: () => {
      setAndPersist((state) => {
        const nextCompleted = state.completedCheckIds.includes("move-cable-to-gpu")
          ? state.completedCheckIds
          : [...state.completedCheckIds, "move-cable-to-gpu"];
        return {
          phase: "camera",
          scanMode: "inside_case",
          completedCheckIds: nextCompleted,
          scanError: null,
          isScanning: false,
          lastScan: null,
          selectedPinId: null,
          askHistory: [],
          isAskOpen: false,
          isAsking: false,
          askError: null,
          photoMissingOnReload: false,
          // Mandatory auto-relock when opening powered-on inside_case camera
          safetyConfirmed: false,
        };
      });
    },

    setActivePhoto: (dataUrl) => {
      const photoId = generateId("photo");
      setAndPersist({
        activePhotoId: photoId,
        activePhotoDataUrl: dataUrl,
        askHistory: [],
        isAskOpen: false,
        isAsking: false,
        askError: null,
        photoMissingOnReload: false,
        scanError: null,
      });

      void savePhoto(photoId, dataUrl).then((result) => {
        if (get().activePhotoId === photoId && result.degraded) {
          set({ storageDegraded: true });
        }
      });
    },

    setScanning: (isScanning) => {
      set({ isScanning });
    },

    setScanError: (message) => {
      set({ scanError: message, isScanning: false });
    },

    applyScanResult: (result) => {
      setAndPersist((state) => {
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

        const branchChanged = nextActiveBranch !== state.activeBranch;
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
          monitorCableConfirmed: result.mode === "back_panel" ? null : state.monitorCableConfirmed,
          activeBranch: nextActiveBranch,
          currentStepIndex: branchChanged ? 0 : state.currentStepIndex,
          safetyConfirmed: branchChanged ? false : state.safetyConfirmed,
          detectedPostCode: nextPostCode,
          askHistory: [],
          isAsking: false,
          askError: null,
          scanError: null,
          isScanning: false,
        };
      });
    },

    selectPin: (pinId) => {
      setAndPersist({ selectedPinId: pinId });
    },

    confirmMonitorCable: (confirmed) => {
      setAndPersist((state) => {
        const nextBranch = confirmed ? "back_panel_cable" : state.activeBranch;
        const branchChanged = nextBranch !== state.activeBranch;
        return {
          monitorCableConfirmed: confirmed,
          activeBranch: nextBranch,
          currentStepIndex: branchChanged ? 0 : state.currentStepIndex,
          safetyConfirmed: branchChanged ? false : state.safetyConfirmed,
        };
      });
    },

    selectManualLedLabel: (label) => {
      setAndPersist((state) => {
        const branchChanged = label !== state.activeBranch;
        return {
          activeBranch: label,
          currentStepIndex: branchChanged ? 0 : state.currentStepIndex,
          safetyConfirmed: branchChanged ? false : state.safetyConfirmed,
        };
      });
    },

    setManualPostCode: (rawCode) => {
      const normalized = normalizePostCode(rawCode);
      const trimmed = rawCode?.trim().toUpperCase().slice(0, 2) ?? "";
      setAndPersist({
        detectedPostCode: normalized ?? (trimmed.length === 2 ? trimmed : null),
      });
    },

    continueWithSafeChecks: () => {
      setAndPersist((state) => {
        const branchChanged = state.activeBranch !== "general_no_led";
        return {
          activeBranch: "general_no_led",
          currentStepIndex: branchChanged ? 0 : state.currentStepIndex,
          safetyConfirmed: branchChanged ? false : state.safetyConfirmed,
        };
      });
    },

    setSafetyConfirmed: (confirmed) => {
      setAndPersist({ safetyConfirmed: confirmed });
    },

    advancePlaybookStep: () => {
      setAndPersist((state) => {
        const steps = getPlaybookSteps(state.activeBranch);
        if (steps.length === 0) {
          return { phase: "handoff" };
        }

        const safeIndex = Math.max(0, Math.min(state.currentStepIndex, steps.length - 1));
        const currentStep = steps[safeIndex];
        const nextCompleted =
          currentStep && !state.completedCheckIds.includes(currentStep.id)
            ? [...state.completedCheckIds, currentStep.id]
            : state.completedCheckIds;

        const nextIndex = safeIndex + 1;
        if (nextIndex >= steps.length) {
          return {
            completedCheckIds: nextCompleted,
            phase: "handoff",
            safetyConfirmed: false,
          };
        }

        const nextStep = steps[nextIndex];
        return {
          completedCheckIds: nextCompleted,
          currentStepIndex: nextIndex,
          // Mandatory auto-relock when advancing to another step with requiresPowerOff: true
          safetyConfirmed: nextStep?.requiresPowerOff ? false : state.safetyConfirmed,
        };
      });
    },

    addAskTurn: (turn) => {
      setAndPersist((state) => {
        if (state.askHistory.length >= MAX_ASK_TURNS) {
          return {};
        }
        return {
          askHistory: [...state.askHistory, turn],
          askError: null,
        };
      });
    },

    setAskOpen: (isOpen) => {
      set({ isAskOpen: isOpen });
    },

    setAsking: (isAsking) => {
      set({ isAsking });
    },

    setAskError: (message) => {
      set({ askError: message, isAsking: false });
    },

    hydrateFromStorage: async () => {
      const storage = getSessionStorage();
      if (!storage) {
        set({ hydrated: true });
        return;
      }

      let raw: string | null = null;
      try {
        raw = storage.getItem(SESSION_STORAGE_KEY);
      } catch {
        set({ hydrated: true });
        return;
      }

      if (!raw) {
        set({ hydrated: true });
        return;
      }

      let parsed: Partial<PersistedTriageSession> | null = null;
      try {
        const candidate: unknown = JSON.parse(raw);
        if (candidate && typeof candidate === "object") {
          parsed = candidate as Partial<PersistedTriageSession>;
        }
      } catch {
        clearPersistedSession();
        set({ hydrated: true });
        return;
      }

      if (!parsed) {
        set({ hydrated: true });
        return;
      }

      const persistedPhotoId =
        typeof parsed.activePhotoId === "string" ? parsed.activePhotoId : null;

      let loadedPhotoUrl: string | null = null;
      let resolvedPhotoId: string | null = persistedPhotoId;
      let photoMissing = false;

      if (persistedPhotoId) {
        loadedPhotoUrl = await loadPhoto(persistedPhotoId);
        if (!loadedPhotoUrl) {
          // Blob missing or evicted from IndexedDB: keep progress usable, clear photoId.
          resolvedPhotoId = null;
          photoMissing = true;
        }
      }

      set((state) => {
        const restored: TriageState = {
          ...state,
          id: typeof parsed.id === "string" ? parsed.id : state.id,
          phase: parsed.phase ?? state.phase,
          symptomBucket: parsed.symptomBucket ?? null,
          symptomText: parsed.symptomText ?? null,
          unsupportedReason: parsed.unsupportedReason ?? null,
          scanMode: parsed.scanMode ?? null,
          activeBranch: parsed.activeBranch ?? null,
          activePhotoId: resolvedPhotoId,
          activePhotoDataUrl: loadedPhotoUrl,
          lastScan: parsed.lastScan ?? null,
          backPanelSummary: parsed.backPanelSummary ?? null,
          selectedPinId: parsed.selectedPinId ?? null,
          monitorCableConfirmed: parsed.monitorCableConfirmed ?? null,
          safetyConfirmed: Boolean(parsed.safetyConfirmed),
          currentStepIndex:
            typeof parsed.currentStepIndex === "number" && parsed.currentStepIndex >= 0
              ? parsed.currentStepIndex
              : 0,
          completedCheckIds: Array.isArray(parsed.completedCheckIds)
            ? parsed.completedCheckIds.filter((item): item is string => typeof item === "string")
            : [],
          detectedPostCode: parsed.detectedPostCode ?? null,
          detectedBeepPattern: parsed.detectedBeepPattern ?? null,
          askHistory: Array.isArray(parsed.askHistory)
            ? parsed.askHistory
                .filter(
                  (item): item is AskTurn =>
                    typeof item === "object" &&
                    item !== null &&
                    typeof (item as AskTurn).question === "string" &&
                    typeof (item as AskTurn).answer === "string",
                )
                .slice(0, MAX_ASK_TURNS)
            : [],
          isAskOpen: false,
          isAsking: false,
          askError: null,
          photoMissingOnReload: photoMissing,
          hydrated: true,
          scanError: null,
          isScanning: false,
        };
        persistSession(restored);
        return restored;
      });
    },

    markResolved: () => {
      setAndPersist({ phase: "resolved" });
    },

    escalateToHandoff: () => {
      setAndPersist({ phase: "handoff" });
    },

    resetSession: () => {
      clearPersistedSession();
      void clearAllPhotos();
      set(createInitialState(true));
    },
  };
};

export function createTriageStore(): StoreApi<TriageStore> {
  return createStore<TriageStore>(triageStateCreator);
}

export const useTriageStore = create<TriageStore>(triageStateCreator);
