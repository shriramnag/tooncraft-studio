import type {
  AspectRatio,
  EasingMode,
  Keyframe,
  LayerTransform,
  Scene,
  StudioLayer,
} from '../types/studio';

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function applyEasing(t: number, mode: EasingMode): number {
  const clamped = clamp(t, 0, 1);
  if (mode === 'easeInOut') {
    return clamped < 0.5
      ? 2 * clamped * clamped
      : 1 - Math.pow(-2 * clamped + 2, 2) / 2;
  }
  return clamped;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function sortKeyframes(keyframes: Keyframe[]): Keyframe[] {
  return [...keyframes].sort((a, b) => a.time - b.time);
}

/**
 * Computes the interpolated transform for a layer at a given scene timestamp.
 */
export function interpolateLayerTransform(
  layer: Pick<StudioLayer, 'baseTransform' | 'keyframes'>,
  time: number,
): LayerTransform {
  const sorted = sortKeyframes(layer.keyframes);
  if (sorted.length === 0) {
    return { ...layer.baseTransform };
  }
  if (sorted.length === 1 || time <= sorted[0].time) {
    const first = sorted[0];
    return {
      x: first.x,
      y: first.y,
      scale: first.scale,
      rotation: first.rotation,
      opacity: first.opacity,
    };
  }
  const last = sorted[sorted.length - 1];
  if (time >= last.time) {
    return {
      x: last.x,
      y: last.y,
      scale: last.scale,
      rotation: last.rotation,
      opacity: last.opacity,
    };
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const start = sorted[i];
    const end = sorted[i + 1];
    if (time >= start.time && time <= end.time) {
      const span = end.time - start.time;
      if (span <= 0.0001) {
        return {
          x: end.x,
          y: end.y,
          scale: end.scale,
          rotation: end.rotation,
          opacity: end.opacity,
        };
      }
      const rawT = (time - start.time) / span;
      const easedT = applyEasing(rawT, end.easing);
      return {
        x: lerp(start.x, end.x, easedT),
        y: lerp(start.y, end.y, easedT),
        scale: lerp(start.scale, end.scale, easedT),
        rotation: lerp(start.rotation, end.rotation, easedT),
        opacity: clamp(lerp(start.opacity, end.opacity, easedT), 0, 1),
      };
    }
  }

  return { ...layer.baseTransform };
}

export function upsertKeyframe(
  keyframes: Keyframe[],
  next: Keyframe,
  tolerance = 0.05,
): Keyframe[] {
  const existingIndex = keyframes.findIndex(
    (kf) => Math.abs(kf.time - next.time) <= tolerance,
  );
  if (existingIndex >= 0) {
    const copy = [...keyframes];
    copy[existingIndex] = { ...next, id: copy[existingIndex].id };
    return sortKeyframes(copy);
  }
  return sortKeyframes([...keyframes, next]);
}

export function removeKeyframeAt(
  keyframes: Keyframe[],
  keyframeId: string,
): Keyframe[] {
  return keyframes.filter((kf) => kf.id !== keyframeId);
}

export function getCanvasDimensions(aspectRatio: AspectRatio): {
  width: number;
  height: number;
} {
  switch (aspectRatio) {
    case '9:16':
      return { width: 720, height: 1280 };
    case '1:1':
      return { width: 1080, height: 1080 };
    case '16:9':
    default:
      return { width: 1280, height: 720 };
  }
}

export function getProjectTotalDuration(scenes: Scene[]): number {
  return scenes.reduce((sum, scene) => sum + Math.max(0.5, scene.duration), 0);
}

export function resolveSceneAtGlobalTime(
  scenes: Scene[],
  globalTime: number,
): { scene: Scene; sceneIndex: number; localTime: number } | null {
  if (scenes.length === 0) return null;
  let elapsed = 0;
  for (let i = 0; i < scenes.length; i++) {
    const dur = Math.max(0.5, scenes[i].duration);
    if (globalTime <= elapsed + dur || i === scenes.length - 1) {
      return {
        scene: scenes[i],
        sceneIndex: i,
        localTime: clamp(globalTime - elapsed, 0, dur),
      };
    }
    elapsed += dur;
  }
  return null;
}
