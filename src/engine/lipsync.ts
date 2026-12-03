import type { AudioClip, VisemeShape } from '../types/studio';
import { clamp } from './animation';

export const LIPSYNC_FPS = 30;

export interface LipSyncAnalysis {
  mouthEnvelope: number[];
  visemeEnvelope: VisemeShape[];
}

export interface MouthSample {
  openness: number;
  viseme: VisemeShape;
}

/**
 * Computes both 0..1 amplitude envelope and spectral viseme shapes (A/E/I/O/U/M/rest)
 * from raw PCM samples at LIPSYNC_FPS.
 */
export function analyzeSamplesForLipSync(
  samples: Float32Array,
  sampleRate: number,
  fps = LIPSYNC_FPS,
): LipSyncAnalysis {
  if (samples.length === 0 || sampleRate <= 0) {
    return { mouthEnvelope: [], visemeEnvelope: [] };
  }
  const step = Math.max(1, Math.floor(sampleRate / fps));
  const rawRms: number[] = [];
  const rawZcr: number[] = [];
  let peak = 0;

  for (let i = 0; i < samples.length; i += step) {
    let sumSq = 0;
    let crossings = 0;
    const end = Math.min(samples.length, i + step);
    const count = Math.max(1, end - i);
    let prev = samples[i];
    for (let j = i; j < end; j++) {
      const v = samples[j];
      sumSq += v * v;
      if ((v >= 0 && prev < 0) || (v < 0 && prev >= 0)) {
        crossings += 1;
      }
      prev = v;
    }
    const rms = Math.sqrt(sumSq / count);
    if (rms > peak) peak = rms;
    rawRms.push(rms);
    rawZcr.push(crossings / count);
  }

  if (peak < 0.005) {
    return {
      mouthEnvelope: rawRms.map(() => 0),
      visemeEnvelope: rawRms.map(() => 'rest'),
    };
  }

  const normFactor = 1 / Math.max(0.05, peak * 0.85);
  const mouthEnvelope: number[] = [];
  const visemeEnvelope: VisemeShape[] = [];

  for (let i = 0; i < rawRms.length; i++) {
    const scaled = rawRms[i] * normFactor;
    if (scaled < 0.08) {
      mouthEnvelope.push(0);
      visemeEnvelope.push('rest');
      continue;
    }

    const open = Math.round(clamp(scaled, 0, 1) * 100) / 100;
    const zcr = rawZcr[i];
    mouthEnvelope.push(open);

    if (open < 0.18) {
      visemeEnvelope.push('M');
    } else if (zcr > 0.24) {
      visemeEnvelope.push(open > 0.55 ? 'E' : 'I');
    } else if (zcr < 0.08) {
      visemeEnvelope.push(open > 0.5 ? 'O' : 'U');
    } else {
      visemeEnvelope.push(open > 0.45 ? 'A' : 'E');
    }
  }

  return { mouthEnvelope, visemeEnvelope };
}

export function computeEnvelopeFromSamples(
  samples: Float32Array,
  sampleRate: number,
  fps = LIPSYNC_FPS,
): number[] {
  return analyzeSamplesForLipSync(samples, sampleRate, fps).mouthEnvelope;
}

/**
 * Decodes a dataUrl audio clip and extracts both amplitude and viseme envelopes.
 */
export async function extractLipSyncData(dataUrl: string): Promise<LipSyncAnalysis> {
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return { mouthEnvelope: [], visemeEnvelope: [] };

  const ctx = new AudioCtx();
  try {
    const resp = await fetch(dataUrl);
    const arr = await resp.arrayBuffer();
    const audioBuffer = await ctx.decodeAudioData(arr);
    const channel = audioBuffer.getChannelData(0);
    return analyzeSamplesForLipSync(channel, audioBuffer.sampleRate, LIPSYNC_FPS);
  } catch {
    return { mouthEnvelope: [], visemeEnvelope: [] };
  } finally {
    void ctx.close();
  }
}

export async function extractLipSyncEnvelope(dataUrl: string): Promise<number[]> {
  const { mouthEnvelope } = await extractLipSyncData(dataUrl);
  return mouthEnvelope;
}

/**
 * Samples mouth openness (0..1) and viseme shape at a given scene timestamp.
 */
export function sampleMouthState(
  audioClips: AudioClip[],
  sceneId: string,
  sceneTime: number,
  globalOffset: number,
  linkedAudioClipId?: string | null,
): MouthSample | null {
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

  let bestOpen = 0;
  let bestViseme: VisemeShape = 'rest';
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
      if (val >= bestOpen) {
        bestOpen = val;
        bestViseme =
          clip.visemeEnvelope?.[idx] ?? (val >= 0.45 ? 'A' : val >= 0.15 ? 'O' : 'rest');
      }
    }
  }

  return matchedWindow ? { openness: bestOpen, viseme: bestViseme } : { openness: 0, viseme: 'rest' };
}

export function sampleMouthOpenness(
  audioClips: AudioClip[],
  sceneId: string,
  sceneTime: number,
  globalOffset: number,
  linkedAudioClipId?: string | null,
): number | null {
  const res = sampleMouthState(audioClips, sceneId, sceneTime, globalOffset, linkedAudioClipId);
  return res ? res.openness : null;
}
