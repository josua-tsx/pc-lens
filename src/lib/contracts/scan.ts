import { z } from "zod";

export const MAX_SCAN_BODY_BYTES = Math.floor(1.5 * 1024 * 1024);

export const ScanModeSchema = z.enum(["back_panel", "inside_case", "led_closeup"]);
export type ScanMode = z.infer<typeof ScanModeSchema>;

export const ScanFocusSchema = z.enum(["front_panel", "cooling_airflow", "storage_missing"]);
export type ScanFocus = z.infer<typeof ScanFocusSchema>;

export const SceneStatusSchema = z.enum([
  "ok",
  "not_pc",
  "unusable_blur_or_dark",
  "incomplete_framing",
]);
export type SceneStatus = z.infer<typeof SceneStatusSchema>;

export const PinKindSchema = z.enum([
  "motherboard_io",
  "gpu_ports",
  "display_cable",
  "debug_led",
  "post_code",
  "other_part",
]);
export type PinKind = z.infer<typeof PinKindSchema>;

export const AllowedImageMimeTypeSchema = z.enum(["image/jpeg", "image/png", "image/webp"]);
export type AllowedImageMimeType = z.infer<typeof AllowedImageMimeTypeSchema>;

export const ALLOWED_IMAGE_MIME_TYPES: readonly AllowedImageMimeType[] =
  AllowedImageMimeTypeSchema.options;

export const DisplayCableLocationSchema = z.enum(["motherboard", "gpu", "unclear"]);
export type DisplayCableLocation = z.infer<typeof DisplayCableLocationSchema>;

export const LedStatusSchema = z.enum(["legible", "glowing_illegible", "none_detected"]);
export type LedStatus = z.infer<typeof LedStatusSchema>;

export const LedLabelSchema = z.enum(["CPU", "DRAM", "VGA", "BOOT"]);
export type LedLabel = z.infer<typeof LedLabelSchema>;

const BoxCoordSchema = z.number().int().min(0).max(1000);

export const Box2dSchema = z
  .tuple([BoxCoordSchema, BoxCoordSchema, BoxCoordSchema, BoxCoordSchema])
  .refine(([ymin, xmin, ymax, xmax]) => ymin < ymax && xmin < xmax, {
    message: "box_2d must satisfy ymin < ymax and xmin < xmax.",
  });
export type Box2d = z.infer<typeof Box2dSchema>;

export const DetectedPinSchema = z.object({
  id: z.string().min(1),
  kind: PinKindSchema,
  label: z.string().min(1),
  box_2d: Box2dSchema,
  priority: z.number().int().min(1),
  summary: z.string().min(1),
});
export type DetectedPin = z.infer<typeof DetectedPinSchema>;

export const ScanResultSchema = z
  .object({
    mode: ScanModeSchema,
    sceneStatus: SceneStatusSchema,
    framingHint: z.string().nullable(),
    pins: z.array(DetectedPinSchema),
    hasDiscreteGpu: z.boolean().nullable(),
    displayCableLocation: DisplayCableLocationSchema.nullable(),
    ledStatus: LedStatusSchema.nullable(),
    ledLabel: LedLabelSchema.nullable(),
    postCode: z.string().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.sceneStatus !== "ok") {
      if (data.pins.length > 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["pins"],
          message: "pins must be empty whenever sceneStatus is not ok.",
        });
      }
      if (!data.framingHint || data.framingHint.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["framingHint"],
          message: "framingHint is required whenever sceneStatus is not ok.",
        });
      }
    }
  });
export type ScanResult = z.infer<typeof ScanResultSchema>;

export const ScanRequestSchema = z.object({
  mode: ScanModeSchema,
  focus: ScanFocusSchema.optional(),
  imageBase64: z.string().min(1, "Image data is required."),
  mimeType: AllowedImageMimeTypeSchema,
});
export type ScanRequest = z.infer<typeof ScanRequestSchema>;
