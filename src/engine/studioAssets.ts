import type {
  BackgroundPresetId,
  CharacterPresetId,
  HandPropId,
  LooperEffectId,
  OverlayEffectId,
  PropPresetId,
  SkeletalClipId,
  SpriteSheetCrop,
  TransitionEffectId,
  VfxEffectId,
} from '../types/studio';

export type StudioTopFolder = 'Characters' | 'Library' | 'Props';

export interface StudioFolderItem {
  id: string;
  name: string;
  folder: string; // e.g. 'Characters/Humans'
  iconPath: string;
  badge?: string;
  kind:
    | 'sheet-character'
    | 'character-preset'
    | 'prop-preset'
    | 'background-preset'
    | 'looper-fx'
    | 'vfx-fx'
    | 'overlay-fx'
    | 'transition-fx'
    | 'hand-prop';
  characterPresetId?: CharacterPresetId;
  propPresetId?: PropPresetId;
  backgroundPresetId?: BackgroundPresetId;
  handPropId?: HandPropId;
  looperEffectId?: LooperEffectId;
  vfxEffectId?: VfxEffectId;
  overlayEffectId?: OverlayEffectId;
  transitionEffectId?: TransitionEffectId;
  sheetSrc?: string;
  sheetCrop?: SpriteSheetCrop;
}

export const STUDIO_BANYAN_BG_PATH =
  '/assets/tooncraft_studio/library/backgrounds/village_banyan_chabutra.jpg';

export const STUDIO_SUBFOLDERS: Record<StudioTopFolder, string[]> = {
  Characters: ['Humans', 'Animals', 'Birds', 'Creatures', 'Vehicles'],
  Library: ['Backgrounds', 'Objects', 'Loopers', 'VFX', 'Overlays', 'Transitions'],
  Props: ['Hand Props'],
};

