import type {
  ActorEyeStyle,
  ActorFacialHair,
  AspectRatio,
  CharacterAngle,
  CharacterExpression,
  CharacterLayer,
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
): { dx: number; dy: number } {
  const clampedDepth = Math.max(-1, Math.min(1, depth));
  return {
    dx: -camPanX * width * clampedDepth * 0.35,
    dy: -camPanY * height * clampedDepth * 0.25,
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
  switch (aspectRatio) {
    case '9:16':
      return { width: 1080, height: 1920, logicalWidth: 720, logicalHeight: 1280, renderScale: 1.5 };
    case '1:1':
      return { width: 1080, height: 1080, logicalWidth: 720, logicalHeight: 720, renderScale: 1.5 };
    case '16:9':
    default:
      return { width: 1920, height: 1080, logicalWidth: 1280, logicalHeight: 720, renderScale: 1.5 };
  }
}
