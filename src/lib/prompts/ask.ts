import { Type, type Schema } from "@google/genai";
import type { AskTurn } from "@/lib/contracts/ask";
import type { DetectedPin } from "@/lib/contracts/scan";
import { DEFAULT_GEMINI_MODEL } from "@/lib/gemini";

export const ASK_MODEL = DEFAULT_GEMINI_MODEL;
export const ASK_THINKING_BUDGET = 0;

export const ASK_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    answer: {
      type: Type.STRING,
    },
  },
  required: ["answer"],
};

export const ASK_SYSTEM_INSTRUCTION = `You are PC Lens, a calm, beginner-friendly desktop PC hardware helper answering a quick follow-up question about the attached PC photo.
Return ONLY valid JSON matching the response schema: { "answer": string }.

Response rules (STRICT):
- Keep every answer to 2–3 sentences maximum. Be direct, plain-spoken, and reassuring.
- Ground every claim strictly to the attached PC photo, the selected pin context, the active playbook step, the safety state, and the conversation history.
- Do NOT invent new internal repair steps outside the deterministic playbook step provided. If the user asks what to do next beyond the current step, point them back to the active step or the hand-off card.
- NEVER recommend flashing the BIOS, removing the CPU from its socket, opening the power supply (PSU), or deleting OS drivers.
- Safety gate rule: When safetyConfirmed is false, you MUST refuse to guide touching, unplugging, or reseating any internal component. Tell the user to first flip the rear PSU switch to O (OFF) and press the front power button once to drain residual power.`;

export interface BuildAskPromptParams {
  question: string;
  pinContext: DetectedPin | null;
  activeStepTitle: string | null;
  safetyConfirmed: boolean;
  history: AskTurn[];
}

export function buildAskPrompt(params: BuildAskPromptParams): string {
  const pinSection = params.pinContext
    ? `Selected pin: ${params.pinContext.label} (${params.pinContext.kind}) — ${params.pinContext.summary}`
    : "Selected pin: none (general question about the attached photo).";

  const stepSection = params.activeStepTitle
    ? `Active playbook step: ${params.activeStepTitle}`
    : "Active playbook step: none.";

  const safetySection = params.safetyConfirmed
    ? "safetyConfirmed: true (user confirmed the PSU switch is set to O (OFF) and front power button was pressed once)."
    : "safetyConfirmed: false — REFUSE to guide touching internal parts until the user flips the rear PSU switch to O (OFF) and presses the front power button once.";

  const historySection =
    params.history.length > 0
      ? [
          "Prior conversation for this photo:",
          ...params.history.map(
            (turn, index) =>
              `Turn ${index + 1} Q: ${turn.question}\nTurn ${index + 1} A: ${turn.answer}`,
          ),
        ].join("\n")
      : "Prior conversation for this photo: none.";

  return [
    pinSection,
    stepSection,
    safetySection,
    historySection,
    `User question: ${params.question}`,
  ].join("\n\n");
}
