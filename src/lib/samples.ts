import type { ScanMode } from "@/lib/contracts/scan";

export interface SamplePcScenario {
  id: string;
  title: string;
  subtitle: string;
  mode: ScanMode;
  path: string;
  mimeType: "image/jpeg";
}

export const SAMPLE_PC_SCENARIOS: readonly SamplePcScenario[] = [
  {
    id: "cable-mobo",
    title: "Cable in motherboard",
    subtitle: "Back-panel HDMI plugged into top I/O",
    mode: "back_panel",
    path: "/samples/sample-cable-mobo.jpg",
    mimeType: "image/jpeg",
  },
  {
    id: "dram-led",
    title: "Glowing DRAM LED",
    subtitle: "Inside-case amber memory light",
    mode: "inside_case",
    path: "/samples/sample-dram-led.jpg",
    mimeType: "image/jpeg",
  },
  {
    id: "glare-led",
    title: "Glare-obscured LED",
    subtitle: "Bright light hiding the printed label",
    mode: "inside_case",
    path: "/samples/sample-glare-led.jpg",
    mimeType: "image/jpeg",
  },
  {
    id: "back-closeup",
    title: "Back panel (close-up angle)",
    subtitle: "Alternate rear view showing motherboard I/O & 4-port GPU",
    mode: "back_panel",
    path: "/samples/sample-back-closeup.jpg",
    mimeType: "image/jpeg",
  },
  {
    id: "igpu-only",
    title: "Integrated graphics (no GPU)",
    subtitle: "Back panel with no discrete graphics card",
    mode: "back_panel",
    path: "/samples/sample-igpu-only.jpg",
    mimeType: "image/jpeg",
  },
  {
    id: "cropped-back",
    title: "Cropped back panel (retake)",
    subtitle: "Top ports only — GPU slots cut off",
    mode: "back_panel",
    path: "/samples/sample-cropped-back.jpg",
    mimeType: "image/jpeg",
  },
  {
    id: "dark-rgb",
    title: "Dark RGB interior (glare)",
    subtitle: "Low-light tempered-glass case interior",
    mode: "inside_case",
    path: "/samples/sample-dark-rgb.jpg",
    mimeType: "image/jpeg",
  },
  {
    id: "not-pc",
    title: "Non-PC photo (abstention)",
    subtitle: "Desk & mug — tests safe retake",
    mode: "back_panel",
    path: "/samples/sample-not-pc.jpg",
    mimeType: "image/jpeg",
  },
] as const;
