import { getBeepCodeById } from "@/lib/beep-codes";
import type { ScanResult } from "@/lib/contracts/scan";
import type { TriageBucket } from "@/lib/contracts/triage";
import { getStepById } from "@/lib/playbook";
import { lookupPostCode } from "@/lib/post-codes";
import type { ActiveBranch, BackPanelSummary } from "@/store/triage-store";

export interface HandoffInput {
  symptomBucket: TriageBucket | null;
  symptomText: string | null;
  backPanelSummary: BackPanelSummary | null;
  monitorCableConfirmed: boolean | null;
  lastScan: ScanResult | null;
  detectedPostCode: string | null;
  detectedBeepPattern?: string | null;
  activeBranch: ActiveBranch | null;
  completedCheckIds: readonly string[];
}

function formatBucketLabel(bucket: TriageBucket | null): string {
  switch (bucket) {
    case "no_display":
      return "No display (fans spin, black screen)";
    case "debug_light":
      return "Motherboard debug light glowing";
    case "no_power":
      return "No power (won't turn on)";
    case "beep_codes":
      return "Startup beep codes";
    case "cooling_airflow":
      return "Overheating or loud fans";
    case "storage_missing":
      return "Missing SSD / hard drive";
    case "front_panel":
      return "Front-panel power button unresponsive";
    case "unsupported":
      return "Out-of-scope symptom";
    default:
      return "Not specified";
  }
}

function formatBranchLabel(branch: ActiveBranch | null): string {
  switch (branch) {
    case "no_power":
      return "No power";
    case "back_panel_cable":
      return "Back-panel display cable";
    case "general_no_led":
      return "General safe checks (no legible debug LED)";
    case "front_panel":
      return "Front-panel power button wiring";
    case "cooling_airflow":
      return "Cooling, fan & airflow checks";
    case "storage_missing":
      return "SSD / drive detection checks";
    case "CPU":
    case "DRAM":
    case "VGA":
    case "BOOT":
      return `${branch} debug LED branch`;
    default:
      return "Not assigned";
  }
}

function formatBackPanelLine(
  summary: BackPanelSummary | null,
  monitorCableConfirmed: boolean | null,
): string {
  if (!summary) {
    return "Not scanned";
  }

  const gpuText =
    summary.hasDiscreteGpu === true
      ? "Discrete GPU detected"
      : summary.hasDiscreteGpu === false
        ? "No discrete GPU detected (integrated graphics)"
        : "GPU presence unclear";

  const cableText =
    summary.displayCableLocation === "motherboard"
      ? "display cable in motherboard I/O"
      : summary.displayCableLocation === "gpu"
        ? "display cable in GPU"
        : summary.displayCableLocation === "unclear"
          ? "display cable location unclear"
          : "display cable not identified";

  const confirmText =
    monitorCableConfirmed === true
      ? " (confirmed going to monitor)"
      : monitorCableConfirmed === false
        ? " (user indicated not monitor cable)"
        : "";

  return `${gpuText}; ${cableText}${confirmText}`;
}

function formatLedOrPostLine(
  lastScan: ScanResult | null,
  detectedPostCode: string | null,
  detectedBeepPattern: string | null | undefined,
  activeBranch: ActiveBranch | null,
): string {
  const parts: string[] = [];

  if (lastScan && lastScan.mode !== "back_panel" && lastScan.sceneStatus === "ok") {
    if (lastScan.ledStatus === "legible" && lastScan.ledLabel) {
      parts.push(`Legible ${lastScan.ledLabel} debug LED`);
    } else if (lastScan.ledStatus === "glowing_illegible") {
      parts.push("Glowing debug LED (label obscured/illegible)");
    } else if (lastScan.ledStatus === "none_detected") {
      parts.push("No motherboard debug LED detected");
    }
  } else if (
    activeBranch === "CPU" ||
    activeBranch === "DRAM" ||
    activeBranch === "VGA" ||
    activeBranch === "BOOT"
  ) {
    parts.push(`${activeBranch} LED selected`);
  }

  if (detectedPostCode && detectedPostCode.trim().length > 0) {
    const code = detectedPostCode.trim();
    const info = lookupPostCode(code);
    parts.push(info ? `2-digit POST code: ${code} (${info.title})` : `2-digit POST code: ${code}`);
  }

  if (detectedBeepPattern) {
    const beep = getBeepCodeById(detectedBeepPattern);
    parts.push(
      beep ? `Beep code: ${beep.label} (${beep.title})` : `Beep code: ${detectedBeepPattern}`,
    );
  }

  return parts.length > 0 ? parts.join("; ") : "None detected / not scanned";
}

export function formatHandoffSummary(input: HandoffInput): string {
  const symptomLine =
    input.symptomText && input.symptomText.trim().length > 0
      ? input.symptomText.trim()
      : formatBucketLabel(input.symptomBucket);

  const completedLines =
    input.completedCheckIds.length > 0
      ? input.completedCheckIds.map((id) => {
          const step = getStepById(id);
          return `- ${step ? step.title : id}`;
        })
      : ["- None completed yet"];

  const lines = [
    "PC Lens Triage Summary",
    `Symptom: ${symptomLine}`,
    `Branch: ${formatBranchLabel(input.activeBranch)}`,
    `Back panel: ${formatBackPanelLine(input.backPanelSummary, input.monitorCableConfirmed)}`,
    `Debug LED / POST / Beep: ${formatLedOrPostLine(
      input.lastScan,
      input.detectedPostCode,
      input.detectedBeepPattern,
      input.activeBranch,
    )}`,
    "Completed checks:",
    ...completedLines,
    "Note: Still stuck after these safe, reversible checks. No BIOS flash, CPU removal, or PSU disassembly performed.",
  ];

  return lines.join("\n");
}
