/**
 * 9:16 YouTube Shorts / Reels Safe Zone bounds & magnetic smart snap guides.
 */
export interface SafeZoneRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function getShortsSafeZone(canvasWidth: number, canvasHeight: number): SafeZoneRect {
  return {
    x: canvasWidth * 0.08,
    y: canvasHeight * 0.12,
    width: canvasWidth * 0.78,
    height: canvasHeight * 0.66,
  };
}

export interface SnapResult {
  x: number;
  y: number;
  snappedX: boolean;
  snappedY: boolean;
  guideX?: number;
  guideY?: number;
}

export function applySmartSnap(
  x: number,
  y: number,
  canvasWidth: number,
  canvasHeight: number,
  threshold = 14,
): SnapResult {
  const cx = canvasWidth / 2;
  const cy = canvasHeight / 2;
  let outX = x;
  let outY = y;
  let snappedX = false;
  let snappedY = false;

  if (Math.abs(x - cx) <= threshold) {
    outX = cx;
    snappedX = true;
  }
  if (Math.abs(y - cy) <= threshold) {
    outY = cy;
    snappedY = true;
  }

  return {
    x: outX,
    y: outY,
    snappedX,
    snappedY,
    ...(snappedX ? { guideX: cx } : {}),
    ...(snappedY ? { guideY: cy } : {}),
  };
}
