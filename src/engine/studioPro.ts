import type {
  ActorEyeStyle,
  ActorFacialHair,
  AspectRatio,
  CharacterAngle,
  CharacterBodyBuild,
  CharacterExpression,
  CharacterLayer,
  ExportPresetId,
  EyebrowRigStyle,
  HeadNodMode,
  HeadTurnDirection,
  LayerMask,
  PerformanceProxyMode,
  StudioLayer,
} from '../types/studio';

export const CHARACTER_ANGLE_OPTIONS: Array<{ id: CharacterAngle; name: string }> = [
  { id: 'front', name: 'Front' },
  { id: 'three-quarter', name: '3/4 Front' },
  { id: 'side', name: 'Side Profile' },
  { id: 'back', name: 'Back View' },
];

export const EYE_STYLE_OPTIONS: Array<{ id: ActorEyeStyle; name: string }> = [
  { id: 'normal', name: 'Normal Expressive' },
  { id: 'wide-scared', name: 'Wide Scared' },
  { id: 'angry-brows', name: 'Angry Brows' },
  { id: 'sad-droop', name: 'Sad / Worried Brows' },
  { id: 'glowing-ghost', name: 'Glowing Ghost Eyes' },
];

export const FACIAL_HAIR_OPTIONS: Array<{ id: ActorFacialHair; name: string }> = [
  { id: 'none', name: 'Clean Shaven' },
  { id: 'handlebar', name: 'Constable Mustache' },
  { id: 'villager-stubble', name: 'Villager Moustache' },
  { id: 'elder-beard', name: 'Full Baba/Elder Beard' },
];

export const SKIN_TONE_SWATCHES: Array<{ name: string; hex: string }> = [
  { name: 'Fair Peach', hex: '#f1c29b' },
  { name: 'Warm Wheat', hex: '#e2a87e' },
  { name: 'Tan Kisan', hex: '#cf8d63' },
  { name: 'Deep Earth', hex: '#a46542' },
  { name: 'Ghost Pale', hex: '#dce6f2' },
  { name: 'Shadow Ink', hex: '#090d16' },
];

export const EMOTION_KEYFRAME_PRESETS: Array<{
  expression: CharacterExpression;
  label: string;
}> = [
  { expression: 'neutral', label: 'Neutral' },
  { expression: 'talking', label: 'Talking' },
  { expression: 'happy', label: 'Happy' },
  { expression: 'scared', label: 'Scared' },
  { expression: 'angry', label: 'Angry' },
  { expression: 'sad', label: 'Sad' },
  { expression: 'spooky', label: 'Glowing Ghost' },
];

export const MASK_SHAPE_OPTIONS: Array<{ id: LayerMask['shape']; name: string }> = [
  { id: 'none', name: 'No Mask' },
  { id: 'rect', name: 'Rect Window / Wall' },
  { id: 'circle', name: 'Circle Spotlight' },
  { id: 'doorway', name: 'Arched Doorway Cutout' },
];

export const HEAD_TURN_OPTIONS: Array<{ id: HeadTurnDirection; name: string }> = [
  { id: 'left', name: 'Left 3/4' },
  { id: 'center', name: 'Center Front' },
  { id: 'right', name: 'Right 3/4' },
];

export const HEAD_NOD_OPTIONS: Array<{ id: HeadNodMode; name: string }> = [
  { id: 'none', name: 'No Nod' },
  { id: 'yes', name: 'Nod Yes (Up/Down)' },
  { id: 'no', name: 'Shake No (Left/Right)' },
];

export const EYEBROW_RIG_OPTIONS: Array<{ id: EyebrowRigStyle; name: string }> = [
  { id: 'auto', name: 'Auto (Follow Expression)' },
  { id: 'neutral', name: 'Neutral Arch' },
  { id: 'angry-tilt', name: 'Angry V-Furrow' },
  { id: 'scared-raise', name: 'Scared Raised Brows' },
  { id: 'sad-curve', name: 'Sad Worried Droop' },
  { id: 'happy-arch', name: 'Happy Lifted Brows' },
];

