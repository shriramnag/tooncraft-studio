/**
 * 100% Offline Real-time Lip-Sync Analyser using Web Audio API (AnalyserNode).
 * Maps volume + frequency bands directly to existing ToonCraft mouth SVG assets:
 * mouth_Neutral, mouth_A, mouth_E, mouth_I, mouth_O, mouth_U.
 */
export type MouthSvgId =
  | 'mouth_Neutral'
  | 'mouth_A'
  | 'mouth_E'
  | 'mouth_I'
  | 'mouth_O'
  | 'mouth_U';

export function getMouthSvgPath(mouth: MouthSvgId): string {
  return `/assets/tooncraft_studio/characters/parts/mouths/${mouth}.svg`;
}

export class OfflineLipSyncAnalyser {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private data: Uint8Array<ArrayBuffer> | null = null;
  private rafId: number | null = null;
  private source: MediaElementAudioSourceNode | null = null;

  attachToAudioElement(
    audio: HTMLAudioElement,
    onMouthChange: (mouth: MouthSvgId, energy: number) => void,
  ): void {
    this.stop();
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.65;
    this.source = this.ctx.createMediaElementSource(audio);
    this.source.connect(this.analyser);
    this.analyser.connect(this.ctx.destination);
    this.data = new Uint8Array(new ArrayBuffer(this.analyser.frequencyBinCount));

    const tick = () => {
      if (!this.analyser || !this.data) return;
      this.analyser.getByteFrequencyData(this.data);

      let low = 0;
      let mid = 0;
      let high = 0;
      const len = this.data.length;
      for (let i = 0; i < len; i++) {
        const v = this.data[i] / 255;
        if (i < len * 0.2) low += v;
        else if (i < len * 0.55) mid += v;
        else high += v;
      }
      low /= Math.max(1, Math.floor(len * 0.2));
      mid /= Math.max(1, Math.floor(len * 0.35));
      high /= Math.max(1, Math.floor(len * 0.45));

      const energy = Math.min(1, low * 0.45 + mid * 0.4 + high * 0.15);
      let mouth: MouthSvgId = 'mouth_Neutral';

      if (energy >= 0.08) {
        if (low > 0.55 && high < 0.25) mouth = 'mouth_O';
        else if (low > 0.35 && mid < 0.25) mouth = 'mouth_U';
        else if (mid > 0.5 && energy > 0.45) mouth = 'mouth_A';
        else if (high > 0.32) mouth = 'mouth_I';
        else mouth = 'mouth_E';
      }

      onMouthChange(mouth, energy);
      this.rafId = requestAnimationFrame(tick);
    };

    this.rafId = requestAnimationFrame(tick);
  }

  stop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.source) {
      try { this.source.disconnect(); } catch { /* ignore */ }
      this.source = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.analyser = null;
    this.data = null;
  }
}
