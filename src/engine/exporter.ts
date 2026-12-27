import type { ExportFormatId, ExportPresetId, Scene, StudioProject } from '../types/studio';
import {
  getCanvasDimensions,
  getProjectTotalDuration,
  resolveSceneAtGlobalTime,
} from './animation';
import { decodeDataUrlAudio, playSynthSfx, resolveEffectiveClipGain } from './audio';
import { renderSceneToCanvas } from './renderer';
import { getExportDimensionsForPreset } from './studioPro';

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function exportProjectJsonFile(project: StudioProject): void {
  const safeName = project.title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'tooncraft-project';
  const blob = new Blob([JSON.stringify(project, null, 2)], {
    type: 'application/json',
  });
  triggerBlobDownload(blob, `${safeName}.tooncraft.json`);
}

export function exportSceneSnapshotPng(
  scene: Scene,
  aspectRatio: StudioProject['aspectRatio'],
  time: number,
  filename = 'tooncraft-frame.png',
): Promise<void> {
  return new Promise((resolve, reject) => {
    const { width, height } = getCanvasDimensions(aspectRatio);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      reject(new Error('Canvas 2D context unavailable'));
      return;
    }
    renderSceneToCanvas(ctx, scene, width, height, {
      time,
      isPlaying: false,
      showSelection: false,
    });
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('Could not encode PNG snapshot'));
        return;
      }
      triggerBlobDownload(blob, filename);
      resolve();
    }, 'image/png');
  });
}

function pickBestVideoMimeType(format: ExportFormatId = 'webm'): string | undefined {
  if (typeof MediaRecorder === 'undefined') return undefined;
  const mp4Candidates = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1',
    'video/mp4',
  ];
  const webmCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
  ];
  const ordered = format === 'mp4' ? [...mp4Candidates, ...webmCandidates] : webmCandidates;
  return ordered.find((mime) => MediaRecorder.isTypeSupported(mime));
}

export interface VideoExportOptions {
  presetId?: ExportPresetId;
  format?: ExportFormatId;
}

export interface VideoExportResult {
  blob: Blob;
  mimeType: string;
  duration: number;
  width: number;
  height: number;
  fileExt: 'mp4' | 'webm';
}

