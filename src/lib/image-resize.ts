export const MAX_IMAGE_EDGE_PX = 1400;
export const MAX_JPEG_BYTES = 500 * 1024;
const QUALITY_STEPS = [0.88, 0.78, 0.68, 0.58, 0.48, 0.38] as const;

export interface ResizedPhoto {
  dataUrl: string;
  base64: string;
  mimeType: "image/jpeg";
  width: number;
  height: number;
  byteLength: number;
}

export class ImageFormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ImageFormatError";
  }
}

function isHeicLike(file: File): boolean {
  const name = file.name.toLowerCase();
  const type = file.type.toLowerCase();
  return (
    type === "image/heic" ||
    type === "image/heif" ||
    name.endsWith(".heic") ||
    name.endsWith(".heif")
  );
}

function isAllowedImageMime(type: string): boolean {
  return type === "image/jpeg" || type === "image/png" || type === "image/webp";
}

function hasAllowedExtension(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    lower.endsWith(".jpg") ||
    lower.endsWith(".jpeg") ||
    lower.endsWith(".png") ||
    lower.endsWith(".webp")
  );
}

function computeTargetDimensions(
  width: number,
  height: number,
  maxEdge: number,
): { width: number; height: number } {
  if (width <= maxEdge && height <= maxEdge) {
    return { width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(height)) };
  }
  const scale = maxEdge / Math.max(width, height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

async function decodeImageSource(
  file: Blob,
  isHeic: boolean,
): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall through to HTMLImageElement fallback.
    }
  }

  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      resolve({
        source: img,
        width: img.naturalWidth || img.width,
        height: img.naturalHeight || img.height,
        cleanup: () => URL.revokeObjectURL(objectUrl),
      });
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      if (isHeic) {
        reject(
          new ImageFormatError(
            "This browser can't read HEIC photos directly. Please upload a JPG, PNG, or WebP photo.",
          ),
        );
        return;
      }
      reject(
        new ImageFormatError(
          "Could not decode this image. Please upload a valid JPG, PNG, or WebP photo.",
        ),
      );
    };
    img.src = objectUrl;
  });
}

function canvasToJpegBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new ImageFormatError("Failed to compress image into JPEG."));
          return;
        }
        resolve(blob);
      },
      "image/jpeg",
      quality,
    );
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        reject(new ImageFormatError("Failed to read compressed image."));
        return;
      }
      resolve(reader.result);
    };
    reader.onerror = () => reject(new ImageFormatError("Failed to read compressed image."));
    reader.readAsDataURL(blob);
  });
}

export function extractBase64FromDataUrl(dataUrl: string): string {
  const commaIndex = dataUrl.indexOf(",");
  return commaIndex >= 0 ? dataUrl.slice(commaIndex + 1) : dataUrl;
}

export async function resizeImageFile(file: File): Promise<ResizedPhoto> {
  const heic = isHeicLike(file);

  if (!file.type.startsWith("image/") && !heic && !hasAllowedExtension(file.name)) {
    throw new ImageFormatError("Please select an image file (JPG, PNG, or WebP).");
  }

  if (file.type.startsWith("image/") && !isAllowedImageMime(file.type.toLowerCase()) && !heic) {
    throw new ImageFormatError(
      "Unsupported image format. Please upload a JPG, PNG, or WebP photo.",
    );
  }

  return resizeBlobToJpeg(file, heic);
}

export async function resizeBlobToJpeg(blob: Blob, isHeic = false): Promise<ResizedPhoto> {
  const decoded = await decodeImageSource(blob, isHeic);
  try {
    let targetMaxEdge = MAX_IMAGE_EDGE_PX;
    let bestBlob: Blob | null = null;
    let finalWidth = decoded.width;
    let finalHeight = decoded.height;

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new ImageFormatError("Canvas is unavailable in this browser.");
    }

    for (let scaleAttempt = 0; scaleAttempt < 3; scaleAttempt += 1) {
      const dims = computeTargetDimensions(decoded.width, decoded.height, targetMaxEdge);
      canvas.width = dims.width;
      canvas.height = dims.height;
      finalWidth = dims.width;
      finalHeight = dims.height;

      ctx.clearRect(0, 0, dims.width, dims.height);
      ctx.drawImage(decoded.source, 0, 0, dims.width, dims.height);

      for (const quality of QUALITY_STEPS) {
        const candidate = await canvasToJpegBlob(canvas, quality);
        bestBlob = candidate;
        if (candidate.size <= MAX_JPEG_BYTES) {
          const dataUrl = await blobToDataUrl(candidate);
          return {
            dataUrl,
            base64: extractBase64FromDataUrl(dataUrl),
            mimeType: "image/jpeg",
            width: finalWidth,
            height: finalHeight,
            byteLength: candidate.size,
          };
        }
      }

      targetMaxEdge = Math.round(targetMaxEdge * 0.75);
    }

    if (!bestBlob) {
      throw new ImageFormatError("Failed to compress image into JPEG.");
    }

    const dataUrl = await blobToDataUrl(bestBlob);
    return {
      dataUrl,
      base64: extractBase64FromDataUrl(dataUrl),
      mimeType: "image/jpeg",
      width: finalWidth,
      height: finalHeight,
      byteLength: bestBlob.size,
    };
  } finally {
    decoded.cleanup();
  }
}
