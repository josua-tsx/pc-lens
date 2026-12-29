import { Type, type Schema } from "@google/genai";
import type { ScanFocus, ScanMode } from "@/lib/contracts/scan";
import { DEFAULT_GEMINI_MODEL } from "@/lib/gemini";

export const SCAN_MODEL = DEFAULT_GEMINI_MODEL;
export const DEFAULT_SCAN_THINKING_BUDGET = 512;

export function getScanThinkingBudget(rawBudget = process.env.SCAN_THINKING_BUDGET): number {
  if (!rawBudget) {
    return DEFAULT_SCAN_THINKING_BUDGET;
  }
  const parsed = Number.parseInt(rawBudget, 10);
  if (Number.isNaN(parsed) || parsed < 0) {
    return DEFAULT_SCAN_THINKING_BUDGET;
  }
  return parsed;
}

export const SCAN_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    mode: {
      type: Type.STRING,
      enum: ["back_panel", "inside_case", "led_closeup"],
    },
    sceneStatus: {
      type: Type.STRING,
      enum: ["ok", "not_pc", "unusable_blur_or_dark", "incomplete_framing"],
    },
    framingHint: {
      type: Type.STRING,
      nullable: true,
    },
    pins: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          kind: {
            type: Type.STRING,
            enum: [
              "motherboard_io",
              "gpu_ports",
              "display_cable",
              "debug_led",
              "post_code",
              "other_part",
            ],
          },
          label: { type: Type.STRING },
          box_2d: {
            type: Type.ARRAY,
            items: { type: Type.INTEGER },
            minItems: "4",
            maxItems: "4",
          },
          priority: { type: Type.INTEGER },
          summary: { type: Type.STRING },
        },
        required: ["id", "kind", "label", "box_2d", "priority", "summary"],
      },
    },
    hasDiscreteGpu: {
      type: Type.BOOLEAN,
      nullable: true,
    },
    displayCableLocation: {
      type: Type.STRING,
      enum: ["motherboard", "gpu", "unclear"],
      nullable: true,
    },
    ledStatus: {
      type: Type.STRING,
      enum: ["legible", "glowing_illegible", "none_detected"],
      nullable: true,
    },
    ledLabel: {
      type: Type.STRING,
      enum: ["CPU", "DRAM", "VGA", "BOOT"],
      nullable: true,
    },
    postCode: {
      type: Type.STRING,
      nullable: true,
    },
  },
  required: [
    "mode",
    "sceneStatus",
    "framingHint",
    "pins",
    "hasDiscreteGpu",
    "displayCableLocation",
    "ledStatus",
    "ledLabel",
    "postCode",
  ],
};

export const SCAN_SYSTEM_INSTRUCTION = `You are PC Lens, a careful spatial hardware inspection assistant for desktop PCs.
Return ONLY valid JSON matching the response schema.

Coordinate rules:
- Every pin box_2d MUST be [ymin, xmin, ymax, xmax] with integers in 0..1000, strictly satisfying ymin < ymax and xmin < xmax.
- Anchor pins tightly on the visible hardware target. Do not invent pins for obscured or missing parts.
- priority 1 is the single most important suspect or focal point for the user to inspect first.

Scene gating rules (STRICT):
- If the image is not a desktop PC, return sceneStatus "not_pc".
- If blur, darkness, or severe glare makes inspection unreliable, return sceneStatus "unusable_blur_or_dark".
- For back_panel mode, if either the upper motherboard I/O zone OR the lower expansion-slot/GPU zone is cropped out, return sceneStatus "incomplete_framing".
- Whenever sceneStatus is NOT "ok": pins MUST be an empty array [] and framingHint MUST be a calm, concrete 1-sentence retake instruction.

Safety & tone:
- Keep summaries short (1 sentence), beginner-friendly, and free of destructive advice (never recommend flashing BIOS, removing the CPU, or opening the PSU).`;

export function buildScanPrompt(mode: ScanMode, focus?: ScanFocus): string {
  switch (mode) {
    case "back_panel":
      return `Inspect this rear/back-panel photo of a desktop PC (mode: "back_panel").
Determine:
- Whether both the upper motherboard I/O area and lower expansion-slot/GPU zone are visible. If not, return sceneStatus "incomplete_framing" with pins: [] and a short framingHint.
- hasDiscreteGpu: true if a horizontal dedicated graphics card with rear display ports is visible in the lower expansion slots, false if none (iGPU-only), null if unsure.
- displayCableLocation: "motherboard" if a display cable (HDMI/DisplayPort/DVI/VGA) is plugged into the upper vertical motherboard I/O area, "gpu" if plugged into the lower horizontal GPU ports, or "unclear" if not confidently identifiable.
- Pin visible display cables (priority 1 when plugged into motherboard while a discrete GPU exists), GPU ports, and motherboard I/O.
- Set ledStatus, ledLabel, and postCode to null.`;

    case "inside_case": {
      const focusInstruction =
        focus === "front_panel"
          ? `\n- Priority landmark focus ("front_panel"): prioritize pinning the bottom-right F_PANEL / JFP1 front-panel pin block (PWR_SW case power button connector) and the 24-pin ATX power connector if visible.`
          : focus === "cooling_airflow"
            ? `\n- Priority landmark focus ("cooling_airflow"): prioritize pinning CPU_FAN / AIO_PUMP headers, CPU cooler fan cables, and any visible stray cable near fan blades or blocked fan area.`
            : focus === "storage_missing"
              ? `\n- Priority landmark focus ("storage_missing"): prioritize pinning M.2 SSD slots, SATA motherboard ports, and visible SSD/drive power or data cables.`
              : "";
      return `Inspect this inside-case motherboard photo of a desktop PC (mode: "inside_case").
Determine:
- ledStatus: "legible" if a glowing debug LED (CPU, DRAM, VGA, BOOT) is visible AND its printed label is clearly readable; "glowing_illegible" if a debug light is glowing but glare/distance hides the text; "none_detected" if no debug LED appears lit.
- ledLabel: "CPU", "DRAM", "VGA", or "BOOT" when ledStatus is "legible", otherwise null.
- postCode: exact 2-character code if a 2-digit POST LED display is clearly legible (e.g., "55", "00", "d6"), otherwise null.
- Pin the glowing debug LED and/or 2-digit POST code display with priority 1 on the primary clue.
- When clearly visible in the shot, you may also add lower-priority (priority 2-4) "other_part" pins for key landmarks so the user can find them during checks: "24-pin ATX power", "8-pin CPU power", "GPU power connector", "RAM slots", "F_PANEL header", "CPU_FAN header", or "M.2 / SATA drive".${focusInstruction}
- Set hasDiscreteGpu and displayCableLocation to null.`;
    }

    case "led_closeup":
      return `Inspect this close-up photo of motherboard debug LEDs (mode: "led_closeup").
Determine:
- ledStatus: "legible" if the glowing LED label (CPU, DRAM, VGA, BOOT) can be read reliably; "glowing_illegible" if glare, blur, or angle still hides the label; "none_detected" if no debug LED is glowing.
- ledLabel: "CPU", "DRAM", "VGA", or "BOOT" when legible, otherwise null.
- postCode: exact 2-character code if a 2-digit POST LED display is clearly legible, otherwise null.
- Pin the glowing LED (and/or POST code display).
- Set hasDiscreteGpu and displayCableLocation to null.`;
  }
}
