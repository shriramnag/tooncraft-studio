import type {
  AudioClip,
  CharacterExpression,
  HandGesturePose,
  PerformanceProxyMode,
  VisemeShape,
} from '../types/studio';
import { clamp } from './animation';

export const TOONCRAFT_PARTS_BASE = '/assets/tooncraft_studio/characters/parts';

export const MOUTH_PART_URLS: Record<string, string> = {
  rest: `${TOONCRAFT_PARTS_BASE}/mouths/mouth_Neutral.svg`,
  M: `${TOONCRAFT_PARTS_BASE}/mouths/mouth_Neutral.svg`,
  A: `${TOONCRAFT_PARTS_BASE}/mouths/mouth_A.svg`,
  E: `${TOONCRAFT_PARTS_BASE}/mouths/mouth_E.svg`,
  I: `${TOONCRAFT_PARTS_BASE}/mouths/mouth_I.svg`,
  O: `${TOONCRAFT_PARTS_BASE}/mouths/mouth_O.svg`,
  U: `${TOONCRAFT_PARTS_BASE}/mouths/mouth_U.svg`,
  smile: `${TOONCRAFT_PARTS_BASE}/mouths/mouth_Smile.svg`,
  happy: `${TOONCRAFT_PARTS_BASE}/mouths/mouth_Smile.svg`,
  scared: `${TOONCRAFT_PARTS_BASE}/mouths/mouth_Scared.svg`,
  surprised: `${TOONCRAFT_PARTS_BASE}/mouths/mouth_Scared.svg`,
  angry: `${TOONCRAFT_PARTS_BASE}/mouths/mouth_Angry.svg`,
  sad: `${TOONCRAFT_PARTS_BASE}/mouths/mouth_Sad.svg`,
};

export const HAND_PART_URLS: Record<Exclude<HandGesturePose, 'auto'>, string> = {
  explaining: `${TOONCRAFT_PARTS_BASE}/hands/hand_explaining.svg`,
  pointing: `${TOONCRAFT_PARTS_BASE}/hands/hand_pointing.svg`,
  namaste: `${TOONCRAFT_PARTS_BASE}/hands/hand_namaste.svg`,
  'holding-prop': `${TOONCRAFT_PARTS_BASE}/hands/hand_holding_prop.svg`,
  relaxed: `${TOONCRAFT_PARTS_BASE}/hands/hand_relaxed.svg`,
};

export const HAND_GESTURE_OPTIONS: Array<{ id: HandGesturePose; name: string }> = [
  { id: 'auto', name: 'Auto (Action / Talk)' },
  { id: 'explaining', name: 'Explaining / Talking' },
  { id: 'pointing', name: 'Pointing' },
  { id: 'namaste', name: 'Namaste' },
  { id: 'holding-prop', name: 'Holding Prop' },
  { id: 'relaxed', name: 'Relaxed' },
];

export type OffscreenSurface = OffscreenCanvas | HTMLCanvasElement;

interface CachedTextureEntry {
  surface: OffscreenSurface;
  width: number;
  height: number;
  logicalWidth: number;
  logicalHeight: number;
  lastUsed: number;
}

/** Strict 4GB-RAM Android texture cache ceiling */
const MAX_CACHED_PART_TEXTURES = 64;
const textureCache = new Map<string, CachedTextureEntry>();
const spriteImageCache = new Map<string, HTMLImageElement>();
let cacheClock = 0;

