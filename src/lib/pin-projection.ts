import type { Box2d } from "@/lib/contracts/scan";

export interface Dimensions {
  width: number;
  height: number;
}

export interface ProjectedPin {
  centerX: number;
  centerY: number;
  leftPct: number;
  topPct: number;
}

export function getContainedImageRect(
  container: Dimensions,
  image: Dimensions,
): { offsetX: number; offsetY: number; width: number; height: number } {
  if (container.width <= 0 || container.height <= 0 || image.width <= 0 || image.height <= 0) {
    return { offsetX: 0, offsetY: 0, width: container.width, height: container.height };
  }

  const containerRatio = container.width / container.height;
  const imageRatio = image.width / image.height;

  if (imageRatio > containerRatio) {
    // Letterboxed vertically (empty space top/bottom)
    const width = container.width;
    const height = container.width / imageRatio;
    const offsetX = 0;
    const offsetY = (container.height - height) / 2;
    return { offsetX, offsetY, width, height };
  }

  // Pillarboxed horizontally (empty space left/right)
  const height = container.height;
  const width = container.height * imageRatio;
  const offsetX = (container.width - width) / 2;
  const offsetY = 0;
  return { offsetX, offsetY, width, height };
}

export function projectBoxToPin(
  box: Box2d,
  container?: Dimensions,
  naturalImage?: Dimensions,
): ProjectedPin {
  const [ymin, xmin, ymax, xmax] = box;
  const centerX = (xmin + xmax) / 2000;
  const centerY = (ymin + ymax) / 2000;

  if (
    !container ||
    !naturalImage ||
    container.width <= 0 ||
    container.height <= 0 ||
    naturalImage.width <= 0 ||
    naturalImage.height <= 0
  ) {
    return {
      centerX,
      centerY,
      leftPct: centerX * 100,
      topPct: centerY * 100,
    };
  }

  const rect = getContainedImageRect(container, naturalImage);
  const leftPx = rect.offsetX + centerX * rect.width;
  const topPx = rect.offsetY + centerY * rect.height;

  return {
    centerX,
    centerY,
    leftPct: (leftPx / container.width) * 100,
    topPct: (topPx / container.height) * 100,
  };
}
