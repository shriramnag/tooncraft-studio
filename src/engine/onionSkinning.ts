/**
 * Lightweight Onion Skinning config & ghost opacity calculator for keyframing.
 */
export interface OnionSkinConfig {
  enabled: boolean;
  prevFrames: number;
  nextFrames: number;
  prevOpacity: number;
  nextOpacity: number;
  prevTint: string;
  nextTint: string;
}

export const DEFAULT_ONION_SKIN: OnionSkinConfig = {
  enabled: false,
  prevFrames: 1,
  nextFrames: 1,
  prevOpacity: 0.28,
  nextOpacity: 0.22,
  prevTint: '#ef4444',
  nextTint: '#22c55e',
};

export interface GhostSample {
  time: number;
  opacity: number;
  tint: string;
}

export function getOnionSkinSamples(
  currentTime: number,
  duration: number,
  config: OnionSkinConfig,
  stepSec = 0.25,
): GhostSample[] {
  if (!config.enabled) return [];
  const samples: GhostSample[] = [];
  for (let i = 1; i <= config.prevFrames; i++) {
    const t = Math.max(0, currentTime - i * stepSec);
    if (t < currentTime) {
      samples.push({ time: t, opacity: config.prevOpacity / i, tint: config.prevTint });
    }
  }
  for (let i = 1; i <= config.nextFrames; i++) {
    const t = Math.min(duration, currentTime + i * stepSec);
    if (t > currentTime) {
      samples.push({ time: t, opacity: config.nextOpacity / i, tint: config.nextTint });
    }
  }
  return samples;
}