export const STUDIO_FOLDER_ITEMS: StudioFolderItem[] = [
  // Characters / Humans (High-Detail 1:6.5 3/4 Indian Skeletal Puppets)
  {
    id: 'tc-sarpanch-elder',
    name: 'Sarpanch / Elder',
    folder: 'Characters/Humans',
    iconPath: '/assets/tooncraft_studio/characters/humans/sarpanch_elder.svg',
    badge: '1:6.5 3/4 Rig',
    kind: 'character-preset',
    characterPresetId: 'sarpanch-elder',
  },
  {
    id: 'tc-gaon-kisan',
    name: 'Gaon Kisan / Laborer',
    folder: 'Characters/Humans',
    iconPath: '/assets/tooncraft_studio/characters/humans/gaon_kisan.svg',
    badge: '1:6.5 3/4 Rig',
    kind: 'character-preset',
    characterPresetId: 'gaon-kisan',
  },
  {
    id: 'tc-village-youth',
    name: 'Village Youth',
    folder: 'Characters/Humans',
    iconPath: '/assets/tooncraft_studio/characters/humans/village_youth.svg',
    badge: '1:6.5 3/4 Rig',
    kind: 'character-preset',
    characterPresetId: 'village-youth',
  },
  {
    id: 'tc-gaon-mahila',
    name: 'Gaon Mahila / Woman',
    folder: 'Characters/Humans',
    iconPath: '/assets/tooncraft_studio/characters/humans/gaon_mahila.svg',
    badge: '1:6.5 3/4 Saree',
    kind: 'character-preset',
    characterPresetId: 'gaon-mahila',
  },
  {
    id: 'tc-gaon-bahu',
    name: 'Gaon Bahu / Young Woman',
    folder: 'Characters/Humans',
    iconPath: '/assets/tooncraft_studio/characters/humans/gaon_bahu.svg',
    badge: '1:6.5 3/4 Saree',
    kind: 'character-preset',
    characterPresetId: 'gaon-bahu',
  },
  {
    id: 'tc-masterji-teacher',
    name: 'Masterji / Teacher',
    folder: 'Characters/Humans',
    iconPath: '/assets/tooncraft_studio/characters/humans/masterji_teacher.svg',
    badge: '1:6.5 3/4 Rig',
    kind: 'character-preset',
    characterPresetId: 'masterji-teacher',
  },
  {
    id: 'tc-shopkeeper-seth',
    name: 'Shopkeeper / Seth',
    folder: 'Characters/Humans',
    iconPath: '/assets/tooncraft_studio/characters/humans/shopkeeper_seth.svg',
    badge: '1:6.5 Plump 3/4',
    kind: 'character-preset',
    characterPresetId: 'shopkeeper-seth',
  },
  {
    id: 'tc-gaon-villager',
    name: 'Gaon Villager (Kurta)',
    folder: 'Characters/Humans',
    iconPath: '/assets/tooncraft_studio/characters/humans/gaon_villager.svg',
    badge: '1:6.5 3/4 Rig',
    kind: 'character-preset',
    characterPresetId: 'gaon-villager',
  },
  {
    id: 'tc-gaon-laborer',
    name: 'Gaon Laborer (Tattered)',
    folder: 'Characters/Humans',
    iconPath: '/assets/tooncraft_studio/characters/humans/gaon_laborer.svg',
    badge: '1:6.5 3/4 Rig',
    kind: 'character-preset',
    characterPresetId: 'gaon-laborer',
  },
  {
    id: 'tc-gaon-constable',
    name: 'Gaon Constable',
    folder: 'Characters/Humans',
    iconPath: '/assets/tooncraft_studio/characters/humans/gaon_constable.svg',
    badge: '1:6.5 3/4 Rig',
    kind: 'character-preset',
    characterPresetId: 'gaon-constable',
  },
  {
    id: 'tc-gaon-elder',
    name: 'Gaon Elder (Blue Shirt)',
    folder: 'Characters/Humans',
    iconPath: '/assets/tooncraft_studio/characters/humans/gaon_elder.svg',
    badge: '1:6.5 3/4 Rig',
    kind: 'character-preset',
    characterPresetId: 'gaon-elder',
  },
  {
    id: 'tc-tantrik-baba',
    name: 'Tantrik / Baba',
    folder: 'Characters/Humans',
    iconPath: '/assets/tooncraft_studio/characters/humans/tantrik_baba.svg',
    badge: '1:6.5 3/4 Rig',
    kind: 'character-preset',
    characterPresetId: 'tantrik-baba',
  },

  // Characters / Animals
  {
    id: 'vec-dog',
    name: 'Village Dog (4-Leg Puppet)',
    folder: 'Characters/Animals',
    iconPath: '/assets/tooncraft_studio/characters/animals/village_dog.svg',
    badge: '4-Leg Articulated',
    kind: 'character-preset',
    characterPresetId: 'village-dog',
  },
  {
    id: 'vec-cat',
    name: 'Village Cat',
    folder: 'Characters/Animals',
    iconPath: '/assets/tooncraft_studio/characters/animals/village_cat.svg',
    badge: '4-Leg Articulated',
    kind: 'character-preset',
    characterPresetId: 'village-cat',
  },

  // Characters / Birds
  {
    id: 'bird-crow',
    name: 'Crow (Wing Rig)',
    folder: 'Characters/Birds',
    iconPath: '/assets/tooncraft_studio/characters/birds/crow.svg',
    badge: 'Wing-Flap',
    kind: 'prop-preset',
    propPresetId: 'crow',
  },
  {
    id: 'bird-owl',
    name: 'Night Owl (Wing Rig)',
    folder: 'Characters/Birds',
    iconPath: '/assets/tooncraft_studio/characters/birds/owl.svg',
    badge: 'Wing-Flap',
    kind: 'prop-preset',
    propPresetId: 'owl',
  },
  {
    id: 'bird-parrot',
    name: 'Green Parrot',
    folder: 'Characters/Birds',
    iconPath: '/assets/tooncraft_studio/characters/birds/parrot.svg',
    badge: 'Wing-Flap',
    kind: 'prop-preset',
    propPresetId: 'parrot',
  },
  {
    id: 'bird-pigeon',
    name: 'Village Pigeon',
    folder: 'Characters/Birds',
    iconPath: '/assets/tooncraft_studio/characters/birds/pigeon.svg',
    badge: 'Wing-Flap',
    kind: 'prop-preset',
    propPresetId: 'pigeon',
  },

  // Characters / Creatures
  {
    id: 'tc-horror-chudail',
    name: 'Horror Chudail / Ghost',
    folder: 'Characters/Creatures',
    iconPath: '/assets/tooncraft_studio/characters/creatures/horror_chudail.svg',
    badge: '1:6.5 Haunted Rig',
    kind: 'character-preset',
    characterPresetId: 'horror-chudail',
  },

  // Characters / Vehicles
  {
    id: 'veh-bicycle',
    name: 'Gaon Bicycle',
    folder: 'Characters/Vehicles',
    iconPath: '/assets/tooncraft_studio/characters/vehicles/bicycle.svg',
    badge: 'Rotating Wheels',
    kind: 'prop-preset',
    propPresetId: 'bicycle',
  },
  {
    id: 'veh-car',
    name: 'Village Car',
    folder: 'Characters/Vehicles',
    iconPath: '/assets/tooncraft_studio/characters/vehicles/car.svg',
    badge: 'Rotating Wheels',
    kind: 'prop-preset',
    propPresetId: 'car',
  },
  {
    id: 'veh-scooter',
    name: 'Village Scooter',
    folder: 'Characters/Vehicles',
    iconPath: '/assets/tooncraft_studio/characters/vehicles/scooter.svg',
    badge: 'Rotating Wheels',
    kind: 'prop-preset',
    propPresetId: 'scooter',
  },

  // Library / Backgrounds
  {
    id: 'bg-banyan-ref',
    name: 'Village Banyan Chabutra (HD)',
    folder: 'Library/Backgrounds',
    iconPath: '/assets/tooncraft_studio/library/backgrounds/village_banyan_chabutra.jpg',
    badge: 'HD Village BG',
    kind: 'background-preset',
    backgroundPresetId: 'village-banyan-ref',
  },
  {
    id: 'bg-mud-houses',
    name: 'Mud Houses & Dirt Road',
    folder: 'Library/Backgrounds',
    iconPath: '/assets/tooncraft_studio/library/backgrounds/mud_houses.svg',
    kind: 'background-preset',
    backgroundPresetId: 'mud-houses-ref',
  },
  {
    id: 'bg-haunted-forest',
    name: 'Haunted Forest',
    folder: 'Library/Backgrounds',
    iconPath: '/assets/tooncraft_studio/library/backgrounds/haunted_forest.svg',
    kind: 'background-preset',
    backgroundPresetId: 'spooky-forest',
  },
  {
    id: 'bg-night-haveli',
    name: 'Night Haveli',
    folder: 'Library/Backgrounds',
    iconPath: '/assets/tooncraft_studio/library/backgrounds/night_haveli.svg',
    kind: 'background-preset',
    backgroundPresetId: 'night-haveli',
  },

  // Library / Objects
  {
    id: 'obj-bench',
    name: 'Wooden Bench',
    folder: 'Library/Objects',
    iconPath: '/assets/tooncraft_studio/library/objects/wooden_bench.svg',
    kind: 'prop-preset',
    propPresetId: 'wooden-bench',
  },
  {
    id: 'obj-well',
    name: 'Village Well',
    folder: 'Library/Objects',
    iconPath: '/assets/tooncraft_studio/library/objects/village_well.svg',
    kind: 'prop-preset',
    propPresetId: 'village-well',
  },
  {
    id: 'obj-banyan',
    name: 'Banyan Tree',
    folder: 'Library/Objects',
    iconPath: '/assets/tooncraft_studio/library/objects/banyan_tree.svg',
    kind: 'prop-preset',
    propPresetId: 'tree',
  },
  {
    id: 'obj-bus-stop',
    name: 'Bus Stop Sign',
    folder: 'Library/Objects',
    iconPath: '/assets/tooncraft_studio/library/objects/bus_stop.svg',
    kind: 'prop-preset',
    propPresetId: 'bus-stop',
  },

  // Library / Loopers
  {
    id: 'loop-trees',
    name: 'Swaying Trees Loop',
    folder: 'Library/Loopers',
    iconPath: '/assets/tooncraft_studio/library/loopers/swaying_trees.svg',
    kind: 'looper-fx',
    looperEffectId: 'swaying-trees',
  },
  {
    id: 'loop-fan',
    name: 'Spinning Fan Loop',
    folder: 'Library/Loopers',
    iconPath: '/assets/tooncraft_studio/library/loopers/spinning_fan.svg',
    kind: 'looper-fx',
    looperEffectId: 'spinning-fan',
  },
  {
    id: 'loop-birds',
    name: 'Flying Birds Loop',
    folder: 'Library/Loopers',
    iconPath: '/assets/tooncraft_studio/library/loopers/flying_birds_loop.svg',
    kind: 'looper-fx',
    looperEffectId: 'flying-birds',
  },

  // Library / VFX
  {
    id: 'vfx-fire',
    name: 'Fire / Flame Emitter',
    folder: 'Library/VFX',
    iconPath: '/assets/tooncraft_studio/library/vfx/fire_flame.svg',
    kind: 'vfx-fx',
    vfxEffectId: 'fire-flame',
  },
  {
    id: 'vfx-magic',
    name: 'Magic Glow FX',
    folder: 'Library/VFX',
    iconPath: '/assets/tooncraft_studio/library/vfx/magic_glow.svg',
    kind: 'vfx-fx',
    vfxEffectId: 'magic-glow',
  },
  {
    id: 'vfx-smoke',
    name: 'Smoke Puff FX',
    folder: 'Library/VFX',
    iconPath: '/assets/tooncraft_studio/library/vfx/smoke_puff.svg',
    kind: 'vfx-fx',
    vfxEffectId: 'smoke-puff',
  },

  // Library / Overlays
  {
    id: 'ov-fog',
    name: 'Horror Fog / Mist',
    folder: 'Library/Overlays',
    iconPath: '/assets/tooncraft_studio/library/overlays/horror_fog.svg',
    kind: 'overlay-fx',
    overlayEffectId: 'horror-fog',
  },
  {
    id: 'ov-rain',
    name: 'Rain Streaks',
    folder: 'Library/Overlays',
    iconPath: '/assets/tooncraft_studio/library/overlays/rain_streaks.svg',
    kind: 'overlay-fx',
    overlayEffectId: 'rain-streaks',
  },
  {
    id: 'ov-lightning',
    name: 'Lightning Flash',
    folder: 'Library/Overlays',
    iconPath: '/assets/tooncraft_studio/library/overlays/lightning_flash.svg',
    kind: 'overlay-fx',
    overlayEffectId: 'lightning-flash',
  },
  {
    id: 'ov-vignette',
    name: 'Dark Vignette',
    folder: 'Library/Overlays',
    iconPath: '/assets/tooncraft_studio/library/overlays/dark_vignette.svg',
    kind: 'overlay-fx',
    overlayEffectId: 'dark-vignette',
  },

  // Library / Transitions
  {
    id: 'tr-fade',
    name: 'Fade In/Out',
    folder: 'Library/Transitions',
    iconPath: '/assets/tooncraft_studio/library/transitions/fade_transition.svg',
    kind: 'transition-fx',
    transitionEffectId: 'fade',
  },
  {
    id: 'tr-wipe',
    name: 'Wipe Slide',
    folder: 'Library/Transitions',
    iconPath: '/assets/tooncraft_studio/library/transitions/wipe_transition.svg',
    kind: 'transition-fx',
    transitionEffectId: 'wipe',
  },
  {
    id: 'tr-zoom',
    name: 'Zoom Blur',
    folder: 'Library/Transitions',
    iconPath: '/assets/tooncraft_studio/library/transitions/zoom_blur.svg',
    kind: 'transition-fx',
    transitionEffectId: 'zoom-blur',
  },

  // Props (Attachable to Hand Bone Sockets)
  {
    id: 'hand-mashal',
    name: 'Mashal (Torch + Flame)',
    folder: 'Props/Hand Props',
    iconPath: '/assets/tooncraft_studio/props/mashal.svg',
    badge: 'Hand Socket + Fire',
    kind: 'hand-prop',
    handPropId: 'mashal',
  },
  {
    id: 'hand-matka',
    name: 'Clay Matka (Pot)',
    folder: 'Props/Hand Props',
    iconPath: '/assets/tooncraft_studio/props/clay_matka.svg',
    badge: 'Hand Socket',
    kind: 'hand-prop',
    handPropId: 'clay-matka',
  },
  {
    id: 'hand-mug',
    name: 'Green Mug',
    folder: 'Props/Hand Props',
    iconPath: '/assets/tooncraft_studio/props/green_mug.svg',
    badge: 'Hand Socket',
    kind: 'hand-prop',
    handPropId: 'green-mug',
  },
  {
    id: 'hand-axe',
    name: 'Axe / Pickaxe',
    folder: 'Props/Hand Props',
    iconPath: '/assets/tooncraft_studio/props/axe_pickaxe.svg',
    badge: 'Hand Socket',
    kind: 'hand-prop',
    handPropId: 'axe-pickaxe',
  },
  {
    id: 'hand-lantern',
    name: 'Lantern (Glowing)',
    folder: 'Props/Hand Props',
    iconPath: '/assets/tooncraft_studio/props/lantern.svg',
    badge: 'Hand Socket + Light',
    kind: 'hand-prop',
    handPropId: 'lantern',
  },
];

