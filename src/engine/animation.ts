import type {
  AspectRatio,
  CameraMotionId,
  CharacterLayer,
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

export interface DynamicCameraFrame {
  zoom: number;
  panX: number;
  panY: number;
  tiltRad: number;
  resolvedMotion: CameraMotionId;
}

const VEHICLE_INTERIOR_BGS = new Set(['car-interior', 'tractor-interior', 'bus-interior']);

export function resolveContextCameraMotion(scene: Scene): CameraMotionId {
  const explicit = scene.camera?.motion;
  if (explicit && explicit !== 'auto-context') return explicit;

  const isInterior = VEHICLE_INTERIOR_BGS.has(scene.background.presetId);
  const chars = scene.layers.filter(
    (l): l is CharacterLayer => l.visible && l.kind === 'character',
  );
  const isDriving = chars.some(
    (c) => c.pose === 'drive-tractor' || c.pose === 'tractor-plough' || c.pose === 'drive-car',
  );
  if (isInterior || isDriving) return 'vehicle-shake';

  const isPloughing =
    chars.some((c) => c.pose === 'plough' || c.pose === 'harvest') ||
    scene.background.presetId === 'village-farming';
  if (isPloughing) return 'cinematic-pan';

  const isHorror =
    chars.some((c) => c.horrorReactive || c.pose === 'haunt') ||
    scene.background.presetId === 'haunted-mansion' ||
    scene.background.presetId === 'spooky-forest';
  if (isHorror) return 'handheld';

  return 'static';
}

export function computeDynamicCameraTransform(
  scene: Scene,
  time: number,
  isPlaying: boolean,
): DynamicCameraFrame {
  const baseZoom = scene.camera?.zoom ?? 1;
  const basePanX = scene.camera?.panX ?? 0;
  const basePanY = scene.camera?.panY ?? 0;
  const resolvedMotion = resolveContextCameraMotion(scene);
  const fearShake = Boolean(scene.camera?.filters?.fearShake);

  if (!isPlaying || (resolvedMotion === 'static' && !fearShake)) {
    return { zoom: baseZoom, panX: basePanX, panY: basePanY, tiltRad: 0, resolvedMotion };
  }

  const dur = Math.max(1, scene.duration);
  const norm = clamp(time / dur, 0, 1);

  let frame: DynamicCameraFrame = {
    zoom: baseZoom,
    panX: basePanX,
    panY: basePanY,
    tiltRad: 0,
    resolvedMotion,
  };

  switch (resolvedMotion) {
    case 'vehicle-shake': {
      frame = {
        zoom: clamp(baseZoom * (1.03 + Math.sin(time * 1.1) * 0.03), 1, 2.5),
        panX: clamp(basePanX + Math.sin(time * 1.6) * 0.025, -0.45, 0.45),
        panY: clamp(basePanY + Math.sin(time * 16) * 0.011, -0.45, 0.45),
        tiltRad: Math.sin(time * 1.8) * 0.018,
        resolvedMotion,
      };
      break;
    }
    case 'cinematic-pan': {
      const sweep = (applyEasing(norm, 'easeInOut') - 0.5) * 0.16;
      frame = {
        zoom: clamp(Math.max(1.1, baseZoom * 1.08), 1, 2.5),
        panX: clamp(basePanX + sweep, -0.45, 0.45),
        panY: basePanY,
        tiltRad: 0,
        resolvedMotion,
      };
      break;
    }
    case 'slow-push': {
      const push = applyEasing(norm, 'easeInOut') * 0.22;
      frame = {
        zoom: clamp(baseZoom + push, 1, 2.5),
        panX: basePanX,
        panY: clamp(basePanY - push * 0.08, -0.45, 0.45),
        tiltRad: 0,
        resolvedMotion,
      };
      break;
    }
    case 'handheld': {
      frame = {
        zoom: clamp(Math.max(1.06, baseZoom * 1.05), 1, 2.5),
        panX: clamp(basePanX + Math.sin(time * 2.3) * 0.02, -0.45, 0.45),
        panY: clamp(basePanY + Math.cos(time * 3.1) * 0.02, -0.45, 0.45),
        tiltRad: Math.sin(time * 2.7) * 0.022,
        resolvedMotion,
      };
      break;
    }
  }

  if (fearShake) {
    frame = {
      ...frame,
      zoom: clamp(Math.max(frame.zoom, 1.08), 1, 2.5),
      panX: clamp(frame.panX + Math.sin(time * 38) * 0.018, -0.45, 0.45),
      panY: clamp(frame.panY + Math.cos(time * 43) * 0.018, -0.45, 0.45),
      tiltRad: frame.tiltRad + Math.sin(time * 31) * 0.024,
    };
  }

  return frame;
}
