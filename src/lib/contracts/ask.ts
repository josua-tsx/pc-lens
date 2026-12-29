import { z } from "zod";
import { AllowedImageMimeTypeSchema, DetectedPinSchema } from "@/lib/contracts/scan";

export const MAX_ASK_BODY_BYTES = Math.floor(1.5 * 1024 * 1024);
export const MAX_ASK_QUESTION_LENGTH = 280;
export const MAX_ASK_TURNS = 5;
export const MAX_ASK_HISTORY_TURNS = MAX_ASK_TURNS - 1;

export const AskTurnSchema = z.object({
  question: z
    .string()
    .trim()
    .min(1, "Please enter a question.")
    .max(MAX_ASK_QUESTION_LENGTH, "Please keep your question under 280 characters."),
  answer: z.string().trim().min(1, "Answer cannot be empty."),
});
export type AskTurn = z.infer<typeof AskTurnSchema>;

export const AskRequestSchema = z.object({
  question: z
    .string()
    .trim()
    .min(1, "Please enter a question.")
    .max(MAX_ASK_QUESTION_LENGTH, "Please keep your question under 280 characters."),
  imageBase64: z.string().min(1, "Image data is required."),
  mimeType: AllowedImageMimeTypeSchema,
  pinContext: DetectedPinSchema.nullable(),
  activeStepTitle: z.string().min(1).nullable(),
  safetyConfirmed: z.boolean(),
  history: z
    .array(AskTurnSchema)
    .max(MAX_ASK_HISTORY_TURNS, "5-question limit reached for this scan."),
});
export type AskRequest = z.infer<typeof AskRequestSchema>;

export const AskResponseSchema = z.object({
  answer: z.string().trim().min(1, "Answer cannot be empty."),
});
export type AskResponse = z.infer<typeof AskResponseSchema>;
