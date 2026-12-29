import type { ActiveBranch } from "@/store/triage-store";

export interface PlaybookStep {
  readonly id: string;
  readonly title: string;
  readonly requiresPowerOff: boolean;
  readonly instruction: string;
  readonly whyItHelps: string;
  readonly visualCue: string;
}

const INTERNAL_BRANCH_SET: ReadonlySet<ActiveBranch> = new Set<ActiveBranch>([
  "CPU",
  "DRAM",
  "VGA",
  "BOOT",
  "general_no_led",
  "front_panel",
  "cooling_airflow",
  "storage_missing",
]);

export function isInternalBranch(branch: ActiveBranch | null): boolean {
  return branch !== null && INTERNAL_BRANCH_SET.has(branch);
}

const STEP_RESEAT_RAM: PlaybookStep = Object.freeze({
  id: "reseat-ram",
  title: "Reseat RAM sticks",
  requiresPowerOff: true,
  instruction:
    "Press the retention latches on your RAM slots, lift each stick straight out, then push it firmly straight back in until you hear a crisp click.",
  whyItHelps:
    "Memory sticks that are even a millimeter loose are the most common cause of a black screen with spinning fans.",
  visualCue: "Look for latches sitting flat and level with no gold pins showing above the slot.",
});

const STEP_SINGLE_STICK_RAM: PlaybookStep = Object.freeze({
  id: "single-stick-ram",
  title: "Boot with 1 stick of RAM",
  requiresPowerOff: true,
  instruction:
    "Leave only one RAM stick installed in the second slot away from the CPU (usually labeled A2). Power back on and wait up to 60 seconds for memory training.",
  whyItHelps:
    "Testing one stick at a time quickly isolates a faulty memory stick or motherboard slot without replacing any parts.",
  visualCue: "Only one vertical slot beside the CPU cooler should hold a memory module.",
});

const STEP_GPU_POWER_AND_SEAT: PlaybookStep = Object.freeze({
  id: "gpu-power-and-seat",
  title: "Check graphics card power & seating",
  requiresPowerOff: true,
  instruction:
    "Gently press the graphics card into its horizontal slot until the end latch locks, and push every PCIe / 12VHPWR power plug on its top edge all the way in.",
  whyItHelps:
    "A partially seated card or loose GPU power plug stops video signal output even when fans and case lights spin.",
  visualCue: "Check for zero gap between the plastic power plug housing and the GPU socket.",
});

const STEP_CPU_8PIN_POWER: PlaybookStep = Object.freeze({
  id: "cpu-8pin-power",
  title: "Check 8-pin CPU power cable",
  requiresPowerOff: true,
  instruction:
    "Locate the 8-pin (or 4+4-pin) EPS power connector near the top-left corner of the motherboard and press it firmly until the clip seats.",
  whyItHelps:
    "Without solid power to the CPU rail, the motherboard halts immediately and lights the CPU debug LED.",
  visualCue:
    "Top-left corner above the CPU cooler; the plastic latch should hook over the socket ridge.",
});

const STEP_ATX_24PIN_POWER: PlaybookStep = Object.freeze({
  id: "atx-24pin-power",
  title: "Check 24-pin ATX motherboard power",
  requiresPowerOff: true,
  instruction:
    "Locate the wide 24-pin power bundle along the right edge of the motherboard and press it firmly down until its side clip locks cleanly.",
  whyItHelps:
    "This main cable feeds power to the motherboard logic, memory slots, and startup circuitry.",
  visualCue:
    "The thickest cable on the right edge of the motherboard; check that it sits flush with no tilt.",
});

const STEP_BOOT_DRIVE_CABLES: PlaybookStep = Object.freeze({
  id: "boot-drive-cables",
  title: "Check SSD / boot drive cables",
  requiresPowerOff: true,
  instruction:
    "If you use a 2.5-inch or 3.5-inch drive, press both the narrow SATA data cable (at the drive and motherboard) and the wider power plug firmly into place. For an M.2 SSD, verify its securing latch or screw is snug.",
  whyItHelps:
    "A loose storage cable or unseated drive prevents the PC from finding an operating system to hand off to.",
  visualCue:
    "SATA cables sit flat at a 90° or straight plug; M.2 drives lie parallel to the motherboard.",
});

