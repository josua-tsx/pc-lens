import { Type, type Schema } from "@google/genai";
import { DEFAULT_GEMINI_MODEL } from "@/lib/gemini";

export const TRIAGE_MODEL = DEFAULT_GEMINI_MODEL;
export const TRIAGE_THINKING_BUDGET = 0;

export const TRIAGE_SYSTEM_INSTRUCTION = `You are a desktop PC hardware symptom classifier for PC Lens.
Classify the user's short symptom description into exactly one bucket:
- "no_display": Desktop PC powers on (fans/lights run) or monitor stays black / shows "no signal", without specifically pointing to a glowing motherboard debug LED.
- "debug_light": User mentions a glowing/stuck motherboard debug LED, EZ Debug light, Q-LED, CPU/DRAM/VGA/BOOT light, or 2-digit POST code on the board.
- "no_power": PC shows no signs of power at all (no fans, no lights, nothing happens when pressing the power button).
- "unsupported": Everything outside those three hardware triage paths (for example Windows BSOD, OS/driver issues, Wi-Fi, slow performance, audio, laptop repairs, or unrelated text).

Keep "reason" to one concise, calm, plain-English sentence explaining the classification. Never recommend flashing BIOS, removing the CPU, opening a PSU, or deleting drivers.`;

export const TRIAGE_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    bucket: {
      type: Type.STRING,
      enum: ["no_display", "debug_light", "no_power", "unsupported"],
    },
    reason: {
      type: Type.STRING,
    },
  },
  required: ["bucket", "reason"],
};

export function buildTriagePrompt(text: string): string {
  return `User symptom description:\n"""\n${text}\n"""`;
}
