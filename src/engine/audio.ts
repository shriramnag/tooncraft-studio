import type { AudioClip, AudioMixerState, AudioTrackRole, SfxPresetId } from '../types/studio';

export function resolveClipTrackRole(clip: Pick<AudioClip, 'sourceKind' | 'trackRole'>): AudioTrackRole {
  if (clip.trackRole) return clip.trackRole;
  if (clip.sourceKind === 'sfx') return 'sfx';
  if (clip.sourceKind === 'recording') return 'voice';
  return 'bgm';
}

export function resolveEffectiveClipGain(
  clip: Pick<AudioClip, 'sourceKind' | 'trackRole' | 'volume' | 'muted'>,
  mixer?: AudioMixerState,
): number {
  if (clip.muted || clip.volume <= 0) return 0;
  if (!mixer) return Math.max(0, Math.min(1, clip.volume));
  const role = resolveClipTrackRole(clip);
  if (mixer.soloTrack && mixer.soloTrack !== role) return 0;
  const muted =
    role === 'voice'
      ? mixer.voiceMuted
      : role === 'bgm'
        ? mixer.bgmMuted
        : mixer.sfxMuted;
  if (muted) return 0;
  const channelGain =
    role === 'voice' ? mixer.voiceVol : role === 'bgm' ? mixer.bgmVol : mixer.sfxVol;
  return Math.max(0, Math.min(1, clip.volume * Math.max(0, Math.min(1, channelGain))));
}

/**
 * Plays a synthesized sound effect on the given AudioContext and destination node.
 */
export function playSynthSfx(
  ctx: AudioContext,
  destination: AudioNode,
  preset: SfxPresetId,
  when = ctx.currentTime,
  volume = 0.7,
): void {
  const master = ctx.createGain();
  master.gain.setValueAtTime(Math.max(0, Math.min(1, volume)), when);
  master.connect(destination);

  switch (preset) {
    case 'pop': {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(280, when);
      osc.frequency.exponentialRampToValueAtTime(760, when + 0.09);
      osc.frequency.exponentialRampToValueAtTime(140, when + 0.25);
      g.gain.setValueAtTime(0.001, when);
      g.gain.exponentialRampToValueAtTime(0.8, when + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, when + 0.28);
      osc.connect(g).connect(master);
      osc.start(when);
      osc.stop(when + 0.3);
      break;
    }
    case 'whoosh': {
      const bufferSize = Math.floor(ctx.sampleRate * 0.5);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(220, when);
      filter.frequency.exponentialRampToValueAtTime(1800, when + 0.22);
      filter.frequency.exponentialRampToValueAtTime(320, when + 0.5);
      filter.Q.value = 1.6;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.01, when);
      g.gain.linearRampToValueAtTime(0.7, when + 0.16);
      g.gain.exponentialRampToValueAtTime(0.001, when + 0.5);

      noise.connect(filter).connect(g).connect(master);
      noise.start(when);
      noise.stop(when + 0.52);
      break;
    }
    case 'chime': {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const start = when + idx * 0.09;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        g.gain.setValueAtTime(0.001, start);
        g.gain.linearRampToValueAtTime(0.35, start + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, start + 0.5);
        osc.connect(g).connect(master);
        osc.start(start);
        osc.stop(start + 0.52);
      });
      break;
    }
    case 'boing': {
      const osc = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const g = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(190, when);
      osc.frequency.exponentialRampToValueAtTime(420, when + 0.45);

      lfo.frequency.setValueAtTime(18, when);
      lfoGain.gain.setValueAtTime(48, when);
      lfo.connect(lfoGain).connect(osc.frequency);

      g.gain.setValueAtTime(0.001, when);
      g.gain.linearRampToValueAtTime(0.7, when + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, when + 0.6);

      osc.connect(g).connect(master);
      osc.start(when);
      lfo.start(when);
      osc.stop(when + 0.62);
      lfo.stop(when + 0.62);
      break;
    }
    case 'evil-laugh': {
      const pitches = [340, 290, 250, 210, 175];
      pitches.forEach((freq, idx) => {
        const start = when + idx * 0.16;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq * 1.15, start);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.78, start + 0.13);
        g.gain.setValueAtTime(0.001, start);
        g.gain.linearRampToValueAtTime(0.45, start + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, start + 0.14);
        osc.connect(g).connect(master);
        osc.start(start);
        osc.stop(start + 0.15);
      });
      break;
    }
    case 'creak': {
      const osc = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modGain = ctx.createGain();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(120, when);
      osc.frequency.linearRampToValueAtTime(85, when + 0.9);
      mod.frequency.setValueAtTime(24, when);
      modGain.gain.setValueAtTime(35, when);
      mod.connect(modGain).connect(osc.frequency);
      g.gain.setValueAtTime(0.001, when);
      g.gain.linearRampToValueAtTime(0.42, when + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, when + 0.95);
      osc.connect(g).connect(master);
      osc.start(when);
      mod.start(when);
      osc.stop(when + 0.96);
      mod.stop(when + 0.96);
      break;
    }
    case 'thunder': {
      const bufferSize = Math.floor(ctx.sampleRate * 1.4);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.4);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(420, when);
      filter.frequency.exponentialRampToValueAtTime(75, when + 1.3);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.01, when);
      g.gain.linearRampToValueAtTime(0.9, when + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, when + 1.38);
      noise.connect(filter).connect(g).connect(master);
      noise.start(when);
      noise.stop(when + 1.4);
      break;
    }
    case 'temple-bell': {
      const partials = [
        { freq: 440, gain: 0.55, dur: 1.4 },
        { freq: 880, gain: 0.3, dur: 1.1 },
        { freq: 1318.5, gain: 0.18, dur: 0.85 },
      ];
      partials.forEach((p) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(p.freq, when);
        g.gain.setValueAtTime(0.001, when);
        g.gain.linearRampToValueAtTime(p.gain, when + 0.015);
        g.gain.exponentialRampToValueAtTime(0.001, when + p.dur);
        osc.connect(g).connect(master);
        osc.start(when);
        osc.stop(when + p.dur + 0.02);
      });
      break;
    }
    case 'shankh': {
      const osc = ctx.createOscillator();
      const harm = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      harm.type = 'sine';
      osc.frequency.setValueAtTime(246.94, when);
      osc.frequency.linearRampToValueAtTime(261.63, when + 0.25);
      osc.frequency.setValueAtTime(261.63, when + 0.25);
      harm.frequency.setValueAtTime(523.25, when);
      g.gain.setValueAtTime(0.001, when);
      g.gain.linearRampToValueAtTime(0.55, when + 0.18);
      g.gain.linearRampToValueAtTime(0.45, when + 1.0);
      g.gain.exponentialRampToValueAtTime(0.001, when + 1.45);
      osc.connect(g).connect(master);
      harm.connect(g);
      osc.start(when);
      harm.start(when);
      osc.stop(when + 1.48);
      harm.stop(when + 1.48);
      break;
    }
  }
}

