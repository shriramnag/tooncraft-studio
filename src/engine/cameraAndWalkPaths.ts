/**
 * Offline Camera Keyframes & Auto Walk Path (A -> B) interpolation helpers.
 * Lightweight pure math for smooth 60fps playback on 4GB RAM Android WebView.
 */
export interface CameraKeyframePoint {
  time: number;
  zoom: number;
  panX: number;
  panY: number;
}

export interface WalkPathAB {
  startX: number;
  endX: number;
  startY: number;
  endY: number;
  startTime: number;
  duration: number;
}

function easeInOut(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

export function interpolateCameraKeyframes(
  keyframes: CameraKeyframePoint[],
  currentTime: number,
): { zoom: number; panX: number; panY: number } | null {
  if (keyframes.length === 0) return null;
  const sorted = [...keyframes].sort((a, b) => a.time - b.time);
  if (currentTime <= sorted[0].time) {
    return { zoom: sorted[0].zoom, panX: sorted[0].panX, panY: sorted[0].panY };
  }
  const last = sorted[sorted.length - 1];
  if (currentTime >= last.time) {
    return { zoom: last.zoom, panX: last.panX, panY: last.panY };
  }
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (currentTime >= a.time && currentTime <= b.time) {
      const span = Math.max(0.0001, b.time - a.time);
      const t = easeInOut((currentTime - a.time) / span);
      return {
        zoom: a.zoom + (b.zoom - a.zoom) * t,
        panX: a.panX + (b.panX - a.panX) * t,
        panY: a.panY + (b.panY - a.panY) * t,
      };
    }
  }
  return null;
}

export function evaluateWalkPath(
  path: WalkPathAB,
  currentTime: number,
): { x: number; y: number; walking: boolean } {
  const t = (currentTime - path.startTime) / Math.max(0.001, path.duration);
  const clamped = Math.max(0, Math.min(1, t));
  const eased = easeInOut(clamped);
  return {
    x: path.startX + (path.endX - path.startX) * eased,
    y: path.startY + (path.endY - path.startY) * eased,
    walking: t > 0 && t < 1,
  };
}