export const BODY_BUILD_OPTIONS: Array<{ id: CharacterBodyBuild; name: string }> = [
  { id: 'slim', name: 'Slim' },
  { id: 'average', name: 'Average' },
  { id: 'heavy', name: 'Heavy / Seth' },
  { id: 'child', name: 'Child' },
];

function headTurnToYaw(turn: HeadTurnDirection | undefined): number {
  if (turn === 'left') return -1;
  if (turn === 'center') return 0;
  return 1;
}

function easeSmooth(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

/**
 * Resolves smooth 2.5D head turn yaw (-1 Left .. 0 Center .. +1 Right)
 * and head nod pitch (-1 Up .. +1 Down) from keyframes & nod mode.
 */
export function resolveHeadTurnAtTime(
  layer: CharacterLayer,
  time: number,
  isPlaying = false,
): { yaw: number; pitch: number; turn: HeadTurnDirection; nod: HeadNodMode } {
  const kfs = layer.headTurnKeyframes;
  let turn: HeadTurnDirection = layer.headTurn ?? 'right';
  let nod: HeadNodMode = layer.headNodMode ?? 'none';
  let yaw = headTurnToYaw(turn);

  if (kfs && kfs.length > 0) {
    const sorted = [...kfs].sort((a, b) => a.time - b.time);
    if (time <= sorted[0].time + 1e-4) {
      turn = sorted[0].turn;
      nod = sorted[0].nod ?? nod;
      yaw = headTurnToYaw(turn);
    } else if (time >= sorted[sorted.length - 1].time - 1e-4) {
      const last = sorted[sorted.length - 1];
      turn = last.turn;
      nod = last.nod ?? nod;
      yaw = headTurnToYaw(turn);
    } else {
      for (let i = 1; i < sorted.length; i++) {
        const prev = sorted[i - 1];
        const next = sorted[i];
        if (time <= next.time + 1e-4) {
          const span = Math.max(1e-4, next.time - prev.time);
          const u = easeSmooth((time - prev.time) / span);
          yaw = headTurnToYaw(prev.turn) + (headTurnToYaw(next.turn) - headTurnToYaw(prev.turn)) * u;
          turn = yaw < -0.35 ? 'left' : yaw > 0.35 ? 'right' : 'center';
          nod = u >= 0.5 ? (next.nod ?? prev.nod ?? nod) : (prev.nod ?? nod);
          break;
        }
      }
    }
  }

  let pitch = 0;
  const activeTime = isPlaying || time > 0 ? time : 0;
  if (nod === 'yes' && activeTime > 0) {
    pitch = Math.sin(activeTime * 7.2) * 0.85;
  } else if (nod === 'no' && activeTime > 0) {
    yaw = Math.max(-1, Math.min(1, yaw + Math.sin(activeTime * 8.4) * 0.45));
  }

  return { yaw, pitch, turn, nod };
}

export function resolveAngleAtTime(layer: StudioLayer, time: number): CharacterAngle {
  const kfs = layer.angleKeyframes;
  if (kfs && kfs.length > 0) {
    const sorted = [...kfs].sort((a, b) => a.time - b.time);
    let current = sorted[0].angle;
    for (const kf of sorted) {
      if (kf.time <= time + 1e-4) current = kf.angle;
    }
    return current;
  }
  return layer.angle ?? 'front';
}

export function resolveEmotionAtTime(
  layer: CharacterLayer,
  time: number,
): CharacterExpression {
  const kfs = layer.emotionKeyframes;
  if (kfs && kfs.length > 0) {
    const sorted = [...kfs].sort((a, b) => a.time - b.time);
    let current = sorted[0].expression;
    for (const kf of sorted) {
      if (kf.time <= time + 1e-4) current = kf.expression;
    }
    return current;
  }
  return layer.expression;
}

export function getAngleVisualParams(angle: CharacterAngle): {
  scaleX: number;
  isBack: boolean;
  isSide: boolean;
  isThreeQuarter: boolean;
} {
  switch (angle) {
    case 'three-quarter':
      return { scaleX: 0.9, isBack: false, isSide: false, isThreeQuarter: true };
    case 'side':
      return { scaleX: 0.78, isBack: false, isSide: true, isThreeQuarter: false };
    case 'back':
      return { scaleX: 0.96, isBack: true, isSide: false, isThreeQuarter: false };
    case 'front':
    default:
      return { scaleX: 1, isBack: false, isSide: false, isThreeQuarter: false };
  }
}

export function computeParallaxOffset(
  camPanX: number,
  camPanY: number,
  width: number,
  height: number,
  depth = 0,
  strength = 1,
): { dx: number; dy: number } {
  const clampedDepth = Math.max(-1, Math.min(1, depth));
  const clampedStrength = Math.max(0, Math.min(2, strength));
  return {
    dx: -camPanX * width * clampedDepth * 0.35 * clampedStrength,
    dy: -camPanY * height * clampedDepth * 0.25 * clampedStrength,
  };
}

/**
 * Clips the current canvas layer to a rectangular, circular, or arched doorway cutout.
 * Supports inverted masking (`evenodd`) to hide parts of a character behind walls/doors.
 */
export function applyLayerMaskClip(
  ctx: CanvasRenderingContext2D,
  mask: LayerMask | undefined,
  bw: number,
  bh: number,
): boolean {
  if (!mask || mask.shape === 'none') return false;
  const cx = mask.x * bw;
  const cy = mask.y * bh;
  const mw = Math.max(16, mask.width * bw);
  const mh = Math.max(16, mask.height * bh);
  const left = cx - mw / 2;
  const top = cy - mh / 2;

  ctx.beginPath();
  if (mask.invert) {
    ctx.rect(-bw * 2, -bh * 2, bw * 4, bh * 4);
  }
  if (mask.shape === 'rect') {
    ctx.rect(left, top, mw, mh);
  } else if (mask.shape === 'circle') {
    ctx.ellipse(cx, cy, mw / 2, mh / 2, 0, 0, Math.PI * 2);
  } else if (mask.shape === 'doorway') {
    const archR = mw / 2;
    ctx.moveTo(left, top + mh);
    ctx.lineTo(left, top + archR);
    ctx.arc(cx, top + archR, archR, Math.PI, 0, false);
    ctx.lineTo(left + mw, top + mh);
    ctx.closePath();
  }
  ctx.clip(mask.invert ? 'evenodd' : 'nonzero');
  return true;
}

export function getProxyScaleForMode(mode: PerformanceProxyMode): number {
  return mode === 'fast-preview' ? 0.55 : 1;
}

export function getExportDimensions1080p(aspectRatio: AspectRatio): {
  width: number;
  height: number;
  logicalWidth: number;
  logicalHeight: number;
  renderScale: number;
} {
  const { width, height, logicalWidth, logicalHeight, renderScale } =
    getExportDimensionsForPreset(aspectRatio, '1080p-hd');
  return { width, height, logicalWidth, logicalHeight, renderScale };
}

export function getExportDimensionsForPreset(
  aspectRatio: AspectRatio,
  presetId: ExportPresetId,
): {
  width: number;
  height: number;
  logicalWidth: number;
  logicalHeight: number;
  renderScale: number;
  videoBitsPerSecond: number;
} {
  const scaleFactor = presetId === '720p-fast' ? 1 : presetId === '4k-uhd' ? 3 : 1.5;
  const bitrate =
    presetId === '720p-fast' ? 2_400_000 : presetId === '4k-uhd' ? 12_000_000 : 4_500_000;
  switch (aspectRatio) {
    case '9:16':
      return {
        width: Math.round(720 * scaleFactor),
        height: Math.round(1280 * scaleFactor),
        logicalWidth: 720,
        logicalHeight: 1280,
        renderScale: scaleFactor,
        videoBitsPerSecond: bitrate,
      };
    case '1:1': {
      const dim = Math.round(720 * scaleFactor);
      return {
        width: dim,
        height: dim,
        logicalWidth: 720,
        logicalHeight: 720,
        renderScale: scaleFactor,
        videoBitsPerSecond: bitrate,
      };
    }
    case '16:9':
    default:
      return {
        width: Math.round(1280 * scaleFactor),
        height: Math.round(720 * scaleFactor),
        logicalWidth: 1280,
        logicalHeight: 720,
        renderScale: scaleFactor,
        videoBitsPerSecond: bitrate,
      };
  }
}
