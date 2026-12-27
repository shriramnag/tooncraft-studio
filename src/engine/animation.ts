import { evaluateWalkPath, interpolateCameraKeyframes } from './cameraAndWalkPaths';
import { cubicBezierEase } from './skeletalRig';
import type {
  AspectRatio,
  AudioClip,
  CameraMotionId,
  CharacterExpression,
  CharacterLayer,
  CharacterPose,
  EasingMode,
  Keyframe,
  LayerTransform,
  Scene,
  StudioLayer,
} from '../types/studio';

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function applyEasing(
  t: number,
  mode: EasingMode,
  bezier?: [number, number, number, number],
): number {
  const clamped = clamp(t, 0, 1);
  if (mode === 'cubicBezier' || bezier) {
    const [x1, y1, x2, y2] = bezier ?? [0.42, 0, 0.58, 1];
    return cubicBezierEase(clamped, x1, y1, x2, y2);
  }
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
  layer: Pick<StudioLayer, 'baseTransform' | 'keyframes' | 'walkPath'>,
  time: number,
): LayerTransform {
  const sorted = sortKeyframes(layer.keyframes);
  let resolved: LayerTransform;
  if (sorted.length === 0) {
    resolved = { ...layer.baseTransform };
  } else if (sorted.length === 1 || time <= sorted[0].time) {
    const first = sorted[0];
    resolved = {
      x: first.x,
      y: first.y,
      scale: first.scale,
      rotation: first.rotation,
      opacity: first.opacity,
    };
  } else {
    const last = sorted[sorted.length - 1];
    if (time >= last.time) {
      resolved = {
        x: last.x,
        y: last.y,
        scale: last.scale,
        rotation: last.rotation,
        opacity: last.opacity,
      };
    } else {
      resolved = { ...layer.baseTransform };
      for (let i = 0; i < sorted.length - 1; i++) {
        const start = sorted[i];
        const end = sorted[i + 1];
        if (time >= start.time && time <= end.time) {
          const span = end.time - start.time;
          if (span <= 0.0001) {
            resolved = {
              x: end.x,
              y: end.y,
              scale: end.scale,
              rotation: end.rotation,
              opacity: end.opacity,
            };
          } else {
            const rawT = (time - start.time) / span;
            const easedT = applyEasing(rawT, end.easing, end.bezier);
            resolved = {
              x: lerp(start.x, end.x, easedT),
              y: lerp(start.y, end.y, easedT),
              scale: lerp(start.scale, end.scale, easedT),
              rotation: lerp(start.rotation, end.rotation, easedT),
              opacity: clamp(lerp(start.opacity, end.opacity, easedT), 0, 1),
            };
          }
          break;
        }
      }
    }
  }

  if (layer.walkPath) {
    const wp = evaluateWalkPath(layer.walkPath, time);
    return { ...resolved, x: wp.x, y: wp.y };
  }
  return resolved;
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

function resolveExpressionAt(char: CharacterLayer, time: number): CharacterExpression {
  const kfs = char.emotionKeyframes;
  if (!kfs || kfs.length === 0) return char.expression;
  const sorted = [...kfs].sort((a, b) => a.time - b.time);
  let cur = sorted[0].expression;
  for (const kf of sorted) {
    if (kf.time <= time + 1e-4) cur = kf.expression;
  }
  return cur;
}

export function resolvePoseAtTime(char: CharacterLayer, time: number): CharacterPose {
  const kfs = char.actionKeyframes;
  if (!kfs || kfs.length === 0) return char.pose;
  const sorted = [...kfs].sort((a, b) => a.time - b.time);
  let cur = sorted[0].pose;
  for (const kf of sorted) {
    if (kf.time <= time + 1e-4) cur = kf.pose;
  }
  return cur;
}

function sampleClipOpennessAt(
  audioClips: AudioClip[] | undefined,
  sceneId: string,
  time: number,
  globalOffset: number,
  linkedClipId?: string | null,
): number {
  if (!audioClips || audioClips.length === 0 || linkedClipId === 'none') return 0;
  const globalTime = globalOffset + time;
  let best = 0;
  for (const clip of audioClips) {
    if (clip.muted || clip.volume <= 0 || !clip.mouthEnvelope?.length) continue;
    if (linkedClipId && linkedClipId !== 'auto') {
      if (clip.id !== linkedClipId) continue;
    } else if (clip.sceneId !== null && clip.sceneId !== sceneId) {
      continue;
    }
    const start = clip.sceneId === null ? clip.startTime : globalOffset + clip.startTime;
    const rel = globalTime - start;
    if (rel >= 0 && rel <= clip.duration) {
      const idx = Math.min(
        clip.mouthEnvelope.length - 1,
        Math.max(0, Math.floor(rel * 30)),
      );
      best = Math.max(best, clip.mouthEnvelope[idx] ?? 0);
    }
  }
  return best;
}

export function resolveSpeakingCharacterTarget(
  scene: Scene,
  time: number,
  audioClips?: AudioClip[],
  sceneGlobalOffset = 0,
): CharacterLayer | null {
  const chars = scene.layers.filter(
    (l): l is CharacterLayer =>
      l.visible &&
      l.kind === 'character' &&
      l.presetId !== 'village-dog' &&
      l.presetId !== 'village-cat',
  );
  if (chars.length === 0) return null;

  let winner: CharacterLayer | null = null;
  let bestScore = 0;

  for (const ch of chars) {
    const expr = resolveExpressionAt(ch, time);
    const open = sampleClipOpennessAt(audioClips, scene.id, time, sceneGlobalOffset, ch.linkedAudioClipId);
    let score = 0;
    if (ch.linkedAudioClipId && ch.linkedAudioClipId !== 'auto' && ch.linkedAudioClipId !== 'none') {
      if (open > 0.06) score += 2.4 + open * 1.5;
    } else if (ch.animateTalk && open > 0.08) {
      score += 0.9 + open;
    }
    if (expr === 'talking') score += 1.25;
    if (ch.pose === 'talk' || ch.skeletalClipId === 'walk-with-talk') score += 0.95;

    if (score > bestScore) {
      bestScore = score;
      winner = ch;
    }
  }

  return winner ?? chars[0];
}

export function computeDynamicCameraTransform(
  scene: Scene,
  time: number,
  isPlaying: boolean,
  audioClips?: AudioClip[],
  sceneGlobalOffset = 0,
  viewportWidth = 1280,
  viewportHeight = 720,
): DynamicCameraFrame {
  const kfCam =
    scene.camera?.cameraKeyframes && scene.camera.cameraKeyframes.length > 0
      ? interpolateCameraKeyframes(scene.camera.cameraKeyframes, time)
      : null;
  const baseZoom = kfCam ? kfCam.zoom : (scene.camera?.zoom ?? 1);
  const basePanX = kfCam ? kfCam.panX : (scene.camera?.panX ?? 0);
  const basePanY = kfCam ? kfCam.panY : (scene.camera?.panY ?? 0);
  const resolvedMotion = resolveContextCameraMotion(scene);
  const fearShake = Boolean(scene.camera?.filters?.fearShake);
  const shakeAmount = clamp(scene.camera?.shakeIntensity ?? 0, 0, 1);

  const applyShake = (frame: DynamicCameraFrame): DynamicCameraFrame => {
    const activeFear = fearShake ? 1 : 0;
    const totalShake = Math.max(activeFear, shakeAmount);
    if (!isPlaying || totalShake <= 0.001) return frame;
    return {
      ...frame,
      zoom: clamp(Math.max(frame.zoom, 1 + 0.04 * totalShake), 1, 2.5),
      panX: clamp(frame.panX + Math.sin(time * 38) * 0.018 * totalShake, -0.45, 0.45),
      panY: clamp(frame.panY + Math.cos(time * 43) * 0.018 * totalShake, -0.45, 0.45),
      tiltRad: frame.tiltRad + Math.sin(time * 31) * 0.024 * totalShake,
    };
  };

  if (
    resolvedMotion === 'auto-dialog-focus' &&
    (isPlaying || time > 0 || (audioClips?.length ?? 0) > 0)
  ) {
    const speakerNow = resolveSpeakingCharacterTarget(scene, time, audioClips, sceneGlobalOffset);
    const speakerPrev = resolveSpeakingCharacterTarget(
      scene,
      Math.max(0, time - 0.35),
      audioClips,
      sceneGlobalOffset,
    );
    if (speakerNow) {
      const computeTarget = (ch: CharacterLayer) => {
        const tr = interpolateLayerTransform(ch, time);
        const focusZoom = clamp(Math.max(baseZoom, 1.28), 1, 2.5);
        const targetX = tr.x;
        const targetY = tr.y - 95 * tr.scale;
        return {
          zoom: focusZoom,
          panX: clamp(((targetX - viewportWidth / 2) / viewportWidth) * focusZoom, -0.4, 0.4),
          panY: clamp(((targetY - viewportHeight / 2) / viewportHeight) * focusZoom, -0.36, 0.36),
        };
      };
      const curT = computeTarget(speakerNow);
      const prevT = speakerPrev && speakerPrev.id !== speakerNow.id ? computeTarget(speakerPrev) : curT;
      const smoothWeight = speakerPrev && speakerPrev.id !== speakerNow.id ? 0.55 : 1;
      const breathZoom = isPlaying ? Math.sin(time * 1.4) * 0.012 : 0;
      const frame: DynamicCameraFrame = {
        zoom: clamp(lerp(prevT.zoom, curT.zoom, smoothWeight) + breathZoom, 1, 2.5),
        panX: lerp(prevT.panX, curT.panX, smoothWeight),
        panY: lerp(prevT.panY, curT.panY, smoothWeight),
        tiltRad: 0,
        resolvedMotion,
      };
      if (fearShake && isPlaying) {
        return applyShake(frame);
      }
      return applyShake(frame);
    }
  }

  if (!isPlaying || (resolvedMotion === 'static' && !fearShake && shakeAmount <= 0.001)) {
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

  return applyShake(frame);
}
