export type BeepSymbol = "long" | "short";

export type BeepPatternId =
  | "1-short"
  | "1-long-2-short"
  | "1-long-3-short"
  | "3-short"
  | "2-short"
  | "5-short"
  | "repeating-long"
  | "continuous-short";

export interface BeepCodeInfo {
  readonly id: BeepPatternId;
  readonly label: string;
  readonly rhythm: readonly BeepSymbol[];
  readonly title: string;
  readonly explanation: string;
  readonly recommendedBranch: "DRAM" | "VGA" | "CPU" | null;
  readonly suggestBackPanel?: boolean;
}

export const BEEP_CODES: readonly BeepCodeInfo[] = Object.freeze([
  {
    id: "1-short",
    label: "1 short beep",
    rhythm: ["short"],
    title: "Startup checks passed",
    explanation:
      "A single short beep usually means your PC passed hardware checks. If the screen is still black, check your monitor power and display cable next.",
    recommendedBranch: null,
    suggestBackPanel: true,
  },
  {
    id: "1-long-2-short",
    label: "1 long, 2 short",
    rhythm: ["long", "short", "short"],
    title: "Graphics / video output error",
    explanation:
      "Commonly points to a loose graphics card, unplugged GPU power cable, or monitor cable issue.",
    recommendedBranch: "VGA",
  },
  {
    id: "1-long-3-short",
    label: "1 long, 3 short",
    rhythm: ["long", "short", "short", "short"],
    title: "Graphics card or video memory error",
    explanation:
      "The motherboard could not initialize the graphics card output cleanly. Check GPU seating and power plugs first.",
    recommendedBranch: "VGA",
  },
  {
    id: "3-short",
    label: "3 short beeps",
    rhythm: ["short", "short", "short"],
    title: "Memory (RAM) check failed",
    explanation:
      "One or more RAM sticks may be slightly unseated or not registering. Reseating RAM or testing 1 stick usually resolves this.",
    recommendedBranch: "DRAM",
  },
  {
    id: "2-short",
    label: "2 short beeps",
    rhythm: ["short", "short"],
    title: "Memory or startup settings error",
    explanation:
      "Often caused by loose memory or stuck board settings. Start with the RAM checks and clear CMOS if needed.",
    recommendedBranch: "DRAM",
  },
  {
    id: "5-short",
    label: "5 short beeps",
    rhythm: ["short", "short", "short", "short", "short"],
    title: "CPU power or processor check error",
    explanation:
      "Check the top-left 8-pin CPU power plug and main 24-pin motherboard cable first before escalating.",
    recommendedBranch: "CPU",
  },
  {
    id: "repeating-long",
    label: "Repeating long beeps",
    rhythm: ["long", "long", "long"],
    title: "RAM stick loose or not detected",
    explanation:
      "Continuous long beeps almost always mean the motherboard cannot detect usable memory.",
    recommendedBranch: "DRAM",
  },
  {
    id: "continuous-short",
    label: "Continuous rapid beeps",
    rhythm: ["short", "short", "short", "short"],
    title: "Power cable or memory seating issue",
    explanation:
      "Usually linked to loose RAM or the main motherboard power plug not sitting fully flush.",
    recommendedBranch: "DRAM",
  },
]);

const BEEP_LOOKUP: ReadonlyMap<string, BeepCodeInfo> = new Map(
  BEEP_CODES.map((entry) => [entry.id, entry]),
);

export function getBeepCodeById(id: string | null | undefined): BeepCodeInfo | null {
  if (!id) {
    return null;
  }
  return BEEP_LOOKUP.get(id) ?? null;
}
