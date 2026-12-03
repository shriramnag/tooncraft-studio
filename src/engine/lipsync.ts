import type { AudioClip } from '../types/studio';
import { clamp } from './animation';

export const LIPSYNC_FPS = 30;

/**
 * Computes a normalized 0..1 amplitude envelope at LIPSYNC_FPS from raw PCM samples.
 */
export function computeEnvelopeFromSamples(
  samples: Float32Array,
  sampleRate: number,
  fps = LIPSYNC_FPS,
): number[] {
  if (samples.length === 0 || sampleRate <= 0) return [];
  const step = Math.max(1, Math.floor(sampleRate / fps));
  const rawValues: number[] = [];
  let peak = 0;

  for (let i = 0; i < samples.length; i += step) {
    let sumSq = 0;
    const end = Math.min(samples.length, i + step);
    const count = end - i;
    for (let j = i; j < end; j++) {
      const v = samples[j];
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, count));
    if (rms > peak) peak = rms;
    rawValues.push(rms);
  }

  if (peak < 0.005) {
    return rawValues.map(() => 0);
  }

  // Normalize with soft noise gate so quiet background hiss keeps mouth closed
  const normFactor = 1 / Math.max(0.05, peak * 0.85);
  return rawValues.map((rms) => {
    const scaled = rms * normFactor;
    if (scaled < 0.08) return 0;
    return Math.round(clamp(scaled, 0, 1) * 100) / 100;
  });
}

/**
 * Decodes a dataUrl audio clip in the browser and extracts a 30fps amplitude envelope.
 */
export async function extractLipSyncEnvelope(dataUrl: string): Promise<number[]> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return [];

  const ctx = new AudioCtx();
  try {
    const resp = await fetch(dataUrl);
    const arr = await resp.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arr);
    const channel = audioBuffer.getChannelData(0);
    return computeEnvelopeFromSamples(channel, audioBuffer.sampleRate, LIPSYNC_FPS);
  } catch {
    return [];
  } finally {
    void ctx.close();
  }
}

/**
 * Samples the mouth openness (0..1) for a character at a given scene timestamp.
 */
export function sampleMouthOpenness(
  audioClips: AudioClip[],
  sceneId: string,
  sceneTime: number,
  globalOffset: number,
  linkedAudioClipId?: string | null,
): number | null {
  if (linkedAudioClipId === 'none') return null;
  const candidates = audioClips.filter((clip) => {
    if (clip.muted || clip.volume <= 0) return false;
    if (!clip.mouthEnvelope || clip.mouthEnvelope.length === 0) return false;
    if (linkedAudioClipId && linkedAudioClipId !== 'auto') {
      return clip.id === linkedAudioClipId;
    }
    return clip.sceneId === null || clip.sceneId === sceneId;
  });

  if (candidates.length === 0) return null;

  let maxOpen = 0;
  let matchedWindow = false;
  const globalTime = globalOffset + sceneTime;

  for (const clip of candidates) {
    const clipStart = clip.sceneId === null ? clip.startTime : globalOffset + clip.startTime;
    const relTime = globalTime - clipStart;
    if (relTime >= 0 && relTime <= clip.duration) {
      matchedWindow = true;
      const idx = Math.min(
        clip.mouthEnvelope!.length - 1,
        Math.max(0, Math.floor(relTime * LIPSYNC_FPS)),
      );
      const val = clip.mouthEnvelope![idx] ?? 0;
      if (val > maxOpen) maxOpen = val;
    }
  }

  return matchedWindow ? maxOpen : 0;
}
