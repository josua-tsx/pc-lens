import { z } from "zod";

export const MIN_SYMPTOM_LENGTH = 3;
export const MAX_SYMPTOM_LENGTH = 280;

export const TriageBucketSchema = z.enum([
  "no_display",
  "debug_light",
  "no_power",
  "beep_codes",
  "cooling_airflow",
  "storage_missing",
  "front_panel",
  "unsupported",
]);
export type TriageBucket = z.infer<typeof TriageBucketSchema>;

export const TriageRequestSchema = z.object({
  text: z
    .string()
    .trim()
    .min(
      MIN_SYMPTOM_LENGTH,
      `Please enter at least ${MIN_SYMPTOM_LENGTH} characters describing the issue.`,
    )
    .max(
      MAX_SYMPTOM_LENGTH,
      `Please keep your description under ${MAX_SYMPTOM_LENGTH} characters.`,
    ),
});
export type TriageRequest = z.infer<typeof TriageRequestSchema>;

export const TriageResponseSchema = z.object({
  bucket: TriageBucketSchema,
  reason: z.string().trim().min(1),
});
export type TriageResponse = z.infer<typeof TriageResponseSchema>;
