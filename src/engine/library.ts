import type {
  BackgroundPresetId,
  CharacterLayer,
  CharacterPresetId,
  ImageLayer,
  PropLayer,
  PropPresetId,
  Scene,
  SfxPresetId,
  StickerLayer,
  StickerPresetId,
  StudioProject,
  TextLayer,
  WeatherEffectId,
} from '../types/studio';

let uidCounter = 1;
export function makeId(prefix = 'id'): string {
  uidCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${uidCounter.toString(36)}`;
}

export interface CharacterCatalogItem {
  id: CharacterPresetId;
  name: string;
  primaryColor: string;
  secondaryColor: string;
  tagline: string;
}

export const CHARACTER_CATALOG: CharacterCatalogItem[] = [
  {
    id: 'kisan',
    name: 'Ramu Kaka',
    primaryColor: '#7c2d12',
    secondaryColor: '#dc2626',
    tagline: 'Village elder',
  },
  {
    id: 'meera',
    name: 'Meera',
    primaryColor: '#ec4899',
    secondaryColor: '#facc15',
    tagline: 'Village storyteller',
  },
  {
    id: 'dog',
    name: 'Sheru Dog',
    primaryColor: '#f8fafc',
    secondaryColor: '#cbd5e1',
    tagline: 'Animated puppy',
  },
  {
    id: 'hero',
    name: 'Aarav',
    primaryColor: '#3b82f6',
    secondaryColor: '#f59e0b',
    tagline: 'Cheerful creator',
  },
  {
    id: 'robo',
    name: 'BitBot',
    primaryColor: '#06b6d4',
    secondaryColor: '#6366f1',
    tagline: 'Friendly bot',
  },
  {
    id: 'cat',
    name: 'Mimi Cat',
    primaryColor: '#f97316',
    secondaryColor: '#fef3c7',
    tagline: 'Playful kitty',
  },
  {
    id: 'sage',
    name: 'GuruJi',
    primaryColor: '#10b981',
    secondaryColor: '#fbbf24',
    tagline: 'Wise storyteller',
  },
];

export const PROP_CATALOG: Array<{
  id: PropPresetId;
  name: string;
  defaultTint: string;
}> = [
  { id: 'bicycle', name: 'Bicycle', defaultTint: '#0284c7' },
  { id: 'auto', name: 'Auto Rickshaw', defaultTint: '#facc15' },
  { id: 'car', name: 'Cartoon Car', defaultTint: '#ec4899' },
  { id: 'bird', name: 'Flying Bird', defaultTint: '#38bdf8' },
  { id: 'campfire', name: 'Campfire', defaultTint: '#f97316' },
  { id: 'palm-tree', name: 'Palm Tree', defaultTint: '#16a34a' },
  { id: 'tree', name: 'Banyan Tree', defaultTint: '#22c55e' },
  { id: 'house', name: 'Village Hut', defaultTint: '#ea580c' },
  { id: 'sun', name: 'Sun', defaultTint: '#facc15' },
  { id: 'cloud', name: 'Cloud', defaultTint: '#f8fafc' },
  { id: 'mic', name: 'Studio Mic', defaultTint: '#a855f7' },
  { id: 'book', name: 'Story Book', defaultTint: '#38bdf8' },
  { id: 'star', name: 'Gold Star', defaultTint: '#fbbf24' },
];

export const STICKER_CATALOG: Array<{
  id: StickerPresetId;
  label: string;
  accentColor: string;
}> = [
  { id: 'wow', label: 'WOW!', accentColor: '#facc15' },
  { id: 'boom', label: 'POW!', accentColor: '#ef4444' },
  { id: 'heart', label: 'LOVE', accentColor: '#ec4899' },
  { id: 'sparkle', label: 'MAGIC', accentColor: '#a855f7' },
  { id: 'music', label: 'BEAT', accentColor: '#06b6d4' },
  { id: 'bolt', label: 'ZAP!', accentColor: '#f59e0b' },
];

export const BACKGROUND_CATALOG: Array<{
  id: BackgroundPresetId;
  name: string;
  previewGradient: string;
}> = [
  {
    id: 'village-chaupal',
    name: 'Gaon Chaupal',
    previewGradient: 'linear-gradient(180deg, #60a5fa 0%, #bbf7d0 55%, #f59e0b 80%, #d97706 100%)',
  },
  {
    id: 'city-street',
    name: 'City Street',
    previewGradient: 'linear-gradient(180deg, #38bdf8 0%, #94a3b8 65%, #334155 65%, #1e293b 100%)',
  },
  {
    id: 'jungle-river',
    name: 'Jungle River',
    previewGradient: 'linear-gradient(180deg, #16a34a 0%, #22c55e 55%, #0ea5e9 75%, #0369a1 100%)',
  },
  {
    id: 'sunny-park',
    name: 'Sunny Park',
    previewGradient: 'linear-gradient(180deg, #38bdf8 0%, #bae6fd 65%, #4ade80 65%, #16a34a 100%)',
  },
  {
    id: 'night-city',
    name: 'Night City',
    previewGradient: 'linear-gradient(180deg, #0f172a 0%, #1e1b4b 70%, #334155 100%)',
  },
  {
    id: 'classroom',
    name: 'Classroom',
    previewGradient: 'linear-gradient(180deg, #fef3c7 0%, #fde68a 65%, #b45309 65%, #78350f 100%)',
  },
  {
    id: 'sunset-desert',
    name: 'Sunset Dunes',
    previewGradient: 'linear-gradient(180deg, #7c3aed 0%, #f97316 55%, #f59e0b 100%)',
  },
  {
    id: 'studio-stage',
    name: 'Studio Stage',
    previewGradient: 'linear-gradient(180deg, #1e293b 0%, #0f172a 75%, #334155 100%)',
  },
  {
    id: 'solid',
    name: 'Custom Color',
    previewGradient: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)',
  },
];

export const WEATHER_CATALOG: Array<{ id: WeatherEffectId; name: string }> = [
  { id: 'none', name: 'None' },
  { id: 'rain', name: 'Rain' },
  { id: 'snow', name: 'Snow' },
  { id: 'petals', name: 'Flower Petals' },
  { id: 'fireflies', name: 'Fireflies' },
];

export const SFX_CATALOG: Array<{
  id: SfxPresetId;
  name: string;
  duration: number;
}> = [
  { id: 'pop', name: 'Bubble Pop', duration: 0.35 },
  { id: 'whoosh', name: 'Whoosh', duration: 0.55 },
  { id: 'chime', name: 'Magic Chime', duration: 0.85 },
  { id: 'boing', name: 'Cartoon Boing', duration: 0.65 },
];

export function createCharacterLayer(
  preset: CharacterCatalogItem,
  x = 640,
  y = 430,
): CharacterLayer {
  return {
    id: makeId('char'),
    name: preset.name,
    kind: 'character',
    visible: true,
    locked: false,
    flipX: false,
    presetId: preset.id,
    primaryColor: preset.primaryColor,
    secondaryColor: preset.secondaryColor,
    expression: 'happy',
    pose: 'idle',
    angle: 'front',
    animateTalk: true,
    linkedAudioClipId: 'auto',
    baseTransform: {
      x,
      y,
      scale: 1,
      rotation: 0,
      opacity: 1,
    },
    keyframes: [],
  };
}

export function createPropLayer(
  presetId: PropPresetId,
  name: string,
  tintColor: string,
  x = 640,
  y = 360,
): PropLayer {
  return {
    id: makeId('prop'),
    name,
    kind: 'prop',
    visible: true,
    locked: false,
    flipX: false,
    presetId,
    tintColor,
    baseTransform: { x, y, scale: 1, rotation: 0, opacity: 1 },
    keyframes: [],
  };
}

export function createTextLayer(
  text = 'Namaste! Welcome to ToonCraft!',
  x = 640,
  y = 180,
): TextLayer {
  return {
    id: makeId('text'),
    name: 'Speech Bubble',
    kind: 'text',
    visible: true,
    locked: false,
    flipX: false,
    text,
    fontSize: 32,
    fontFamily: 'system-ui, sans-serif',
    textColor: '#0f172a',
    bubbleStyle: 'speech',
    bubbleColor: '#ffffff',
    borderColor: '#0f172a',
    tailDirection: 'bottom-left',
    baseTransform: { x, y, scale: 1, rotation: 0, opacity: 1 },
    keyframes: [],
  };
}

export function createStickerLayer(
  presetId: StickerPresetId,
  label: string,
  accentColor: string,
  x = 640,
  y = 260,
): StickerLayer {
  return {
    id: makeId('sticker'),
    name: `Sticker ${label}`,
    kind: 'sticker',
    visible: true,
    locked: false,
    flipX: false,
    presetId,
    label,
    accentColor,
    baseTransform: { x, y, scale: 1, rotation: -6, opacity: 1 },
    keyframes: [],
  };
}

export function createImageLayer(
  name: string,
  src: string,
  naturalWidth: number,
  naturalHeight: number,
  x = 640,
  y = 360,
): ImageLayer {
  return {
    id: makeId('img'),
    name,
    kind: 'image',
    visible: true,
    locked: false,
    flipX: false,
    src,
    naturalWidth,
    naturalHeight,
    baseTransform: { x, y, scale: 1, rotation: 0, opacity: 1 },
    keyframes: [],
  };
}

export function createEmptyScene(index: number): Scene {
  return {
    id: makeId('scene'),
    name: `Scene ${index}`,
    duration: 5,
    background: {
      presetId: 'village-chaupal',
      solidColor: '#1e293b',
    },
    weather: 'none',
    camera: { zoom: 1, panX: 0, panY: 0 },
    layers: [],
  };
}

export function createStarterProject(): StudioProject {
  const kisan = createCharacterLayer(CHARACTER_CATALOG[0], 980, 500);
  kisan.angle = 'back';
  kisan.pose = 'idle';

  const dog = createCharacterLayer(CHARACTER_CATALOG[2], 770, 505);
  dog.pose = 'walk';
  dog.baseTransform.scale = 0.82;
  dog.keyframes = [
    { id: makeId('kf'), time: 0, x: 700, y: 505, scale: 0.82, rotation: 0, opacity: 1, easing: 'easeInOut' },
    { id: makeId('kf'), time: 3, x: 820, y: 505, scale: 0.82, rotation: 0, opacity: 1, easing: 'easeInOut' },
  ];

  const meera = createCharacterLayer(CHARACTER_CATALOG[1], 440, 480);
  meera.pose = 'wave';
  meera.expression = 'talking';

  const bike = createPropLayer('bicycle', 'Bicycle', '#0284c7', 310, 465);
  bike.baseTransform.scale = 0.85;

  const bird = createPropLayer('bird', 'Flying Bird', '#38bdf8', 220, 140);
  bird.keyframes = [
    { id: makeId('kf'), time: 0, x: 140, y: 150, scale: 0.8, rotation: 0, opacity: 1, easing: 'linear' },
    { id: makeId('kf'), time: 5, x: 1120, y: 110, scale: 0.85, rotation: 0, opacity: 1, easing: 'linear' },
  ];

  const bubble = createTextLayer('Gaon ki nayi kahani shuru karein!', 490, 210);
  bubble.keyframes = [
    { id: makeId('kf'), time: 0, x: 490, y: 230, scale: 0.75, rotation: 0, opacity: 0, easing: 'easeInOut' },
    { id: makeId('kf'), time: 0.7, x: 490, y: 210, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
  ];

  return {
    id: makeId('proj'),
    title: 'Gaon Story',
    aspectRatio: '16:9',
    fps: 30,
    updatedAt: new Date().toISOString(),
    scenes: [
      {
        id: makeId('scene'),
        name: 'Scene 1: Gaon Chaupal',
        duration: 5,
        background: {
          presetId: 'village-chaupal',
          solidColor: '#22c55e',
        },
        weather: 'none',
        camera: { zoom: 1, panX: 0, panY: 0 },
        layers: [bike, dog, meera, kisan, bird, bubble],
      },
    ],
    audioClips: [
      {
        id: makeId('aud'),
        name: 'Intro Chime',
        sourceKind: 'sfx',
        sceneId: null,
        startTime: 0.2,
        duration: 0.85,
        volume: 0.6,
        muted: false,
        sfxPreset: 'chime',
      },
    ],
  };
}