export async function decodeDataUrlAudio(
  ctx: AudioContext,
  dataUrl: string,
): Promise<AudioBuffer> {
  const resp = await fetch(dataUrl);
  const arr = await resp.arrayBuffer();
  return ctx.decodeAudioData(arr);
}

export function previewAudioClip(clip: AudioClip): () => void {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return () => {};
  const ctx = new AudioCtx();

  if (clip.sourceKind === 'sfx' && clip.sfxPreset) {
    playSynthSfx(ctx, ctx.destination, clip.sfxPreset, ctx.currentTime + 0.02, clip.volume);
    const timer = window.setTimeout(() => {
      void ctx.close();
    }, Math.ceil((clip.duration + 0.4) * 1000));
    return () => {
      window.clearTimeout(timer);
      void ctx.close();
    };
  }

  if (clip.dataUrl) {
    const audio = new Audio(clip.dataUrl);
    audio.volume = clip.muted ? 0 : Math.max(0, Math.min(1, clip.volume));
    void audio.play().catch(() => {});
    return () => {
      audio.pause();
      audio.currentTime = 0;
      void ctx.close();
    };
  }

  void ctx.close();
  return () => {};
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error('Could not read audio blob'));
    reader.readAsDataURL(blob);
  });
}

export function getAudioDurationFromDataUrl(dataUrl: string): Promise<number> {
  return new Promise((resolve) => {
    const audio = new Audio(dataUrl);
    const done = () => {
      const dur = Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : 2;
      resolve(Math.min(60, Math.round(dur * 10) / 10));
    };
    audio.addEventListener('loadedmetadata', done, { once: true });
    audio.addEventListener('error', () => resolve(2), { once: true });
  });
}