export interface SkeletalAnimationClipDef {
  id: SkeletalClipId;
  name: string;
  durationSec: number;
  loopLabel: string;
  description: string;
}

export const SKELETAL_ANIMATION_CLIPS: SkeletalAnimationClipDef[] = [
  {
    id: 'idle',
    name: 'Idle',
    durationSec: 1.6,
    loopLabel: '1.60s Loop',
    description: 'Gentle breathing and blink cycle',
  },
  {
    id: 'walk',
    name: 'Walk',
    durationSec: 0.67,
    loopLabel: '0.67s Loop',
    description: '2-segment knee/arm walk stride',
  },
  {
    id: 'run',
    name: 'Run',
    durationSec: 0.48,
    loopLabel: '0.48s Loop',
    description: 'Fast sprint forward lean',
  },
  {
    id: 'walk-with-talk',
    name: 'Walk With Talk',
    durationSec: 5.33,
    loopLabel: '5.33s Loop',
    description: 'Walk stride synced with dialogue lip-sync',
  },
  {
    id: 'walk-left-prop',
    name: 'Walk Left Hand Prop',
    durationSec: 0.67,
    loopLabel: '0.67s Loop',
    description: 'Walk cycle holding prop in left hand bone pivot',
  },
  {
    id: 'walk-right-prop',
    name: 'Walk Right Hand Prop',
    durationSec: 0.67,
    loopLabel: '0.67s Loop',
    description: 'Walk cycle holding prop in right hand bone pivot',
  },
  {
    id: 'walk-both-prop',
    name: 'Walk Both Hand Prop',
    durationSec: 0.67,
    loopLabel: '0.67s Loop',
    description: 'Walk cycle holding props in both hand bone pivots',
  },
];