export async function exportProjectWebmVideo(
  project: StudioProject,
  onProgress: (percent: number) => void,
  signal?: AbortSignal,
  options?: VideoExportOptions,
): Promise<VideoExportResult> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('MediaRecorder is not supported in this browser.');
  }
  const presetId: ExportPresetId = options?.presetId ?? '1080p-hd';
  const format: ExportFormatId = options?.format ?? 'webm';
  const hd = getExportDimensionsForPreset(project.aspectRatio, presetId);
  const canvas = document.createElement('canvas');
  canvas.width = hd.width;
  canvas.height = hd.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context unavailable.');
  }
  const renderExportFrame = (targetScene: Scene, localTime: number, sceneGlobalOffset: number) => {
    ctx.save();
    ctx.scale(hd.renderScale, hd.renderScale);
    renderSceneToCanvas(ctx, targetScene, hd.logicalWidth, hd.logicalHeight, {
      time: localTime,
      isPlaying: true,
      showSelection: false,
      audioClips: project.audioClips,
      sceneGlobalOffset,
    });
    ctx.restore();
  };

  const totalDuration = Math.max(0.5, getProjectTotalDuration(project.scenes));
  const fps = Math.max(15, Math.min(30, project.fps || 30));

  const stream = canvas.captureStream(fps);
  let audioCtx: AudioContext | null = null;
  const activeAudioSources: AudioBufferSourceNode[] = [];

  // Mix active audio tracks when AudioContext + MediaStreamDestination exist
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const activeClips = project.audioClips.filter(
    (c) => resolveEffectiveClipGain(c, project.audioMixer) > 0,
  );

  if (AudioCtx && activeClips.length > 0) {
    try {
      audioCtx = new AudioCtx();
      const dest = audioCtx.createMediaStreamDestination();
      const sceneStartOffsets = new Map<string, number>();
      let offset = 0;
      for (const s of project.scenes) {
        sceneStartOffsets.set(s.id, offset);
        offset += Math.max(0.5, s.duration);
      }

      const now = audioCtx.currentTime + 0.05;
      for (const clip of activeClips) {
        const gainVal = resolveEffectiveClipGain(clip, project.audioMixer);
        if (gainVal <= 0) continue;
        const baseOffset = clip.sceneId ? (sceneStartOffsets.get(clip.sceneId) ?? 0) : 0;
        const when = now + baseOffset + Math.max(0, clip.startTime);
        if (clip.sourceKind === 'sfx' && clip.sfxPreset) {
          playSynthSfx(audioCtx, dest, clip.sfxPreset, when, gainVal);
        } else if (clip.dataUrl) {
          try {
            const buf = await decodeDataUrlAudio(audioCtx, clip.dataUrl);
            const src = audioCtx.createBufferSource();
            src.buffer = buf;
            const gain = audioCtx.createGain();
            gain.gain.value = gainVal;
            src.connect(gain).connect(dest);
            src.start(when);
            activeAudioSources.push(src);
          } catch {
            // Skip undecodable clip without aborting video export
          }
        }
      }

      for (const track of dest.stream.getAudioTracks()) {
        stream.addTrack(track);
      }
    } catch {
      // Proceed with video-only export if audio graph cannot initialize
    }
  }

  const mimeType = pickBestVideoMimeType(format);
  const recorder = mimeType
    ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: hd.videoBitsPerSecond })
    : new MediaRecorder(stream);

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  return new Promise<VideoExportResult>((resolve, reject) => {
    let rafId = 0;
    let settled = false;

    const cleanup = () => {
      if (rafId) cancelAnimationFrame(rafId);
      for (const src of activeAudioSources) {
        try {
          src.stop();
        } catch {
          // ignore
        }
      }
      if (audioCtx) {
        void audioCtx.close();
        audioCtx = null;
      }
      stream.getTracks().forEach((t) => t.stop());
    };

    const handleAbort = () => {
      if (settled) return;
      settled = true;
      try {
        if (recorder.state !== 'inactive') recorder.stop();
      } catch {
        // ignore
      }
      cleanup();
      reject(new Error('Export cancelled'));
    };

    if (signal) {
      if (signal.aborted) {
        handleAbort();
        return;
      }
      signal.addEventListener('abort', handleAbort, { once: true });
    }

    recorder.onerror = () => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Video recording failed during export.'));
    };

    recorder.onstop = () => {
      if (settled) return;
      settled = true;
      cleanup();
      const finalMime = recorder.mimeType || mimeType || 'video/webm';
      const blob = new Blob(chunks, { type: finalMime });
      onProgress(100);
      resolve({
        blob,
        mimeType: finalMime,
        duration: totalDuration,
        width: hd.width,
        height: hd.height,
        fileExt: finalMime.includes('mp4') ? 'mp4' : 'webm',
      });
    };

    // Draw initial frame before starting recorder at native 1080p HD resolution
    const firstFrame = resolveSceneAtGlobalTime(project.scenes, 0);
    if (firstFrame) {
      renderExportFrame(firstFrame.scene, firstFrame.localTime, 0);
    }

    recorder.start(200);
    const startPerf = performance.now();

    const getSceneOffset = (idx: number) => {
      let off = 0;
      for (let i = 0; i < idx; i++) off += Math.max(0.5, project.scenes[i].duration);
      return off;
    };

    const step = (now: number) => {
      if (settled) return;
      const elapsedSec = (now - startPerf) / 1000;
      if (elapsedSec >= totalDuration) {
        const lastFrame = resolveSceneAtGlobalTime(project.scenes, totalDuration);
        if (lastFrame) {
          renderExportFrame(
            lastFrame.scene,
            lastFrame.localTime,
            getSceneOffset(lastFrame.sceneIndex),
          );
        }
        onProgress(99);
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
        return;
      }

      const resolved = resolveSceneAtGlobalTime(project.scenes, elapsedSec);
      if (resolved) {
        renderExportFrame(
          resolved.scene,
          resolved.localTime,
          getSceneOffset(resolved.sceneIndex),
        );
      }
      onProgress(Math.min(98, Math.round((elapsedSec / totalDuration) * 100)));
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
  });
}
