import type {
  BackgroundPresetId,
  CameraMotionId,
  CharacterCategory,
  CharacterHeadwear,
  CharacterLayer,
  CharacterOutfit,
  CharacterPose,
  CharacterPresetId,
  ImageLayer,
  InteractToolId,
  PropLayer,
  PropPresetId,
  PuppetAutoRig,
  Scene,
  SceneLightingPreset,
  SfxPresetId,
  SpriteMotion,
  SpriteSheetCrop,
  StickerLayer,
  StickerPresetId,
  StudioProject,
  TextLayer,
  WeatherEffectId,
} from '../types/studio';
import { createDefaultHumanoidBoneTree } from './skeletalRig';

let uidCounter = 1;
export function makeId(prefix = 'id'): string {
  uidCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${uidCounter.toString(36)}`;
}

export interface CharacterCatalogItem {
  id: CharacterPresetId;
  name: string;
  category: CharacterCategory;
  tags?: CharacterCategory[];
  iconPath?: string;
  primaryColor: string;
  secondaryColor: string;
  tagline: string;
}

export const CHARACTER_CATALOG: CharacterCatalogItem[] = [
  // Core 3/4 Tall 1:6.5 Indian Character Library (ToonCraft Studio)
  {
    id: 'sarpanch-elder',
    name: 'Sarpanch / Elder',
    category: 'men',
    tags: ['story'],
    iconPath: '/assets/tooncraft_studio/characters/humans/sarpanch_elder.svg',
    primaryColor: '#f59e0b',
    secondaryColor: '#1e3a8a',
    tagline: 'White pagdi, yellow kurta & dark blue Nehru jacket',
  },
  {
    id: 'gaon-kisan',
    name: 'Gaon Kisan / Laborer',
    category: 'men',
    tags: ['story'],
    iconPath: '/assets/tooncraft_studio/characters/humans/gaon_kisan.svg',
    primaryColor: '#dc2626',
    secondaryColor: '#e7dfd3',
    tagline: 'Gamcha headband, mustache & traditional dhoti',
  },
  {
    id: 'village-youth',
    name: 'Village Youth',
    category: 'men',
    tags: ['story'],
    iconPath: '/assets/tooncraft_studio/characters/humans/village_youth.svg',
    primaryColor: '#fefce8',
    secondaryColor: '#1d4ed8',
    tagline: 'Cotton banyan/shirt with blue lungi',
  },
  {
    id: 'masterji-teacher',
    name: 'Masterji / Teacher',
    category: 'men',
    tags: ['story'],
    iconPath: '/assets/tooncraft_studio/characters/humans/masterji_teacher.svg',
    primaryColor: '#f8fafc',
    secondaryColor: '#1e1b18',
    tagline: 'Glasses, grey hair, kurta & black Nehru jacket',
  },
  {
    id: 'shopkeeper-seth',
    name: 'Shopkeeper / Seth',
    category: 'men',
    tags: ['story'],
    iconPath: '/assets/tooncraft_studio/characters/humans/shopkeeper_seth.svg',
    primaryColor: '#93c5fd',
    secondaryColor: '#64748b',
    tagline: 'Plump build, light blue kurta & grey trousers',
  },
  {
    id: 'gaon-villager',
    name: 'Gaon Villager (Gamcha & Dhoti)',
    category: 'story',
    tags: ['men'],
    iconPath: '/assets/tooncraft_studio/characters/humans/gaon_villager.svg',
    primaryColor: '#ded4bc',
    secondaryColor: '#f8fafc',
    tagline: 'Beige kurta, red checkered gamcha & white dhoti',
  },
  {
    id: 'gaon-laborer',
    name: 'Gaon Laborer (Tattered)',
    category: 'story',
    tags: ['men'],
    iconPath: '/assets/tooncraft_studio/characters/humans/gaon_laborer.svg',
    primaryColor: '#8b7355',
    secondaryColor: '#e5ddd0',
    tagline: 'Tattered brown kurta & rolled dhoti',
  },
  {
    id: 'gaon-constable',
    name: 'Gaon Constable',
    category: 'story',
    tags: ['men'],
    iconPath: '/assets/tooncraft_studio/characters/humans/gaon_constable.svg',
    primaryColor: '#c29b61',
    secondaryColor: '#452815',
    tagline: 'Khaki uniform, peaked cap & handlebar mustache',
  },
  {
    id: 'gaon-elder',
    name: 'Gaon Elder (Blue Shirt)',
    category: 'story',
    tags: ['men'],
    iconPath: '/assets/tooncraft_studio/characters/humans/gaon_elder.svg',
    primaryColor: '#7dd3fc',
    secondaryColor: '#334155',
    tagline: 'White side hair, blue shirt & dark trousers',
  },
  {
    id: 'tantrik-baba',
    name: 'Tantrik / Baba',
    category: 'story',
    tags: ['men'],
    iconPath: '/assets/tooncraft_studio/characters/humans/tantrik_baba.svg',
    primaryColor: '#7f1d1d',
    secondaryColor: '#f59e0b',
    tagline: 'Maroon kurta, beard, tilak & rudraksha',
  },
  {
    id: 'gaon-mahila',
    name: 'Gaon Mahila / Woman',
    category: 'women',
    tags: ['story'],
    iconPath: '/assets/tooncraft_studio/characters/humans/gaon_mahila.svg',
    primaryColor: '#db2777',
    secondaryColor: '#facc15',
    tagline: 'Traditional Indian saree, bindi & 3/4 posture',
  },
  {
    id: 'gaon-bahu',
    name: 'Gaon Bahu / Young Woman',
    category: 'women',
    tags: ['story'],
    iconPath: '/assets/tooncraft_studio/characters/humans/gaon_bahu.svg',
    primaryColor: '#ea580c',
    secondaryColor: '#fef08a',
    tagline: 'Saffron saree with gold zari border',
  },
  {
    id: 'horror-chudail',
    name: 'Horror Chudail / Ghost',
    category: 'horror',
    tags: ['story'],
    iconPath: '/assets/tooncraft_studio/characters/creatures/horror_chudail.svg',
    primaryColor: '#6b7280',
    secondaryColor: '#e2e8f0',
    tagline: 'Tall haunted spirit, glowing white eyes & tattered saree',
  },
  {
    id: 'village-dog',
    name: 'Village Dog (4-Leg Puppet)',
    category: 'animals',
    iconPath: '/assets/tooncraft_studio/characters/animals/village_dog.svg',
    primaryColor: '#f8fafc',
    secondaryColor: '#94a3b8',
    tagline: 'ToonCraft Studio articulated quadruped',
  },
  {
    id: 'village-cat',
    name: 'Village Cat',
    category: 'animals',
    iconPath: '/assets/tooncraft_studio/characters/animals/village_cat.svg',
    primaryColor: '#f97316',
    secondaryColor: '#fef3c7',
    tagline: 'Articulated village cat',
  },
  // Mythology Characters (Tall 1:6.5 3/4 Proportioned)
  {
    id: 'brahma',
    name: 'Brahma',
    category: 'mythology',
    primaryColor: '#f59e0b',
    secondaryColor: '#ec4899',
    tagline: 'Creator deity • Lotus & Vedas',
  },
  {
    id: 'vishnu',
    name: 'Vishnu',
    category: 'mythology',
    primaryColor: '#eab308',
    secondaryColor: '#38bdf8',
    tagline: 'Preserver • Sudarshan Chakra',
  },
  {
    id: 'shiva',
    name: 'Mahesh (Shiva)',
    category: 'mythology',
    primaryColor: '#ea580c',
    secondaryColor: '#38bdf8',
    tagline: 'Mahadev • Crescent & Trishul',
  },
  {
    id: 'indra',
    name: 'Indra',
    category: 'mythology',
    primaryColor: '#fbbf24',
    secondaryColor: '#0ea5e9',
    tagline: 'King of Swarga • Vajra',
  },
  {
    id: 'ganesh',
    name: 'Ganesh',
    category: 'mythology',
    primaryColor: '#f97316',
    secondaryColor: '#facc15',
    tagline: 'Vighnaharta • Sacred Crown',
  },
  {
    id: 'hanuman',
    name: 'Hanuman',
    category: 'mythology',
    primaryColor: '#ea580c',
    secondaryColor: '#facc15',
    tagline: 'Bajrangbali • Golden Gada',
  },
  {
    id: 'ram',
    name: 'Ram',
    category: 'mythology',
    primaryColor: '#2563eb',
    secondaryColor: '#eab308',
    tagline: 'Maryada Purushottam • Bow',
  },
  {
    id: 'durga',
    name: 'Durga Mata',
    category: 'mythology',
    primaryColor: '#dc2626',
    secondaryColor: '#facc15',
    tagline: 'Shakti Devi • Trishul & Halo',
  },
  {
    id: 'lakshmi',
    name: 'Lakshmi Mata',
    category: 'mythology',
    primaryColor: '#db2777',
    secondaryColor: '#facc15',
    tagline: 'Devi of Prosperity • Lotus',
  },
  {
    id: 'zeus',
    name: 'Zeus (Greek)',
    category: 'mythology',
    primaryColor: '#e2e8f0',
    secondaryColor: '#eab308',
    tagline: 'Olympus • Lightning Bolt',
  },
  {
    id: 'anubis',
    name: 'Anubis (Egyptian)',
    category: 'mythology',
    primaryColor: '#1e293b',
    secondaryColor: '#f59e0b',
    tagline: 'Guardian • Golden Collar',
  },
];

export const TOONCRAFT_MODULAR_ASSET_BASE = '/assets/tooncraft_studio/characters';

export const MODULAR_STORY_IDS = new Set([
  'sarpanch-elder',
  'gaon-kisan',
  'village-youth',
  'gaon-mahila',
  'gaon-bahu',
  'masterji-teacher',
  'shopkeeper-seth',
  'gaon-villager',
  'gaon-laborer',
  'gaon-constable',
  'gaon-elder',
  'tantrik-baba',
  'horror-chudail',
  'village-dog',
  'village-cat',
]);

export interface Cc0SpriteCatalogItem {
  id: string;
  name: string;
  category: CharacterCategory;
  src: string;
  motion: SpriteMotion;
  tagline: string;
}

export const CC0_SPRITE_CATALOG: Cc0SpriteCatalogItem[] = [
  // CC0 Animals (Kenney Animal Pack Redux)
  {
    id: 'cc0-cow',
    name: 'Gauri Cow',
    category: 'animals',
    src: '/assets/cc0/animals/cow.png',
    motion: 'bounce',
    tagline: 'CC0 Animal PNG',
  },
  {
    id: 'cc0-goat',
    name: 'Bholu Goat',
    category: 'animals',
    src: '/assets/cc0/animals/goat.png',
    motion: 'bounce',
    tagline: 'CC0 Animal PNG',
  },
  {
    id: 'cc0-dog',
    name: 'Moti Dog',
    category: 'animals',
    src: '/assets/cc0/animals/dog.png',
    motion: 'bounce',
    tagline: 'CC0 Animal PNG',
  },
  {
    id: 'cc0-horse',
    name: 'Chetak Horse',
    category: 'animals',
    src: '/assets/cc0/animals/horse.png',
    motion: 'bounce',
    tagline: 'CC0 Animal PNG',
  },
  {
    id: 'cc0-elephant',
    name: 'Gajraj Elephant',
    category: 'animals',
    src: '/assets/cc0/animals/elephant.png',
    motion: 'bounce',
    tagline: 'CC0 Animal PNG',
  },
  {
    id: 'cc0-monkey',
    name: 'Bandar Monkey',
    category: 'animals',
    src: '/assets/cc0/animals/monkey.png',
    motion: 'bounce',
    tagline: 'CC0 Animal PNG',
  },
  {
    id: 'cc0-rabbit',
    name: 'Khargosh Rabbit',
    category: 'animals',
    src: '/assets/cc0/animals/rabbit.png',
    motion: 'bounce',
    tagline: 'CC0 Animal PNG',
  },
  // CC0 Birds (Kenney Animal Pack Redux)
  {
    id: 'cc0-parrot',
    name: 'Tota (Parrot)',
    category: 'birds',
    src: '/assets/cc0/animals/parrot.png',
    motion: 'float',
    tagline: 'CC0 Bird PNG',
  },
  {
    id: 'cc0-owl',
    name: 'Ullu (Owl)',
    category: 'birds',
    src: '/assets/cc0/animals/owl.png',
    motion: 'float',
    tagline: 'CC0 Bird PNG',
  },
  {
    id: 'cc0-chicken',
    name: 'Murgi (Hen)',
    category: 'birds',
    src: '/assets/cc0/animals/chicken.png',
    motion: 'bounce',
    tagline: 'CC0 Bird PNG',
  },
  {
    id: 'cc0-duck',
    name: 'Batakh (Duck)',
    category: 'birds',
    src: '/assets/cc0/animals/duck.png',
    motion: 'float',
    tagline: 'CC0 Bird PNG',
  },
];

export const PROP_CATALOG: Array<{
  id: PropPresetId;
  name: string;
  category: 'birds' | 'props';
  defaultTint: string;
}> = [
  { id: 'sparrow', name: 'Chidiya (Sparrow)', category: 'birds', defaultTint: '#d97706' },
  { id: 'crow', name: 'Kauwa (Crow)', category: 'birds', defaultTint: '#1e293b' },
  { id: 'owl', name: 'Night Owl', category: 'birds', defaultTint: '#92400e' },
  { id: 'parrot', name: 'Green Parrot', category: 'birds', defaultTint: '#22c55e' },
  { id: 'pigeon', name: 'Village Pigeon', category: 'birds', defaultTint: '#94a3b8' },
  { id: 'bird', name: 'Blue Bird', category: 'birds', defaultTint: '#38bdf8' },
  { id: 'tractor', name: 'Kisan Tractor', category: 'props', defaultTint: '#dc2626' },
  { id: 'plough', name: 'Hal (Plough)', category: 'props', defaultTint: '#92400e' },
  { id: 'shovel', name: 'Phawda (Shovel)', category: 'props', defaultTint: '#78350f' },
  { id: 'pickaxe', name: 'Kudali (Pickaxe)', category: 'props', defaultTint: '#475569' },
  { id: 'bicycle', name: 'Bicycle', category: 'props', defaultTint: '#0284c7' },
  { id: 'scooter', name: 'Village Scooter', category: 'props', defaultTint: '#0284c7' },
  { id: 'auto', name: 'Auto Rickshaw', category: 'props', defaultTint: '#facc15' },
  { id: 'car', name: 'Cartoon Car', category: 'props', defaultTint: '#ec4899' },
  { id: 'wooden-bench', name: 'Wooden Bench', category: 'props', defaultTint: '#b45309' },
  { id: 'village-well', name: 'Village Well', category: 'props', defaultTint: '#94a3b8' },
  { id: 'bus-stop', name: 'Bus Stop Sign', category: 'props', defaultTint: '#eab308' },
  { id: 'campfire', name: 'Campfire', category: 'props', defaultTint: '#f97316' },
  { id: 'palm-tree', name: 'Palm Tree', category: 'props', defaultTint: '#16a34a' },
  { id: 'tree', name: 'Banyan Tree', category: 'props', defaultTint: '#22c55e' },
  { id: 'house', name: 'Village Hut', category: 'props', defaultTint: '#ea580c' },
  { id: 'sun', name: 'Sun', category: 'props', defaultTint: '#facc15' },
  { id: 'cloud', name: 'Cloud', category: 'props', defaultTint: '#f8fafc' },
  { id: 'mic', name: 'Studio Mic', category: 'props', defaultTint: '#a855f7' },
  { id: 'book', name: 'Story Book', category: 'props', defaultTint: '#38bdf8' },
  { id: 'star', name: 'Gold Star', category: 'props', defaultTint: '#fbbf24' },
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
  category: 'village' | 'interior' | 'city' | 'nature' | 'horror' | 'mythology';
  previewImage?: string;
  previewGradient: string;
}> = [
  {
    id: 'village-banyan-ref',
    name: 'Village Banyan Chabutra (HD)',
    category: 'village',
    previewImage: '/assets/tooncraft_studio/library/backgrounds/village_banyan_chabutra.jpg',
    previewGradient: 'linear-gradient(180deg, #fef08a 0%, #65a30d 55%, #d99b52 100%)',
  },
  {
    id: 'mud-houses-ref',
    name: 'Mud Houses & Dirt Road',
    category: 'village',
    previewImage: '/assets/tooncraft_studio/library/backgrounds/mud_houses.svg',
    previewGradient: 'linear-gradient(180deg, #bae6fd 0%, #65a30d 55%, #d99b52 100%)',
  },
  {
    id: 'night-haveli',
    name: 'Night Haunted Haveli',
    category: 'horror',
    previewImage: '/assets/tooncraft_studio/library/backgrounds/night_haveli.svg',
    previewGradient: 'linear-gradient(180deg, #090d16 0%, #1e293b 55%, #020617 100%)',
  },
  {
    id: 'gaon-chabutra-day',
    name: 'Gaon Chabutra & Banyan (Day)',
    category: 'village',
    previewImage: '/assets/tooncraft_studio/scenes/gaon_chabutra_day.svg',
    previewGradient: 'linear-gradient(180deg, #7dd3fc 0%, #65a30d 55%, #d99b52 100%)',
  },
  {
    id: 'gaon-chabutra-night',
    name: 'Gaon Chabutra Haunted Night',
    category: 'horror',
    previewImage: '/assets/tooncraft_studio/scenes/gaon_chabutra_night.svg',
    previewGradient: 'linear-gradient(180deg, #060918 0%, #1e1b4b 52%, #0f172a 100%)',
  },
  {
    id: 'car-interior',
    name: 'Car Inside POV',
    category: 'interior',
    previewGradient: 'linear-gradient(180deg, #38bdf8 0%, #64748b 45%, #0f172a 100%)',
  },
  {
    id: 'tractor-interior',
    name: 'Tractor Cab POV',
    category: 'interior',
    previewGradient: 'linear-gradient(180deg, #facc15 0%, #dc2626 52%, #78350f 100%)',
  },
  {
    id: 'bus-interior',
    name: 'Village Bus Inside',
    category: 'interior',
    previewGradient: 'linear-gradient(180deg, #60a5fa 0%, #22c55e 45%, #1e293b 100%)',
  },
  {
    id: 'kailash-peaks',
    name: 'Mount Kailash',
    category: 'mythology',
    previewGradient: 'linear-gradient(180deg, #0f172a 0%, #312e81 48%, #e2e8f0 100%)',
  },
  {
    id: 'vaikuntha-lotus',
    name: 'Vaikuntha Cosmic',
    category: 'mythology',
    previewGradient: 'linear-gradient(180deg, #1e1b4b 0%, #6d28d9 52%, #0284c7 100%)',
  },
  {
    id: 'swarga-palace',
    name: 'Swarga Darbar',
    category: 'mythology',
    previewGradient: 'linear-gradient(180deg, #fef3c7 0%, #f59e0b 52%, #78350f 100%)',
  },
  {
    id: 'ram-ayodhya',
    name: 'Ayodhya Courtyard',
    category: 'mythology',
    previewGradient: 'linear-gradient(180deg, #7c2d12 0%, #ea580c 55%, #fde68a 100%)',
  },
  {
    id: 'haunted-mansion',
    name: 'Haunted Haveli',
    category: 'horror',
    previewGradient: 'linear-gradient(180deg, #090d16 0%, #3b0764 58%, #1f2937 100%)',
  },
  {
    id: 'spooky-forest',
    name: 'Spooky Forest',
    category: 'horror',
    previewGradient: 'linear-gradient(180deg, #020617 0%, #1e1b4b 55%, #064e3b 100%)',
  },
  {
    id: 'graveyard-fog',
    name: 'Moonlit Graveyard',
    category: 'horror',
    previewGradient: 'linear-gradient(180deg, #111827 0%, #312e81 55%, #374151 100%)',
  },
  {
    id: 'village-farming',
    name: 'Khet & Farming',
    category: 'village',
    previewGradient: 'linear-gradient(180deg, #38bdf8 0%, #84cc16 55%, #78350f 100%)',
  },
  {
    id: 'village-harvest',
    name: 'Harvest Khaliyan',
    category: 'village',
    previewGradient: 'linear-gradient(180deg, #7dd3fc 0%, #facc15 58%, #b45309 100%)',
  },
  {
    id: 'village-market',
    name: 'Gaon Haat Bazaar',
    category: 'village',
    previewGradient: 'linear-gradient(180deg, #60a5fa 0%, #fb923c 55%, #a16207 100%)',
  },
  {
    id: 'village-huts',
    name: 'Gaon Huts Road',
    category: 'village',
    previewImage: '/assets/backgrounds/village-huts.jpg',
    previewGradient: 'linear-gradient(180deg, #38bdf8 0%, #4ade80 60%, #d97706 100%)',
  },
  {
    id: 'village-courtyard',
    name: 'Gaon Courtyard',
    category: 'village',
    previewImage: '/assets/backgrounds/village-courtyard.jpg',
    previewGradient: 'linear-gradient(180deg, #60a5fa 0%, #22c55e 55%, #b45309 100%)',
  },
  {
    id: 'village-well',
    name: 'Gaon Kua (Well)',
    category: 'village',
    previewGradient: 'linear-gradient(180deg, #6ee7b7 0%, #15803d 55%, #92400e 100%)',
  },
  {
    id: 'village-chaupal',
    name: 'Gaon Chaupal',
    category: 'village',
    previewGradient: 'linear-gradient(180deg, #60a5fa 0%, #bbf7d0 55%, #f59e0b 80%, #d97706 100%)',
  },
  {
    id: 'city-street',
    name: 'City Street',
    category: 'city',
    previewGradient: 'linear-gradient(180deg, #38bdf8 0%, #94a3b8 65%, #334155 65%, #1e293b 100%)',
  },
  {
    id: 'night-city',
    name: 'Night City',
    category: 'city',
    previewGradient: 'linear-gradient(180deg, #0f172a 0%, #1e1b4b 70%, #334155 100%)',
  },
  {
    id: 'classroom',
    name: 'Classroom',
    category: 'city',
    previewGradient: 'linear-gradient(180deg, #fef3c7 0%, #fde68a 65%, #b45309 65%, #78350f 100%)',
  },
  {
    id: 'studio-stage',
    name: 'Studio Stage',
    category: 'city',
    previewGradient: 'linear-gradient(180deg, #1e293b 0%, #0f172a 75%, #334155 100%)',
  },
  {
    id: 'jungle-river',
    name: 'Jungle River',
    category: 'nature',
    previewGradient: 'linear-gradient(180deg, #16a34a 0%, #22c55e 55%, #0ea5e9 75%, #0369a1 100%)',
  },
  {
    id: 'sunny-park',
    name: 'Sunny Park',
    category: 'nature',
    previewGradient: 'linear-gradient(180deg, #38bdf8 0%, #bae6fd 65%, #4ade80 65%, #16a34a 100%)',
  },
  {
    id: 'sunset-desert',
    name: 'Sunset Dunes',
    category: 'nature',
    previewGradient: 'linear-gradient(180deg, #7c3aed 0%, #f97316 55%, #f59e0b 100%)',
  },
  {
    id: 'solid',
    name: 'Custom Color',
    category: 'nature',
    previewGradient: 'linear-gradient(135deg, #22c55e 0%, #16a34a 100%)',
  },
];

export const WEATHER_CATALOG: Array<{ id: WeatherEffectId; name: string }> = [
  { id: 'none', name: 'None' },
  { id: 'rain', name: 'Rain' },
  { id: 'snow', name: 'Snow' },
  { id: 'petals', name: 'Flower Petals' },
  { id: 'fireflies', name: 'Fireflies' },
  { id: 'haunted-fog', name: 'Haunted Fog' },
  { id: 'divine-aura', name: 'Divine Gold Sparkles' },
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
  { id: 'evil-laugh', name: 'Evil Laugh', duration: 0.9 },
  { id: 'creak', name: 'Door Creak', duration: 0.95 },
  { id: 'thunder', name: 'Thunder Boom', duration: 1.4 },
  { id: 'temple-bell', name: 'Temple Bell', duration: 1.4 },
  { id: 'shankh', name: 'Sacred Shankh', duration: 1.45 },
];

export const CHARACTER_HEADWEAR_OPTIONS: Array<{ id: CharacterHeadwear; name: string }> = [
  { id: 'default', name: 'Default (Preset)' },
  { id: 'constable-cap', name: 'Police Constable Cap' },
  { id: 'pagdi-rajasthani', name: 'Rajasthani Pagdi (पगड़ी)' },
  { id: 'pagdi-white', name: 'White Safa / Pagdi' },
  { id: 'gamcha', name: 'Gamcha Band (गमछा)' },
  { id: 'long-horror-hair', name: 'Horror Chudail Hair' },
  { id: 'bald', name: 'Bald / Takla (टक्ला)' },
  { id: 'spiky', name: 'Spiky Hair' },
  { id: 'parted', name: 'Side-Parted Hair' },
  { id: 'long-braid', name: 'Long Hair / Braid' },
  { id: 'bun', name: 'Traditional Bun' },
];

export const CHARACTER_OUTFIT_OPTIONS: Array<{ id: CharacterOutfit; name: string }> = [
  { id: 'default', name: 'Default (Preset)' },
  { id: 'sadri-kurta', name: 'Kurta + Sadri Jacket' },
  { id: 'nehru-kurta', name: 'Kurta + Nehru Jacket' },
  { id: 'villager-gamcha', name: 'Beige Kurta + Red Checkered Gamcha' },
  { id: 'banyan-lungi', name: 'Banyan & Lungi' },
  { id: 'constable-khaki', name: 'Khaki Constable Uniform' },
  { id: 'kurta-dhoti', name: 'Villager Kurta & Dhoti' },
  { id: 'saree', name: 'Traditional Saree (साड़ी)' },
  { id: 'chudail-horror', name: 'Chudail Horror Outfit' },
  { id: 'kurta-pajama', name: 'Kurta & Pajama' },
  { id: 'shirt-pant', name: 'Shirt & Pant' },
  { id: 'salwar-suit', name: 'Salwar Kameez (सूट)' },
];

export const INTERACT_TOOL_OPTIONS: Array<{
  id: InteractToolId;
  name: string;
  defaultPose?: CharacterPose;
}> = [
  { id: 'none', name: 'None' },
  { id: 'tractor-plough', name: 'Tractor + Hal Chalana (Ploughing)', defaultPose: 'tractor-plough' },
  { id: 'tractor', name: 'Kisan Tractor (Drive)', defaultPose: 'drive-tractor' },
  { id: 'car', name: 'Cartoon Car (Drive)', defaultPose: 'drive-car' },
  { id: 'plough', name: 'Hal (Hand Plough Field)', defaultPose: 'plough' },
  { id: 'shovel', name: 'Phawda (Shovel Dig)', defaultPose: 'dig' },
  { id: 'pickaxe', name: 'Kudali (Pickaxe Dig)', defaultPose: 'dig' },
  { id: 'harvest', name: 'Hansiya (Harvest Crops)', defaultPose: 'harvest' },
  { id: 'carry-pot', name: 'Matka (Carry Water Pot)', defaultPose: 'carry-pot' },
];

export const CAMERA_MOTION_OPTIONS: Array<{ id: CameraMotionId; name: string }> = [
  { id: 'auto-context', name: 'Auto Context (Smart Cinematic)' },
  { id: 'auto-dialog-focus', name: 'Auto Dialog Focus (Speaker Zoom)' },
  { id: 'vehicle-shake', name: 'Vehicle Ride Sway + Engine Vibration' },
  { id: 'cinematic-pan', name: 'Cinematic Tracking Pan' },
  { id: 'slow-push', name: 'Dramatic Push-In Zoom' },
  { id: 'handheld', name: 'Handheld Action Cam' },
  { id: 'static', name: 'Static / Locked' },
];

export const SCENE_LIGHTING_OPTIONS: Array<{
  id: SceneLightingPreset;
  name: string;
  desc: string;
}> = [
  { id: 'warm-day', name: 'Warm Village Day', desc: 'Crisp sunny daylight bounce' },
  { id: 'golden-sunset', name: 'Golden Sunset', desc: 'Warm evening amber glow' },
  {
    id: 'haunted-night',
    name: 'Haunted Moonlit Night',
    desc: 'Blue moonlight tint, dark vignette & lamp glow',
  },
];

export function getPoseForProp(
  propId: PropPresetId,
): { pose: CharacterPose; tool: InteractToolId } | null {
  switch (propId) {
    case 'plough':
      return { pose: 'plough', tool: 'plough' };
    case 'shovel':
      return { pose: 'dig', tool: 'shovel' };
    case 'pickaxe':
      return { pose: 'dig', tool: 'pickaxe' };
    case 'tractor':
      return { pose: 'drive-tractor', tool: 'tractor' };
    case 'car':
      return { pose: 'drive-car', tool: 'car' };
    default:
      return null;
  }
}

export function createCharacterLayer(
  preset: CharacterCatalogItem,
  x = 640,
  y = 465,
): CharacterLayer {
  const isHorror = preset.category === 'horror' || preset.id === 'horror-chudail';
  const isModular = MODULAR_STORY_IDS.has(preset.id);
  const isTeacher = preset.id === 'masterji-teacher';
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
    ...(isTeacher ? { glasses: true } : {}),
    expression: isHorror ? 'spooky' : 'neutral',
    pose: isHorror ? 'haunt' : preset.id === 'gaon-villager' ? 'idle' : 'idle',
    eyeGaze: 'auto',
    handPose: 'auto',
    ikFootLock: true,
    showRigGizmo: true,
    angle: 'three-quarter',
    headwear: 'default',
    outfit: 'default',
    interactTool: 'none',
    mocapClipId: 'none',
    autoSyncMotion: true,
    modularRig: isModular,
    animateTalk: true,
    horrorReactive: isHorror,
    linkedAudioClipId: 'auto',
    baseTransform: {
      x,
      y,
      scale: 0.94,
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

export function createDefaultPuppetAutoRig(): PuppetAutoRig {
  return {
    enabled: true,
    showGizmo: true,
    pose: 'idle',
    animateTalk: true,
    selectedBoneId: 'rightForearm',
    bones: createDefaultHumanoidBoneTree(),
    boneOverrides: {},
    boneKeyframes: [],
    joints: {
      neck: { x: 0, y: -0.26 },
      leftShoulder: { x: -0.14, y: -0.18 },
      rightShoulder: { x: 0.14, y: -0.18 },
      leftElbow: { x: -0.22, y: -0.02 },
      rightElbow: { x: 0.22, y: -0.02 },
      leftHip: { x: -0.09, y: 0.08 },
      rightHip: { x: 0.09, y: 0.08 },
      leftKnee: { x: -0.1, y: 0.26 },
      rightKnee: { x: 0.1, y: 0.26 },
    },
  };
}

export function toggleDayNightBackgroundPreset(id: BackgroundPresetId): BackgroundPresetId {
  switch (id) {
    case 'gaon-chabutra-day':
      return 'gaon-chabutra-night';
    case 'gaon-chabutra-night':
      return 'gaon-chabutra-day';
    case 'village-banyan-ref':
    case 'mud-houses-ref':
    case 'village-huts':
    case 'village-courtyard':
    case 'village-well':
    case 'village-chaupal':
    case 'village-farming':
    case 'village-harvest':
    case 'village-market':
      return 'gaon-chabutra-night';
    case 'night-haveli':
    case 'haunted-mansion':
    case 'spooky-forest':
    case 'graveyard-fog':
    case 'night-city':
      return 'village-banyan-ref';
    case 'city-street':
    case 'sunny-park':
      return 'night-city';
    default:
      return 'gaon-chabutra-night';
  }
}

export function createImageLayer(
  name: string,
  src: string,
  naturalWidth: number,
  naturalHeight: number,
  x = 640,
  y = 360,
  spriteMotion: SpriteMotion = 'none',
  categoryHint?: CharacterCategory | 'prop',
  autoRig?: PuppetAutoRig,
  spriteSheetCrop?: SpriteSheetCrop,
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
    spriteMotion,
    categoryHint,
    autoRig,
    spriteSheetCrop,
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
      presetId: 'village-huts',
      solidColor: '#1e293b',
    },
    lighting: 'warm-day',
    weather: 'none',
    camera: { zoom: 1, panX: 0, panY: 0 },
    layers: [],
  };
}

export function createStarterProject(): StudioProject {
  const sarpanchPreset =
    CHARACTER_CATALOG.find((c) => c.id === 'sarpanch-elder') ?? CHARACTER_CATALOG[0];
  const villagerPreset =
    CHARACTER_CATALOG.find((c) => c.id === 'gaon-villager') ??
    CHARACTER_CATALOG.find((c) => c.id === 'gaon-mahila') ??
    CHARACTER_CATALOG[1];
  const dogPreset =
    CHARACTER_CATALOG.find((c) => c.id === 'village-dog') ?? CHARACTER_CATALOG[2];

  const sarpanch = createCharacterLayer(sarpanchPreset, 455, 470);
  sarpanch.pose = 'talk';
  sarpanch.handPose = 'explaining';
  sarpanch.eyeGaze = 'right';
  sarpanch.expression = 'talking';
  sarpanch.ikFootLock = true;
  sarpanch.showRigGizmo = true;

  const villager = createCharacterLayer(villagerPreset, 815, 470);
  villager.pose = 'idle';
  villager.flipX = true;
  villager.eyeGaze = 'right';
  villager.expression = 'neutral';
  villager.ikFootLock = true;

  const dog = createCharacterLayer(dogPreset, 635, 575);
  dog.pose = 'idle';
  dog.baseTransform.scale = 0.68;

  const sparrow = createPropLayer('sparrow', 'Chidiya (Sparrow)', '#d97706', 240, 135);
  sparrow.keyframes = [
    { id: makeId('kf'), time: 0, x: 180, y: 145, scale: 0.72, rotation: 0, opacity: 1, easing: 'linear' },
    { id: makeId('kf'), time: 5, x: 1080, y: 115, scale: 0.75, rotation: 0, opacity: 1, easing: 'linear' },
  ];

  const bubble = createTextLayer('Gaon ke vikas ke liye sabhi ki sahmati zaroori hai!', 640, 145);
  bubble.keyframes = [
    { id: makeId('kf'), time: 0, x: 640, y: 165, scale: 0.75, rotation: 0, opacity: 0, easing: 'easeInOut' },
    { id: makeId('kf'), time: 0.7, x: 640, y: 145, scale: 1, rotation: 0, opacity: 1, easing: 'easeInOut' },
  ];

  return {
    id: makeId('proj'),
    title: 'ToonCraft Gaon Story',
    aspectRatio: '16:9',
    fps: 30,
    updatedAt: new Date().toISOString(),
    scenes: [
      {
        id: makeId('scene'),
        name: 'Scene 1: Gaon Chabutra',
        duration: 5,
        background: {
          presetId: 'village-huts',
          solidColor: '#22c55e',
        },
        lighting: 'warm-day',
        weather: 'none',
        camera: { zoom: 1, panX: 0, panY: 0, motion: 'auto-context' },
        layers: [sparrow, dog, sarpanch, villager, bubble],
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