function createOffscreenSurface(w: number, h: number): OffscreenSurface | null {
  if (typeof OffscreenCanvas !== 'undefined') {
    return new OffscreenCanvas(w, h);
  }
  if (typeof document !== 'undefined') {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  return null;
}

function evictLruIfNeeded(): void {
  while (textureCache.size >= MAX_CACHED_PART_TEXTURES) {
    let oldestKey: string | null = null;
    let oldestTick = Infinity;
    for (const [k, v] of textureCache.entries()) {
      if (v.lastUsed < oldestTick) {
        oldestTick = v.lastUsed;
        oldestKey = k;
      }
    }
    if (!oldestKey) break;
    textureCache.delete(oldestKey);
  }
}

/**
 * Resolves a cached OffscreenCanvas / HTMLCanvasElement bitmap for repeatable
 * shaded garment/part sprites, scaled appropriately by proxyScale for 4GB RAM phones.
 */
export function getOrCreateCachedPartTexture(
  key: string,
  logicalWidth: number,
  logicalHeight: number,
  proxyScale: number,
  painter: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): CachedTextureEntry | null {
  const fullKey = `${key}@${proxyScale.toFixed(2)}`;
  const existing = textureCache.get(fullKey);
  if (existing) {
    existing.lastUsed = ++cacheClock;
    return existing;
  }

  const pixelW = Math.max(8, Math.round(logicalWidth * proxyScale));
  const pixelH = Math.max(8, Math.round(logicalHeight * proxyScale));
  const surface = createOffscreenSurface(pixelW, pixelH);
  if (!surface) return null;

  const offCtx = surface.getContext('2d') as CanvasRenderingContext2D | null;
  if (!offCtx) return null;

  offCtx.save();
  offCtx.scale(proxyScale, proxyScale);
  painter(offCtx, logicalWidth, logicalHeight);
  offCtx.restore();

  evictLruIfNeeded();
  const entry: CachedTextureEntry = {
    surface,
    width: pixelW,
    height: pixelH,
    logicalWidth,
    logicalHeight,
    lastUsed: ++cacheClock,
  };
  textureCache.set(fullKey, entry);
  return entry;
}

/**
 * Loads an external transparent SVG/PNG character part asynchronously with cache memoization.
 */
export function loadCharacterSpritePart(
  src: string,
  onLoad?: () => void,
): HTMLImageElement | null {
  const existing = spriteImageCache.get(src);
  if (existing) {
    return existing.complete && existing.naturalWidth > 0 ? existing : null;
  }
  if (typeof Image === 'undefined') return null;

  const img = new Image();
  img.onload = () => onLoad?.();
  img.src = src;
  spriteImageCache.set(src, img);
  return null;
}

/**
 * Preloads core ToonCraft Studio mouth & hand gesture SVG part assets for zero-hitch swaps.
 */
export function preloadToonCraftCharacterParts(onLoad?: () => void): void {
  Object.values(MOUTH_PART_URLS).forEach((url) => {
    loadCharacterSpritePart(url, onLoad);
  });
  Object.values(HAND_PART_URLS).forEach((url) => {
    loadCharacterSpritePart(url, onLoad);
  });
}

export function resolveMouthPartKey(
  expr: CharacterExpression,
  activeViseme: VisemeShape | null,
): string {
  if (activeViseme && activeViseme !== 'rest') {
    return activeViseme;
  }
  if (expr === 'happy') return 'smile';
  if (expr === 'scared' || expr === 'surprised') return 'scared';
  if (expr === 'angry') return 'angry';
  if (expr === 'sad') return 'sad';
  return 'rest';
}

export function getCharacterCacheStats(): {
  textureCount: number;
  maxTextures: number;
  loadedParts: number;
} {
  let loaded = 0;
  for (const img of spriteImageCache.values()) {
    if (img.complete && img.naturalWidth > 0) loaded += 1;
  }
  return {
    textureCount: textureCache.size,
    maxTextures: MAX_CACHED_PART_TEXTURES,
    loadedParts: loaded,
  };
}

export function clearCharacterTextureCache(mode?: PerformanceProxyMode): void {
  if (!mode) {
    textureCache.clear();
    return;
  }
  const suffix = mode === 'fast-preview' ? '@0.55' : '@1.00';
  for (const k of [...textureCache.keys()]) {
    if (!k.endsWith(suffix)) {
      textureCache.delete(k);
    }
  }
}

/**
 * Samples timeline audio waveform amplitudes into `barCount` normalized peaks [0..1]
 * across `[0 .. sceneDuration]` for the timeline Waveform Track.
 */
export function buildAudioWaveformBars(
  audioClips: AudioClip[],
  sceneId: string,
  sceneDuration: number,
  sceneGlobalOffset: number,
  barCount = 48,
): number[] {
  const safeCount = Math.max(8, barCount);
  const bars = new Array<number>(safeCount).fill(0.06);
  const dur = Math.max(0.5, sceneDuration);

  const relevant = audioClips.filter(
    (c) => !c.muted && c.volume > 0 && (c.sceneId === null || c.sceneId === sceneId),
  );
  if (relevant.length === 0) return bars;

  for (let b = 0; b < safeCount; b++) {
    const t = ((b + 0.5) / safeCount) * dur;
    const globalT = sceneGlobalOffset + t;
    let maxAmp = 0.06;

    for (const clip of relevant) {
      const clipStart = clip.sceneId === null ? clip.startTime : sceneGlobalOffset + clip.startTime;
      const rel = globalT - clipStart;
      if (rel < 0 || rel > clip.duration) continue;

      if (clip.mouthEnvelope && clip.mouthEnvelope.length > 0) {
        const idx = Math.min(
          clip.mouthEnvelope.length - 1,
          Math.max(0, Math.floor((rel / Math.max(0.1, clip.duration)) * clip.mouthEnvelope.length)),
        );
        maxAmp = Math.max(maxAmp, clamp((clip.mouthEnvelope[idx] ?? 0) * clip.volume, 0.08, 1));
      } else {
        // Deterministic rich waveform preview for SFX / synthetic audio
        const progress = rel / Math.max(0.1, clip.duration);
        const decay = Math.sin(progress * Math.PI);
        const ripple = 0.45 + 0.55 * Math.abs(Math.sin(b * 1.7 + rel * 18));
        maxAmp = Math.max(maxAmp, clamp(decay * ripple * clip.volume, 0.08, 1));
      }
    }

    bars[b] = Math.round(maxAmp * 100) / 100;
  }

  return bars;
}
