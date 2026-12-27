/**
 * 100% Offline Web Audio API Voice Changer & Horror Ghost Echo.
 * Presets: normal, kid, elder, monster, ghost-echo.
 */
export type VoiceFilterPreset = 'normal' | 'kid' | 'elder' | 'monster' | 'ghost-echo';

export interface VoiceFilterOption {
  id: VoiceFilterPreset;
  label: string;
  playbackRate: number;
  lowpassHz?: number;
  highpassHz?: number;
  echoDelaySec?: number;
  echoFeedback?: number;
}

export const VOICE_FILTER_PRESETS: VoiceFilterOption[] = [
  { id: 'normal', label: 'Normal (सामान्य)', playbackRate: 1.0 },
  { id: 'kid', label: 'Kid (बच्चा)', playbackRate: 1.32, highpassHz: 260 },
  { id: 'elder', label: 'Elder (बूढ़ा)', playbackRate: 0.86, lowpassHz: 2200 },
  { id: 'monster', label: 'Monster (राक्षस)', playbackRate: 0.68, lowpassHz: 1100 },
  { id: 'ghost-echo', label: 'Ghost Echo (भूत ईको)', playbackRate: 0.78, lowpassHz: 1600, echoDelaySec: 0.28, echoFeedback: 0.45 },
];

export async function previewWithVoiceFilter(
  url: string,
  presetId: VoiceFilterPreset,
  volume = 0.9,
): Promise<() => void> {
  const preset = VOICE_FILTER_PRESETS.find((p) => p.id === presetId) ?? VOICE_FILTER_PRESETS[0];
  const audio = new Audio(url);
  audio.crossOrigin = 'anonymous';
  audio.playbackRate = preset.playbackRate;
  audio.volume = Math.max(0, Math.min(1, volume));

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

  if (!AudioCtx || preset.id === 'normal') {
    void audio.play();
    return () => {
      audio.pause();
      audio.currentTime = 0;
    };
  }

  const ctx = new AudioCtx();
  const src = ctx.createMediaElementSource(audio);
  let node: AudioNode = src;

  if (preset.lowpassHz) {
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = preset.lowpassHz;
    node.connect(lp);
    node = lp;
  }
  if (preset.highpassHz) {
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = preset.highpassHz;
    node.connect(hp);
    node = hp;
  }
  node.connect(ctx.destination);

  if (preset.echoDelaySec && preset.echoFeedback) {
    const delay = ctx.createDelay(1.0);
    delay.delayTime.value = preset.echoDelaySec;
    const fb = ctx.createGain();
    fb.gain.value = preset.echoFeedback;
    node.connect(delay);
    delay.connect(fb);
    fb.connect(delay);
    delay.connect(ctx.destination);
  }

  void audio.play();
  return () => {
    audio.pause();
    audio.currentTime = 0;
    void ctx.close();
  };
}