const STEP_CLEAR_CMOS: PlaybookStep = Object.freeze({
  id: "clear-cmos",
  title: "Clear CMOS (reset board settings)",
  requiresPowerOff: true,
  instruction:
    "Locate the flat silver CR2032 coin battery on the motherboard, gently press its metal clip to pop it out, wait 3 minutes, and press it back in shiny-side up.",
  whyItHelps:
    "Clearing CMOS resets stuck memory timings or display settings back to factory defaults without changing hardware.",
  visualCue:
    "A watch-sized silver disc sitting in a circular holder, often partially behind the GPU.",
});

const STEP_NO_POWER_WALL: PlaybookStep = Object.freeze({
  id: "no-power-wall-outlet",
  title: "Verify wall outlet & power cord",
  requiresPowerOff: false,
  instruction:
    "Firmly push the AC power cord into the back of the PC and plug it directly into a known-working wall outlet (bypassing any switched power strip).",
  whyItHelps:
    "A tripped power strip or slightly loose rear cord cuts power before the motherboard ever receives standby voltage.",
  visualCue:
    "The thick 3-prong cord at the bottom-back corner of the case should sit completely flush.",
});

const STEP_NO_POWER_PSU_SWITCH: PlaybookStep = Object.freeze({
  id: "no-power-psu-switch",
  title: "Flip rear PSU switch to I (ON)",
  requiresPowerOff: false,
  instruction:
    "Check the rocker switch next to the rear power cord and press the side marked I (ON). Then press the PC's front power button once.",
  whyItHelps:
    "It is easy to bump the rear PSU switch to O (OFF) while moving cables or plugging things in.",
  visualCue: "The I symbol sits pressed inward; O (OFF) stays raised.",
});

const STEP_BACK_PANEL_MOVE_CABLE: PlaybookStep = Object.freeze({
  id: "move-cable-to-gpu",
  title: "Move display cable to the graphics card",
  requiresPowerOff: false,
  instruction:
    "Unplug the monitor cable from the upper motherboard ports and plug it into one of the horizontal ports on your dedicated graphics card lower down.",
  whyItHelps:
    "When a dedicated GPU is installed, many CPUs disable motherboard video outputs, leaving the monitor black.",
  visualCue: "Lower horizontal row of HDMI / DisplayPort sockets across the expansion slots.",
});

const STEP_FRONT_PANEL_PWR_SW: PlaybookStep = Object.freeze({
  id: "front-panel-pwr-sw",
  title: "Check the case power-button plug (PWR_SW)",
  requiresPowerOff: true,
  instruction:
    "Look at the bottom-right corner of the motherboard for the small F_PANEL (or JFP1) pin block. Make sure the thin PWR_SW plug (or unified front-panel connector) is pushed straight onto its pins and not hanging loose.",
  whyItHelps:
    "Even when the motherboard has power, the front case button won't turn the PC on if PWR_SW is loose or shifted off by one pin.",
  visualCue: "Small cluster of labeled pins along the bottom-right edge of the motherboard.",
});

const STEP_CPU_FAN_HEADER: PlaybookStep = Object.freeze({
  id: "cpu-fan-header",
  title: "Check CPU_FAN & cooler power plugs",
  requiresPowerOff: true,
  instruction:
    "Trace the thin cable coming from your CPU heatsink fan (or liquid cooler pump) and press its 3-pin or 4-pin plug firmly onto the CPU_FAN or AIO_PUMP header near the top of the motherboard.",
  whyItHelps:
    "Many PCs ramp fans loudly or shut off to protect the processor when the cooler fan or pump isn't plugged into the right header.",
  visualCue: "Small 4-pin header labeled CPU_FAN near the top edge beside the RAM slots.",
});

const STEP_FAN_OBSTRUCTION: PlaybookStep = Object.freeze({
  id: "fan-obstruction-check",
  title: "Clear blocked fans & dust filters",
  requiresPowerOff: true,
  instruction:
    "With power off, gently spin each case and cooler fan with a finger to confirm it rotates freely with no stray cable touching the blades. Slide out and wipe any dusty mesh filter on the front, top, or bottom.",
  whyItHelps:
    "A stuck fan blade or clogged dust filter traps heat fast and forces fans to spin loud.",
  visualCue: "Each fan should spin smoothly without clicking against a wire or housing.",
});

const STEP_AIRFLOW_DIRECTION: PlaybookStep = Object.freeze({
  id: "airflow-direction-check",
  title: "Check fan airflow direction",
  requiresPowerOff: true,
  instruction:
    "Verify front and bottom fans pull cool air in, while rear and top fans push warm air out. The open blade side is intake, and the plastic brace/hub-sticker side is exhaust.",
  whyItHelps:
    "Fans facing opposite directions trap hot air inside the case and cause thermal throttling or loud fan curves.",
  visualCue:
    "Small arrows molded on the side edge of each fan frame show spin and airflow direction.",
});

