import type { DetectedPin } from "@/lib/contracts/scan";

export function getAskSuggestions(
  pinContext: DetectedPin | null,
  activeStepTitle: string | null,
): readonly [string, string] {
  const step = activeStepTitle?.toLowerCase() ?? "";
  const label = pinContext?.label.toLowerCase() ?? "";
  const kind = pinContext?.kind ?? null;

  if (step.includes("ram") && step.includes("1 stick")) {
    return ["Which RAM slot is A2?", "How long does memory training take?"];
  }
  if (step.includes("ram") || label.includes("dram")) {
    return ["Which clips release the RAM?", "How hard should I press it in?"];
  }
  if (step.includes("graphics card") || kind === "gpu_ports" || label.includes("vga")) {
    return ["Where is the GPU power plug?", "How do I tell if it's fully seated?"];
  }
  if (step.includes("8-pin cpu") || label.includes("cpu")) {
    return ["Where is the 8-pin CPU cable?", "Is this the top-left power plug?"];
  }
  if (step.includes("24-pin")) {
    return ["Where is the 24-pin plug?", "How do I tell if the clip is locked?"];
  }
  if (step.includes("ssd") || step.includes("boot drive") || label.includes("boot")) {
    return ["Where is the M.2 or SATA slot?", "Could a loose SSD cause no display?"];
  }
  if (step.includes("cmos")) {
    return ["Where is the silver CMOS battery?", "How do I release the battery clip?"];
  }
  if (kind === "display_cable" || kind === "motherboard_io") {
    return ["Which ports belong to my GPU?", "Is this cable in the motherboard?"];
  }
  if (kind === "post_code") {
    return ["What does this 2-digit code mean?", "Which part should I check first?"];
  }

  return ["What am I looking at here?", "Is it safe to touch this right now?"];
}
