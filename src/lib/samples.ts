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
] as const;