const STEP_M2_RESEAT: PlaybookStep = Object.freeze({
  id: "m2-reseat",
  title: "Reseat M.2 SSD firmly in its slot",
  requiresPowerOff: true,
  instruction:
    "If you use an M.2 stick SSD, release the small tool-less latch or screw at the end, lift it slightly at an angle, push it straight back into the slot until the gold contacts disappear, and secure it flat.",
  whyItHelps:
    "A slightly tilted M.2 drive won't make full contact and will disappear from BIOS and Windows.",
  visualCue:
    "The stick lies completely flat and parallel to the motherboard with no visible gold edge.",
});

const STEP_SATA_PORT_SWAP: PlaybookStep = Object.freeze({
  id: "sata-port-swap",
  title: "Try a different SATA port",
  requiresPowerOff: true,
  instruction:
    "If you use a 2.5-inch or 3.5-inch SATA drive, unplug its narrow data cable from the motherboard and move it to a neighboring SATA port (for example from port 1 to port 3).",
  whyItHelps:
    "Many motherboards automatically disable one SATA port when an M.2 SSD is installed in a shared slot.",
  visualCue: "Row of flat L-shaped SATA ports along the lower-right edge of the motherboard.",
});

export const PLAYBOOK_BRANCHES: Readonly<Record<ActiveBranch, readonly PlaybookStep[]>> =
  Object.freeze({
    no_power: Object.freeze([STEP_NO_POWER_WALL, STEP_NO_POWER_PSU_SWITCH]),
    back_panel_cable: Object.freeze([STEP_BACK_PANEL_MOVE_CABLE]),
    DRAM: Object.freeze([
      STEP_RESEAT_RAM,
      STEP_SINGLE_STICK_RAM,
      STEP_ATX_24PIN_POWER,
      STEP_CLEAR_CMOS,
    ]),
    CPU: Object.freeze([
      STEP_CPU_8PIN_POWER,
      STEP_ATX_24PIN_POWER,
      STEP_RESEAT_RAM,
      STEP_CLEAR_CMOS,
    ]),
    VGA: Object.freeze([
      STEP_GPU_POWER_AND_SEAT,
      STEP_ATX_24PIN_POWER,
      STEP_RESEAT_RAM,
      STEP_CLEAR_CMOS,
    ]),
    BOOT: Object.freeze([
      STEP_BOOT_DRIVE_CABLES,
      STEP_ATX_24PIN_POWER,
      STEP_RESEAT_RAM,
      STEP_CLEAR_CMOS,
    ]),
    general_no_led: Object.freeze([
      STEP_RESEAT_RAM,
      STEP_SINGLE_STICK_RAM,
      STEP_GPU_POWER_AND_SEAT,
      STEP_CPU_8PIN_POWER,
      STEP_ATX_24PIN_POWER,
      STEP_CLEAR_CMOS,
    ]),
    front_panel: Object.freeze([STEP_FRONT_PANEL_PWR_SW, STEP_ATX_24PIN_POWER, STEP_CLEAR_CMOS]),
    cooling_airflow: Object.freeze([
      STEP_CPU_FAN_HEADER,
      STEP_FAN_OBSTRUCTION,
      STEP_AIRFLOW_DIRECTION,
    ]),
    storage_missing: Object.freeze([STEP_BOOT_DRIVE_CABLES, STEP_M2_RESEAT, STEP_SATA_PORT_SWAP]),
  });

const STEP_LOOKUP: ReadonlyMap<string, PlaybookStep> = (() => {
  const map = new Map<string, PlaybookStep>();
  for (const branch of Object.values(PLAYBOOK_BRANCHES)) {
    for (const step of branch) {
      if (!map.has(step.id)) {
        map.set(step.id, step);
      }
    }
  }
  return map;
})();

export function getPlaybookSteps(branch: ActiveBranch | null): readonly PlaybookStep[] {
  if (!branch) {
    return [];
  }
  return PLAYBOOK_BRANCHES[branch] ?? [];
}

export function getStepById(stepId: string): PlaybookStep | null {
  return STEP_LOOKUP.get(stepId) ?? null;
}

export function getActiveStep(branch: ActiveBranch | null, stepIndex: number): PlaybookStep | null {
  const steps = getPlaybookSteps(branch);
  if (steps.length === 0) {
    return null;
  }
  const safeIndex = Math.max(0, Math.min(stepIndex, steps.length - 1));
  return steps[safeIndex] ?? null;
}
