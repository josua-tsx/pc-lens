import type { LedLabel } from "@/lib/contracts/scan";

export type PostCodeCategory = "DRAM" | "CPU" | "VGA" | "BOOT" | "INFO";

export interface PostCodeInfo {
  readonly code: string;
  readonly category: PostCodeCategory;
  readonly title: string;
  readonly explanation: string;
  readonly recommendedBranch: LedLabel | null;
}

const POST_CODE_TABLE: Readonly<Record<string, PostCodeInfo>> = Object.freeze({
  "55": {
    code: "55",
    category: "DRAM",
    title: "Memory not installed or not detected",
    explanation:
      "The motherboard could not detect usable RAM. Reseating your sticks or testing a single stick in slot A2 usually resolves this.",
    recommendedBranch: "DRAM",
  },
  "53": {
    code: "53",
    category: "DRAM",
    title: "Memory initialization error",
    explanation:
      "The board found RAM modules but failed to initialize them. Try reseating sticks firmly and testing 1 stick at a time.",
    recommendedBranch: "DRAM",
  },
  C5: {
    code: "C5",
    category: "DRAM",
    title: "Memory training / detection fault",
    explanation:
      "Common on AM5/DDR5 boards when memory training stalls or a stick isn't fully seated in its slot.",
    recommendedBranch: "DRAM",
  },
  "0D": {
    code: "0D",
    category: "DRAM",
    title: "Reserved / memory training hang",
    explanation:
      "Often appears when memory training stalls or settings need a reset. Reseat RAM or clear CMOS if it stays stuck.",
    recommendedBranch: "DRAM",
  },
  FE: {
    code: "FE",
    category: "DRAM",
    title: "Memory check stalled",
    explanation:
      "The board paused early in memory initialization. Check that each RAM stick clicks straight down into its slot.",
    recommendedBranch: "DRAM",
  },
  E0: {
    code: "E0",
    category: "DRAM",
    title: "S3 resume / memory init stall",
    explanation:
      "Power-off fully and reseat RAM modules before testing one stick in the primary slot.",
    recommendedBranch: "DRAM",
  },
  "00": {
    code: "00",
    category: "CPU",
    title: "CPU not initialized",
    explanation:
      "Check the top-left 8-pin CPU power cable and main 24-pin motherboard cable first before escalating.",
    recommendedBranch: "CPU",
  },
  D6: {
    code: "D6",
    category: "VGA",
    title: "No console output / graphics card not detected",
    explanation:
      "The motherboard couldn't detect a working display output. Check GPU seating, GPU power cables, and monitor cable.",
    recommendedBranch: "VGA",
  },
  B2: {
    code: "B2",
    category: "VGA",
    title: "Legacy option ROM / GPU init stall",
    explanation:
      "Often points to the graphics card failing to initialize cleanly. Check GPU power plugs and seating.",
    recommendedBranch: "VGA",
  },
  "62": {
    code: "62",
    category: "VGA",
    title: "PCIe / chipset init stalled",
    explanation:
      "Can occur if a graphics card is loosely seated or underpowered. Re-check the GPU slot latch and power plugs.",
    recommendedBranch: "VGA",
  },
  "97": {
    code: "97",
    category: "VGA",
    title: "Console output device connect failed",
    explanation:
      "Check that your monitor is powered on, set to the right input, and plugged firmly into your graphics card.",
    recommendedBranch: "VGA",
  },
  A2: {
    code: "A2",
    category: "BOOT",
    title: "IDE / SATA storage detection",
    explanation:
      "The board paused while checking connected drives. Check SSD/SATA power and data cables.",
    recommendedBranch: "BOOT",
  },
  A9: {
    code: "A9",
    category: "BOOT",
    title: "Start of BIOS setup",
    explanation:
      "Your PC is already in BIOS setup—if the screen is black, check your monitor input, cable, and GPU port.",
    recommendedBranch: "BOOT",
  },
  "99": {
    code: "99",
    category: "BOOT",
    title: "Super IO / peripheral initialization",
    explanation:
      "Boot sequence nearly completed. Check boot drive cables and try unplugging extra USB devices.",
    recommendedBranch: "BOOT",
  },
  "15": {
    code: "15",
    category: "INFO",
    title: "Memory training in progress",
    explanation:
      "On DDR5 / AM5 systems, code 15 is normal on first boot or after RAM changes. Wait 1–3 minutes before powering off.",
    recommendedBranch: null,
  },
  AA: {
    code: "AA",
    category: "INFO",
    title: "Booted cleanly (handed off to OS)",
    explanation:
      "Your PC passed hardware checks! Check that your monitor is powered on, switched to the right input, and plugged into the GPU.",
    recommendedBranch: null,
  },
  A0: {
    code: "A0",
    category: "INFO",
    title: "Booted cleanly (handed off to OS)",
    explanation:
      "Your PC passed hardware checks! Check that your monitor is powered on, switched to the right input, and plugged into the GPU.",
    recommendedBranch: null,
  },
  AD: {
    code: "AD",
    category: "INFO",
    title: "Ready to boot event",
    explanation:
      "Hardware checks are finished. If the screen stays black, double-check monitor power, input source, and cable.",
    recommendedBranch: null,
  },
  F2: {
    code: "F2",
    category: "INFO",
    title: "BIOS / CMOS recovery triggered",
    explanation:
      "The motherboard detected a recovery prompt. Confirm your monitor cable is in the GPU so you can see the on-screen message.",
    recommendedBranch: null,
  },
});

export function normalizePostCode(raw: string | null | undefined): string | null {
  if (!raw) {
    return null;
  }
  const normalized = raw.trim().toUpperCase();
  if (!/^[0-9A-F]{2}$/.test(normalized)) {
    return null;
  }
  return normalized;
}

export function lookupPostCode(raw: string | null | undefined): PostCodeInfo | null {
  const code = normalizePostCode(raw);
  if (!code) {
    return null;
  }
  return POST_CODE_TABLE[code] ?? null;
}