export const HAND_PROP_OPTIONS: Array<{ id: HandPropId; name: string }> = [
  { id: 'none', name: 'Empty Hand' },
  { id: 'mashal', name: 'Mashal (Torch + Flame)' },
  { id: 'clay-matka', name: 'Clay Matka (Pot)' },
  { id: 'green-mug', name: 'Green Mug' },
  { id: 'axe-pickaxe', name: 'Axe / Pickaxe' },
  { id: 'lantern', name: 'Lantern (Glowing)' },
];

function beginSafeRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

/**
 * Draws any prop from ToonCraft Studio Props/ directly at the active Hand Bone Pivot (0, 0).
 */
export function drawHandPropAtSocket(
  ctx: CanvasRenderingContext2D,
  propId: HandPropId | undefined,
  time: number,
  isPlaying: boolean,
  scaleFactor = 1,
): void {
  if (!propId || propId === 'none') return;
  const flicker = isPlaying ? Math.sin(time * 22) * 2.5 : 0;

  ctx.save();
  ctx.scale(scaleFactor, scaleFactor);
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 2.6;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (propId) {
    case 'mashal': {
      // Wooden torch handle + bowl + animated fire glow
      ctx.fillStyle = '#78350f';
      beginSafeRoundedRect(ctx, -3.5, -28, 7, 36, 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(-7, -28);
      ctx.lineTo(7, -28);
      ctx.lineTo(5, -22);
      ctx.lineTo(-5, -22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.shadowColor = '#f97316';
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(0, -52 - flicker);
      ctx.quadraticCurveTo(11, -38, 6, -28);
      ctx.lineTo(-6, -28);
      ctx.quadraticCurveTo(-11, -38, 0, -52 - flicker);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.ellipse(0, -35, 3.5, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'clay-matka': {
      ctx.fillStyle = '#c25934';
      ctx.beginPath();
      ctx.ellipse(0, 10, 14, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#9a3412';
      ctx.fillRect(-7, -5, 14, 6);
      ctx.strokeRect(-7, -5, 14, 6);
      ctx.fillStyle = '#d97757';
      ctx.beginPath();
      ctx.ellipse(0, -5, 9, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'green-mug': {
      ctx.fillStyle = '#16a34a';
      beginSafeRoundedRect(ctx, -8, -4, 15, 17, 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(9, 4, 5, -Math.PI / 2, Math.PI / 2);
      ctx.stroke();
      break;
    }
    case 'axe-pickaxe': {
      ctx.fillStyle = '#92400e';
      beginSafeRoundedRect(ctx, -3, -34, 6, 44, 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#64748b';
      ctx.beginPath();
      ctx.moveTo(-18, -28);
      ctx.quadraticCurveTo(0, -39, 18, -28);
      ctx.lineTo(14, -22);
      ctx.quadraticCurveTo(0, -30, -14, -22);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'lantern': {
      // Handle held in hand -> body hangs downward nicely
      ctx.beginPath();
      ctx.arc(0, 4, 6, Math.PI, 0);
      ctx.stroke();
      ctx.fillStyle = '#475569';
      ctx.fillRect(-8, 7, 16, 4);
      ctx.strokeRect(-8, 7, 16, 4);

      ctx.save();
      ctx.shadowColor = '#facc15';
      ctx.shadowBlur = 14 + flicker;
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(-7, 11, 14, 15);
      ctx.strokeRect(-7, 11, 14, 15);
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(0, 18, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = '#334155';
      ctx.fillRect(-9, 26, 18, 4);
      ctx.strokeRect(-9, 26, 18, 4);
      break;
    }
  }
  ctx.restore();
}
