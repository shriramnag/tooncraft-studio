export interface OfflineSfxItem {
  id: string;
  label: string;
  category: 'transition' | 'impact' | 'horror' | 'ui';
  url: string;
  durationHint: number;
}

export const OFFLINE_SFX_CATALOG: OfflineSfxItem[] = [
  { id: 'whoosh', label: 'Whoosh', category: 'transition', url: '/assets/sfx/whoosh.mp3', durationHint: 0.6 },
  { id: 'whoosh-cinematic', label: 'Whoosh Cinematic', category: 'transition', url: '/assets/sfx/whoosh-cinematic.mp3', durationHint: 1.8 },
  { id: 'impact-bass-1', label: 'Impact Bass', category: 'impact', url: '/assets/sfx/impact-bass-1.mp3', durationHint: 1.2 },
  { id: 'glitch-1', label: 'Glitch', category: 'horror', url: '/assets/sfx/glitch-1.mp3', durationHint: 0.9 },
  { id: 'riser', label: 'Riser', category: 'horror', url: '/assets/sfx/riser.mp3', durationHint: 3.2 },
  { id: 'sparkle', label: 'Sparkle', category: 'ui', url: '/assets/sfx/sparkle.mp3', durationHint: 1.1 },
  { id: 'chime', label: 'Chime', category: 'ui', url: '/assets/sfx/chime.mp3', durationHint: 0.9 },
  { id: 'pop', label: 'Pop', category: 'ui', url: '/assets/sfx/pop.mp3', durationHint: 0.4 },
  { id: 'click', label: 'Click', category: 'ui', url: '/assets/sfx/click.mp3', durationHint: 0.2 },
];

export async function playOfflineSfx(url: string, volume = 0.8): Promise<HTMLAudioElement | null> {
  try {
    const audio = new Audio(url);
    audio.volume = Math.max(0, Math.min(1, volume));
    await audio.play();
    return audio;
  } catch {
    return null;
  }
}
