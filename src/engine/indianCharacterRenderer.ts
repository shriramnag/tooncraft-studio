import type {
  CharacterExpression,
  CharacterHeadwear,
  CharacterLayer,
  CharacterOutfit,
  HandPropId,
  VisemeShape,
} from '../types/studio';
import type { MouthSample } from './lipsync';
import { computeAutoSyncMotion } from './mocap';
import { solveToonCraft12BoneCharacterPose } from './skeletalRig';
import { drawHandPropAtSocket } from './studioAssets';
import { resolveAngleAtTime, resolveEmotionAtTime } from './studioPro';

interface CharacterVisualProfile {
  resolvedId: string;
  skin: string;
  skinShade: string;
  hairColor: string;
  hairStyle:
    | 'bald-white-sides'
    | 'gamcha'
    | 'parted'
    | 'bun'
    | 'grey-swept'
    | 'horror-long'
    | 'constable-cap'
    | 'elder-bun'
    | 'sage-bun';
  topColor: string;
  topShade: string;
  jacketColor?: string;
  jacketShade?: string;
  bottomType: 'dhoti' | 'dhoti-short' | 'lungi' | 'pants' | 'saree' | 'saree-tattered';
  bottomColor: string;
  bottomShade: string;
  accentColor: string;
  shoeType: 'sandals' | 'shoes' | 'barefoot' | 'boots';
  shoeColor: string;
  plump?: boolean;
  female?: boolean;
  bareChest?: boolean;
  vestBanyan?: boolean;
  kurta?: boolean;
  longKurta?: boolean;
  halfSleeve?: boolean;
  sashColor?: string;
  glasses?: boolean;
  mustache?: 'none' | 'thin' | 'thick' | 'handlebar';
  beard?: boolean;
  bindi?: boolean;
  tilak?: boolean;
  ghost?: boolean;
  constable?: boolean;
  tattered?: boolean;
  mythologyId?: string;
}

const LEGACY_PRESET_ALIAS: Record<string, string> = {
  youth: 'village-youth',
  hero: 'village-youth',
  kisan: 'gaon-kisan',
  sage: 'sarpanch-elder',
  robo: 'masterji-teacher',
  meera: 'gaon-bahu',
  sita: 'gaon-mahila',
  dadi: 'gaon-mahila',
  'gaon-woman': 'gaon-mahila',
  ghost: 'horror-chudail',
  witch: 'horror-chudail',
  zombie: 'horror-chudail',
  skeleton: 'horror-chudail',
  'chudail-ghost': 'horror-chudail',
  'shadow-entity': 'horror-chudail',
  'gaon-kid': 'village-youth',
  'scared-villager': 'gaon-villager',
};

const MYTHOLOGY_SKIN: Record<string, string> = {
  brahma: '#f1c29b',
  vishnu: '#7dd3fc',
  shiva: '#cbd5e1',
  indra: '#f1c29b',
  ganesh: '#fdba74',
  hanuman: '#fb923c',
  ram: '#7dd3fc',
  durga: '#fde68a',
  lakshmi: '#fde68a',
  zeus: '#f1c29b',
  anubis: '#1e293b',
};

function darkenHex(hex: string, factor = 0.78): string {
  const m = hex.trim().match(/^#([0-9a-f]{6})$/i);
  if (!m) return '#64748b';
  const num = parseInt(m[1], 16);
  const r = Math.max(0, Math.min(255, Math.round(((num >> 16) & 255) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((num >> 8) & 255) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((num & 255) * factor)));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

function resolveProfile(layer: CharacterLayer): CharacterVisualProfile {
  const rawId = layer.presetId;
  const resolvedId = LEGACY_PRESET_ALIAS[rawId] ?? rawId;

  let base: CharacterVisualProfile;

  if (resolvedId in MYTHOLOGY_SKIN) {
    const isDevi = resolvedId === 'durga' || resolvedId === 'lakshmi';
    const isZeus = resolvedId === 'zeus';
    base = {
      resolvedId,
      skin: MYTHOLOGY_SKIN[resolvedId],
      skinShade: darkenHex(MYTHOLOGY_SKIN[resolvedId], 0.8),
      hairColor: isZeus ? '#e2e8f0' : '#18181b',
      hairStyle: isDevi ? 'bun' : resolvedId === 'shiva' ? 'sage-bun' : 'parted',
      topColor: layer.primaryColor || '#f59e0b',
      topShade: darkenHex(layer.primaryColor || '#f59e0b', 0.78),
      bottomType: isDevi ? 'saree' : 'dhoti',
      bottomColor: isDevi ? layer.primaryColor || '#dc2626' : layer.secondaryColor || '#fef08a',
      bottomShade: darkenHex(
        isDevi ? layer.primaryColor || '#dc2626' : layer.secondaryColor || '#fef08a',
        0.8,
      ),
      accentColor: layer.secondaryColor || '#facc15',
      shoeType: 'barefoot',
      shoeColor: '#78350f',
      female: isDevi,
      bareChest: !isDevi,
      kurta: false,
      bindi: isDevi,
      tilak: !isZeus && resolvedId !== 'anubis',
      beard: resolvedId === 'brahma' || resolvedId === 'zeus',
      mythologyId: resolvedId,
    };
  } else {
    switch (resolvedId) {
      case 'sarpanch-elder':
        base = {
          resolvedId,
          skin: '#cf8b5e',
          skinShade: '#ab6b43',
          hairColor: '#e2e8f0',
          hairStyle: 'bald-white-sides',
          topColor: layer.primaryColor || '#f59e0b',
          topShade: darkenHex(layer.primaryColor || '#f59e0b', 0.78),
          jacketColor: layer.secondaryColor || '#1e3a8a',
          jacketShade: darkenHex(layer.secondaryColor || '#1e3a8a', 0.75),
          bottomType: 'dhoti',
          bottomColor: '#f8fafc',
          bottomShade: '#cbd5e1',
          accentColor: layer.secondaryColor || '#1e3a8a',
          shoeType: 'sandals',
          shoeColor: '#451a03',
          kurta: true,
          longKurta: true,
          halfSleeve: true,
          mustache: 'thick',
        };
        break;
      case 'gaon-kisan':
        base = {
          resolvedId,
          skin: '#8d5534',
          skinShade: '#6b3d22',
          hairColor: '#1c1917',
          hairStyle: 'gamcha',
          topColor: '#8d5534',
          topShade: '#6b3d22',
          bottomType: 'dhoti-short',
          bottomColor: layer.secondaryColor || '#e7dfd3',
          bottomShade: darkenHex(layer.secondaryColor || '#e7dfd3', 0.84),
          accentColor: layer.primaryColor || '#dc2626',
          shoeType: 'barefoot',
          shoeColor: '#8d5534',
          bareChest: true,
          sashColor: layer.primaryColor || '#dc2626',
          mustache: 'thick',
        };
        break;
      case 'village-youth':
        base = {
          resolvedId,
          skin: '#d29062',
          skinShade: '#b07046',
          hairColor: '#18181b',
          hairStyle: 'parted',
          topColor: layer.primaryColor || '#fefce8',
          topShade: darkenHex(layer.primaryColor || '#fefce8', 0.86),
          bottomType: 'lungi',
          bottomColor: layer.secondaryColor || '#1d4ed8',
          bottomShade: darkenHex(layer.secondaryColor || '#1d4ed8', 0.76),
          accentColor: layer.secondaryColor || '#1d4ed8',
          shoeType: 'barefoot',
          shoeColor: '#78350f',
          vestBanyan: true,
        };
        break;
      case 'gaon-mahila':
      case 'gaon-bahu': {
        const isBahu = resolvedId === 'gaon-bahu';
        const sareeCol = layer.primaryColor || (isBahu ? '#ea580c' : '#db2777');
        base = {
          resolvedId,
          skin: isBahu ? '#f0c09b' : '#eab48b',
          skinShade: isBahu ? '#cc956c' : '#c98f66',
          hairColor: '#18181b',
          hairStyle: 'bun',
          topColor: darkenHex(sareeCol, 0.86),
          topShade: darkenHex(sareeCol, 0.7),
          bottomType: 'saree',
          bottomColor: sareeCol,
          bottomShade: darkenHex(sareeCol, 0.76),
          accentColor: layer.secondaryColor || '#facc15',
          shoeType: 'sandals',
          shoeColor: '#78350f',
          female: true,
          halfSleeve: true,
          bindi: true,
        };
        break;
      }
      case 'masterji-teacher':
        base = {
          resolvedId,
          skin: '#efc19c',
          skinShade: '#ca9770',
          hairColor: '#cbd5e1',
          hairStyle: 'grey-swept',
          topColor: layer.primaryColor || '#f8fafc',
          topShade: darkenHex(layer.primaryColor || '#f8fafc', 0.88),
          jacketColor: layer.secondaryColor || '#1e1b18',
          jacketShade: '#09090b',
          bottomType: 'pants',
          bottomColor: '#334155',
          bottomShade: '#1e293b',
          accentColor: '#f8fafc',
          shoeType: 'shoes',
          shoeColor: '#18181b',
          kurta: true,
          longKurta: true,
          halfSleeve: false,
          glasses: true,
          mustache: 'thin',
        };
        break;
      case 'shopkeeper-seth':
        base = {
          resolvedId,
          skin: '#f4c7a9',
          skinShade: '#d49c7b',
          hairColor: '#475569',
          hairStyle: 'parted',
          topColor: layer.primaryColor || '#93c5fd',
          topShade: darkenHex(layer.primaryColor || '#93c5fd', 0.8),
          bottomType: 'pants',
          bottomColor: layer.secondaryColor || '#64748b',
          bottomShade: darkenHex(layer.secondaryColor || '#64748b', 0.78),
          accentColor: '#475569',
          shoeType: 'shoes',
          shoeColor: '#475569',
          plump: true,
          kurta: true,
          halfSleeve: false,
        };
        break;
      case 'gaon-villager':
        base = {
          resolvedId,
          skin: '#c98b5b',
          skinShade: '#a3693d',
          hairColor: '#18181b',
          hairStyle: 'parted',
          topColor: layer.primaryColor || '#86efac',
          topShade: darkenHex(layer.primaryColor || '#86efac', 0.8),
          bottomType: 'pants',
          bottomColor: layer.secondaryColor || '#f8fafc',
          bottomShade: darkenHex(layer.secondaryColor || '#f8fafc', 0.85),
          accentColor: '#475569',
          shoeType: 'sandals',
          shoeColor: '#334155',
          kurta: true,
          longKurta: true,
          halfSleeve: false,
          mustache: 'thick',
        };
        break;
      case 'gaon-laborer':
        base = {
          resolvedId,
          skin: '#8a5a3c',
          skinShade: '#653e25',
          hairColor: '#44403c',
          hairStyle: 'parted',
          topColor: layer.primaryColor || '#8b7355',
          topShade: darkenHex(layer.primaryColor || '#8b7355', 0.76),
          bottomType: 'dhoti-short',
          bottomColor: layer.secondaryColor || '#e5ddd0',
          bottomShade: darkenHex(layer.secondaryColor || '#e5ddd0', 0.84),
          accentColor: '#78350f',
          shoeType: 'barefoot',
          shoeColor: '#8a5a3c',
          kurta: true,
          longKurta: true,
          halfSleeve: true,
          tattered: true,
        };
        break;
      case 'gaon-constable':
        base = {
          resolvedId,
          skin: '#cf8d63',
          skinShade: '#a86942',
          hairColor: '#18181b',
          hairStyle: 'constable-cap',
          topColor: layer.primaryColor || '#c29b61',
          topShade: darkenHex(layer.primaryColor || '#c29b61', 0.8),
          bottomType: 'pants',
          bottomColor: '#b58d52',
          bottomShade: '#8c6b39',
          accentColor: '#fbbf24',
          shoeType: 'boots',
          shoeColor: '#18181b',
          kurta: false,
          halfSleeve: true,
          constable: true,
          mustache: 'handlebar',
        };
        break;
      case 'gaon-elder':
        base = {
          resolvedId,
          skin: '#f0c29c',
          skinShade: '#cb976f',
          hairColor: '#e2e8f0',
          hairStyle: 'bald-white-sides',
          topColor: layer.primaryColor || '#7dd3fc',
          topShade: darkenHex(layer.primaryColor || '#7dd3fc', 0.8),
          bottomType: 'pants',
          bottomColor: layer.secondaryColor || '#334155',
          bottomShade: darkenHex(layer.secondaryColor || '#334155', 0.75),
          accentColor: '#94a3b8',
          shoeType: 'shoes',
          shoeColor: '#475569',
          kurta: true,
          halfSleeve: false,
        };
        break;
      case 'tantrik-baba':
        base = {
          resolvedId,
          skin: '#b87950',
          skinShade: '#8c5533',
          hairColor: '#18181b',
          hairStyle: 'sage-bun',
          topColor: layer.primaryColor || '#7f1d1d',
          topShade: darkenHex(layer.primaryColor || '#7f1d1d', 0.75),
          bottomType: 'dhoti',
          bottomColor: layer.secondaryColor || '#f59e0b',
          bottomShade: darkenHex(layer.secondaryColor || '#f59e0b', 0.78),
          accentColor: layer.secondaryColor || '#f59e0b',
          shoeType: 'barefoot',
          shoeColor: '#b87950',
          kurta: true,
          longKurta: true,
          halfSleeve: true,
          beard: true,
          tilak: true,
          sashColor: layer.secondaryColor || '#f59e0b',
        };
        break;
      case 'horror-chudail':
      default:
        base = {
          resolvedId: 'horror-chudail',
          skin: '#cbd5e1',
          skinShade: '#94a3b8',
          hairColor: '#090d16',
          hairStyle: 'horror-long',
          topColor: '#4b5563',
          topShade: '#374151',
          bottomType: 'saree-tattered',
          bottomColor: layer.primaryColor || '#6b7280',
          bottomShade: darkenHex(layer.primaryColor || '#6b7280', 0.75),
          accentColor: '#374151',
          shoeType: 'barefoot',
          shoeColor: '#cbd5e1',
          female: true,
          halfSleeve: true,
          ghost: true,
          tattered: true,
        };
        break;
    }
  }

  // Apply Actor Customizer overrides cleanly
  if (layer.skinColor) {
    base.skin = layer.skinColor;
    base.skinShade = darkenHex(layer.skinColor, 0.8);
  }
  if (layer.glasses !== undefined) {
    base.glasses = layer.glasses;
  }
  if (layer.facialHair) {
    if (layer.facialHair === 'none') {
      base.mustache = 'none';
      base.beard = false;
    } else if (layer.facialHair === 'handlebar') {
      base.mustache = 'handlebar';
    } else if (layer.facialHair === 'villager-stubble') {
      base.mustache = 'thick';
    } else if (layer.facialHair === 'elder-beard') {
      base.beard = true;
    }
  }

  const outfit: CharacterOutfit = layer.outfit ?? 'default';
  if (outfit !== 'default') {
    if (outfit === 'chudail-horror') {
      base.ghost = true;
      base.tattered = true;
      base.bottomType = 'saree-tattered';
      base.female = true;
      base.bareChest = false;
      base.vestBanyan = false;
    } else if (outfit === 'saree') {
      base.bottomType = 'saree';
      base.female = true;
      base.bareChest = false;
      base.vestBanyan = false;
      base.jacketColor = undefined;
    } else if (outfit === 'kurta-dhoti') {
      base.bareChest = false;
      base.vestBanyan = false;
      base.kurta = true;
      base.longKurta = true;
      base.jacketColor = undefined;
      base.bottomType = 'dhoti';
    } else if (outfit === 'sadri-kurta') {
      base.bareChest = false;
      base.vestBanyan = false;
      base.kurta = true;
      base.longKurta = true;
      base.jacketColor = layer.secondaryColor || '#1e3a8a';
      base.jacketShade = darkenHex(base.jacketColor, 0.75);
      base.bottomType = 'dhoti';
    } else if (outfit === 'nehru-kurta') {
      base.bareChest = false;
      base.vestBanyan = false;
      base.kurta = true;
      base.longKurta = true;
      base.jacketColor = '#1e1b18';
      base.jacketShade = '#09090b';
      base.bottomType = 'pants';
    } else if (outfit === 'banyan-lungi') {
      base.bareChest = false;
      base.vestBanyan = true;
      base.jacketColor = undefined;
      base.bottomType = 'lungi';
    } else if (outfit === 'kurta-pajama') {
      base.bareChest = false;
      base.vestBanyan = false;
      base.kurta = true;
      base.longKurta = true;
      base.jacketColor = undefined;
      base.bottomType = 'pants';
    } else if (outfit === 'shirt-pant') {
      base.bareChest = false;
      base.vestBanyan = false;
      base.kurta = true;
      base.longKurta = false;
      base.jacketColor = undefined;
      base.bottomType = 'pants';
    } else if (outfit === 'constable-khaki') {
      base.bareChest = false;
      base.vestBanyan = false;
      base.constable = true;
      base.topColor = '#c29b61';
      base.topShade = '#9a7642';
      base.bottomType = 'pants';
      base.bottomColor = '#b58d52';
      base.bottomShade = '#8c6b39';
      base.shoeType = 'boots';
      base.shoeColor = '#18181b';
    } else if (outfit === 'salwar-suit') {
      base.bareChest = false;
      base.vestBanyan = false;
      base.kurta = true;
      base.longKurta = true;
      base.bottomType = 'pants';
    }
  }

  return base;
}

function transformPoint(
  ox: number,
  oy: number,
  rotRad: number,
  lx: number,
  ly: number,
): { x: number; y: number } {
  const c = Math.cos(rotRad);
  const s = Math.sin(rotRad);
  return {
    x: ox + lx * c - ly * s,
    y: oy + lx * s + ly * c,
  };
}

function degToRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

function drawRounded(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

const OUTLINE_INK = '#241d18';

function drawFootShape(
  ctx: CanvasRenderingContext2D,
  p: CharacterVisualProfile,
  isBack: boolean,
) {
  const footSkin = isBack ? p.skinShade : p.skin;
  ctx.lineWidth = 1.65;
  ctx.strokeStyle = OUTLINE_INK;

  if (p.shoeType === 'barefoot') {
    ctx.fillStyle = footSkin;
    ctx.beginPath();
    ctx.moveTo(-6, -1);
    ctx.lineTo(6, -1);
    ctx.quadraticCurveTo(18, 4, 22, 11);
    ctx.quadraticCurveTo(10, 14, -6, 13);
    ctx.quadraticCurveTo(-9, 7, -6, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Subtle toe line
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(13, 12);
    ctx.quadraticCurveTo(15, 8, 17, 12);
    ctx.stroke();
  } else if (p.shoeType === 'sandals') {
    ctx.fillStyle = footSkin;
    ctx.beginPath();
    ctx.moveTo(-6, -1);
    ctx.lineTo(6, -1);
    ctx.quadraticCurveTo(18, 4, 22, 10);
    ctx.quadraticCurveTo(10, 13, -6, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Sole + leather strap
    ctx.fillStyle = p.shoeColor;
    drawRounded(ctx, -7, 10, 30, 5, 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = p.shoeColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(2, 3);
    ctx.quadraticCurveTo(10, 5, 14, 10);
    ctx.stroke();
  } else {
    // Closed shoe / boot
    ctx.fillStyle = p.shoeColor;
    ctx.beginPath();
    ctx.moveTo(-7, -1);
    ctx.lineTo(7, -1);
    ctx.quadraticCurveTo(21, 3, 24, 11);
    ctx.lineTo(24, 14);
    ctx.lineTo(-7, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-7, 11);
    ctx.lineTo(24, 11);
    ctx.stroke();
  }
}

function drawArticulatedLeg(
  ctx: CanvasRenderingContext2D,
  p: CharacterVisualProfile,
  hipX: number,
  hipY: number,
  thighRad: number,
  calfRad: number,
  footRad: number,
  isBack: boolean,
) {
  const thighLen = 78;
  const calfLen = 78;
  const thighHalfW = p.plump ? 15.5 : p.female ? 12.5 : 13.5;
  const calfHalfW = p.plump ? 11.5 : 9.5;
  const clothFill = isBack ? p.bottomShade : p.bottomColor;
  const skinFill = isBack ? p.skinShade : p.skin;
  const foldColor = darkenHex(clothFill, 0.8);

  ctx.save();
  ctx.translate(hipX, hipY);
  ctx.rotate(thighRad);
  ctx.strokeStyle = OUTLINE_INK;
  ctx.lineWidth = 1.75;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Thigh segment (Dhoti / Lungi / Saree / Pants)
  if (p.bottomType === 'pants') {
    ctx.fillStyle = clothFill;
    ctx.beginPath();
    ctx.moveTo(-thighHalfW, -2);
    ctx.lineTo(thighHalfW + 1, -2);
    ctx.lineTo(calfHalfW + 2, thighLen + 2);
    ctx.lineTo(-calfHalfW - 1, thighLen + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Draped billowing cloth panel
    ctx.fillStyle = clothFill;
    ctx.beginPath();
    ctx.moveTo(-thighHalfW - 4, -3);
    ctx.quadraticCurveTo(0, -6, thighHalfW + 5, -3);
    ctx.quadraticCurveTo(thighHalfW + 7, thighLen * 0.5, thighHalfW + 2, thighLen + 2);
    ctx.lineTo(-thighHalfW - 2, thighLen + 2);
    ctx.quadraticCurveTo(-thighHalfW - 6, thighLen * 0.5, -thighHalfW - 4, -3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Vertical drapery pleat
    ctx.strokeStyle = foldColor;
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.quadraticCurveTo(2, thighLen * 0.5, 0, thighLen - 4);
    ctx.stroke();
  }

  // Calf / Shin at Knee Joint
  ctx.translate(0, thighLen);
  ctx.rotate(calfRad);
  ctx.strokeStyle = OUTLINE_INK;
  ctx.lineWidth = 1.75;

  if (p.bottomType === 'dhoti-short') {
    // Tucked dhoti stops at knee, muscular bare calf below
    ctx.fillStyle = clothFill;
    ctx.beginPath();
    ctx.moveTo(-thighHalfW - 1, -3);
    ctx.lineTo(thighHalfW + 1, -3);
    ctx.quadraticCurveTo(4, 14, -thighHalfW + 1, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = skinFill;
    ctx.beginPath();
    ctx.moveTo(-8, 6);
    ctx.lineTo(8, 6);
    ctx.quadraticCurveTo(10, calfLen * 0.45, 5.5, calfLen + 1);
    ctx.lineTo(-5.5, calfLen + 1);
    ctx.quadraticCurveTo(-9, calfLen * 0.45, -8, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (p.bottomType === 'dhoti') {
    // Full dhoti down to mid-shin, clean ankle below
    ctx.fillStyle = clothFill;
    ctx.beginPath();
    ctx.moveTo(-thighHalfW, -2);
    ctx.lineTo(thighHalfW, -2);
    ctx.quadraticCurveTo(14, calfLen * 0.55, 10, calfLen - 16);
    ctx.lineTo(-10, calfLen - 16);
    ctx.quadraticCurveTo(-14, calfLen * 0.55, -thighHalfW, -2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = skinFill;
    ctx.fillRect(-5.5, calfLen - 17, 11, 18);
    ctx.strokeRect(-5.5, calfLen - 17, 11, 18);
  } else if (p.bottomType === 'saree' || p.bottomType === 'saree-tattered' || p.bottomType === 'lungi') {
    ctx.fillStyle = clothFill;
    ctx.beginPath();
    ctx.moveTo(-thighHalfW - 1, -2);
    ctx.lineTo(thighHalfW + 2, -2);
    ctx.lineTo(thighHalfW + 3, calfLen - 3);
    ctx.lineTo(-thighHalfW - 2, calfLen - 3);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (p.bottomType === 'saree') {
      ctx.fillStyle = p.accentColor;
      ctx.fillRect(-thighHalfW - 2, calfLen - 12, thighHalfW * 2 + 5, 8);
      ctx.strokeRect(-thighHalfW - 2, calfLen - 12, thighHalfW * 2 + 5, 8);
    } else if (p.bottomType === 'saree-tattered') {
      ctx.fillStyle = clothFill;
      ctx.beginPath();
      ctx.moveTo(-thighHalfW - 2, calfLen - 8);
      ctx.lineTo(-8, calfLen + 4);
      ctx.lineTo(-1, calfLen - 7);
      ctx.lineTo(8, calfLen + 5);
      ctx.lineTo(thighHalfW + 3, calfLen - 8);
      ctx.stroke();
    }
  } else {
    // Pants / Pajama calf
    ctx.fillStyle = clothFill;
    ctx.beginPath();
    ctx.moveTo(-calfHalfW - 1, -2);
    ctx.lineTo(calfHalfW + 2, -2);
    ctx.lineTo(calfHalfW - 1, calfLen);
    ctx.lineTo(-calfHalfW + 1, calfLen);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Foot at Ankle Joint
  ctx.translate(0, calfLen);
  ctx.rotate(footRad);
  drawFootShape(ctx, p, isBack);

  ctx.restore();
}

function drawArticulatedArm(
  ctx: CanvasRenderingContext2D,
  p: CharacterVisualProfile,
  shX: number,
  shY: number,
  upperArmRad: number,
  forearmRad: number,
  handRad: number,
  isBack: boolean,
  time: number,
  isPlaying: boolean,
  attachedProp?: HandPropId,
) {
  const upperLen = 64;
  const foreLen = 56;
  const upperW = p.plump ? 10 : p.female ? 7.2 : 8.2;
  const foreW = p.plump ? 8 : p.female ? 5.8 : 6.8;
  const armSkin = isBack ? p.skinShade : p.skin;
  const sleeveFill =
    p.bareChest || p.vestBanyan ? armSkin : isBack ? p.topShade : p.topColor;
  const foreFill =
    p.bareChest || p.vestBanyan || p.halfSleeve
      ? armSkin
      : isBack
        ? p.topShade
        : p.topColor;

  ctx.save();
  ctx.translate(shX, shY);
  ctx.rotate(upperArmRad);
  ctx.strokeStyle = OUTLINE_INK;
  ctx.lineWidth = 1.75;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // UpperArm segment
  ctx.fillStyle = sleeveFill;
  ctx.beginPath();
  ctx.moveTo(-upperW, 0);
  ctx.quadraticCurveTo(0, -5, upperW, 0);
  ctx.lineTo(upperW - 1, upperLen);
  ctx.lineTo(-upperW + 1, upperLen);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rolled or crisp short-sleeve cuff if halfSleeve
  if (p.halfSleeve && !p.bareChest && !p.vestBanyan) {
    ctx.fillStyle = armSkin;
    ctx.beginPath();
    ctx.moveTo(-upperW + 1.5, upperLen * 0.72);
    ctx.lineTo(upperW - 1.5, upperLen * 0.72);
    ctx.lineTo(upperW - 1.5, upperLen + 1);
    ctx.lineTo(-upperW + 1.5, upperLen + 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Forearm at Elbow Joint
  ctx.translate(0, upperLen);
  ctx.rotate(forearmRad);
  ctx.fillStyle = foreFill;
  ctx.beginPath();
  ctx.moveTo(-foreW - 1, -2);
  ctx.lineTo(foreW + 1, -2);
  ctx.lineTo(foreW - 1.5, foreLen);
  ctx.lineTo(-foreW + 1.5, foreLen);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (!p.halfSleeve && !p.bareChest && !p.vestBanyan && p.resolvedId === 'shopkeeper-seth') {
    // Rolled shirt cuff accent near elbow
    ctx.fillStyle = isBack ? p.topShade : p.topColor;
    drawRounded(ctx, -foreW - 2, -2, (foreW + 2) * 2, 11, 3);
    ctx.fill();
    ctx.stroke();
  }

  // Hand at Wrist Joint (articulated palm + thumb + fingers)
  ctx.translate(0, foreLen);
  ctx.rotate(handRad);
  ctx.fillStyle = armSkin;
  ctx.beginPath();
  ctx.moveTo(-4.5, -1);
  ctx.lineTo(5, -1);
  ctx.quadraticCurveTo(8, 7, 6.5, 16);
  ctx.quadraticCurveTo(4, 23, 0.5, 22);
  ctx.quadraticCurveTo(-3, 21, -5, 14);
  ctx.lineTo(-7, 9);
  ctx.quadraticCurveTo(-8.5, 5, -4.5, -1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle finger separation creases
  ctx.strokeStyle = p.skinShade;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-1, 11);
  ctx.lineTo(-0.5, 20);
  ctx.moveTo(2, 10.5);
  ctx.lineTo(2.5, 20);
  ctx.stroke();

  // Hand Bone Prop Socket
  if (attachedProp && attachedProp !== 'none') {
    ctx.save();
    ctx.translate(1, 10);
    ctx.rotate(-(upperArmRad + forearmRad + handRad) * 0.55);
    drawHandPropAtSocket(ctx, attachedProp, time, isPlaying, 0.92);
    ctx.restore();
  }

  ctx.restore();
}

function drawTorsoAndGarments(
  ctx: CanvasRenderingContext2D,
  p: CharacterVisualProfile,
  pelvisX: number,
  pelvisY: number,
  pelvisRad: number,
  ltX: number,
  ltY: number,
  ltRad: number,
  utX: number,
  utY: number,
  utRad: number,
  breathScaleY: number,
  isBack: boolean,
) {
  const wScale = p.plump ? 1.24 : p.female ? 0.9 : 1.0;
  const bellyBulge = p.plump ? 9 : 0;
  const chestHalfW = 26 * wScale;
  const waistHalfW = 22 * wScale + (p.plump ? 6 : p.female ? -2.5 : 0);
  const hipHalfW = 24 * wScale + (p.female ? 2.5 : 0);

  ctx.strokeStyle = OUTLINE_INK;
  ctx.lineWidth = 1.85;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 1. PELVIS
  ctx.save();
  ctx.translate(pelvisX, pelvisY);
  ctx.rotate(pelvisRad);
  ctx.fillStyle = p.bottomColor;
  ctx.beginPath();
  ctx.moveTo(-hipHalfW, -11);
  ctx.lineTo(hipHalfW + bellyBulge * 0.3, -11);
  ctx.lineTo(hipHalfW + 3, 16);
  ctx.lineTo(-hipHalfW - 3, 16);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (p.sashColor) {
    ctx.fillStyle = p.sashColor;
    drawRounded(ctx, -hipHalfW - 1, -13, hipHalfW * 2 + 3, 10, 3);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // 2. LOWER TORSO (Lumbar / Waist / Kurta Lower Skirt)
  ctx.save();
  ctx.translate(ltX, ltY);
  ctx.rotate(ltRad);
  const lowerTopFill = p.bareChest ? p.skin : p.topColor;
  const lowerHemY = p.longKurta ? 24 : 8;

  if (p.bareChest) {
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.moveTo(-waistHalfW, -58);
    ctx.lineTo(waistHalfW, -58);
    ctx.lineTo(hipHalfW, 4);
    ctx.lineTo(-hipHalfW, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.fillStyle = lowerTopFill;
    ctx.beginPath();
    ctx.moveTo(-waistHalfW, -58);
    ctx.lineTo(waistHalfW + bellyBulge * 0.45, -58);
    ctx.quadraticCurveTo(
      hipHalfW + bellyBulge,
      -26,
      hipHalfW + 4 + bellyBulge * 0.3,
      lowerHemY,
    );
    ctx.lineTo(-hipHalfW - 3, lowerHemY);
    ctx.quadraticCurveTo(-waistHalfW - 2, -26, -waistHalfW, -58);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (p.longKurta) {
      // Side slit (chaak) fold on kurta
      ctx.strokeStyle = p.topShade;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(-hipHalfW + 2, 2);
      ctx.lineTo(-hipHalfW - 2, lowerHemY - 1);
      ctx.stroke();
      ctx.strokeStyle = OUTLINE_INK;
      ctx.lineWidth = 1.85;
    }
    if (p.jacketColor) {
      ctx.fillStyle = p.jacketColor;
      ctx.beginPath();
      ctx.moveTo(-waistHalfW, -58);
      ctx.lineTo(waistHalfW + 1, -58);
      ctx.lineTo(hipHalfW + 2, 4);
      ctx.lineTo(-hipHalfW - 1, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (!isBack) {
        ctx.strokeStyle = p.jacketShade || OUTLINE_INK;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(4, -58);
        ctx.lineTo(4, 4);
        ctx.stroke();
        ctx.strokeStyle = OUTLINE_INK;
        ctx.lineWidth = 1.85;
      }
    }
    if (p.constable) {
      ctx.fillStyle = '#452815';
      drawRounded(ctx, -hipHalfW - 1, -6, hipHalfW * 2 + 2, 10, 2);
      ctx.fill();
      ctx.stroke();
      if (!isBack) {
        ctx.fillStyle = '#fbbf24';
        drawRounded(ctx, 0, -7, 10, 12, 2);
        ctx.fill();
        ctx.stroke();
      }
    }
    if (p.female) {
      // Saree pleated waist wrap over lower torso
      ctx.fillStyle = p.bottomColor;
      ctx.beginPath();
      ctx.moveTo(-waistHalfW, -58);
      ctx.lineTo(waistHalfW + 1, -58);
      ctx.lineTo(hipHalfW + 2, 8);
      ctx.lineTo(-hipHalfW - 2, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();

  // 3. UPPER TORSO (Chest / Shoulders / Jacket / Saree Pallu)
  ctx.save();
  ctx.translate(utX, utY);
  ctx.rotate(utRad);
  ctx.scale(1, breathScaleY);

  if (p.bareChest) {
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.moveTo(-chestHalfW, -68);
    ctx.quadraticCurveTo(0, -74, chestHalfW, -68);
    ctx.lineTo(waistHalfW, 1);
    ctx.lineTo(-waistHalfW, 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (!isBack) {
      ctx.strokeStyle = p.skinShade;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-10, -54);
      ctx.quadraticCurveTo(2, -48, 12, -54);
      ctx.moveTo(-14, -36);
      ctx.quadraticCurveTo(-4, -31, 2, -37);
      ctx.quadraticCurveTo(8, -31, 16, -37);
      ctx.stroke();
    }
  } else if (p.vestBanyan) {
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.moveTo(-chestHalfW, -68);
    ctx.quadraticCurveTo(0, -74, chestHalfW, -68);
    ctx.lineTo(waistHalfW, 1);
    ctx.lineTo(-waistHalfW, 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = p.topColor;
    ctx.beginPath();
    ctx.moveTo(-17, -69);
    ctx.lineTo(-9, -69);
    ctx.quadraticCurveTo(2, -50, 11, -69);
    ctx.lineTo(18, -68);
    ctx.lineTo(waistHalfW, 1);
    ctx.lineTo(-waistHalfW, 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    const grad = ctx.createLinearGradient(-chestHalfW, -68, chestHalfW, 0);
    grad.addColorStop(0, p.topColor);
    grad.addColorStop(1, p.topShade);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-chestHalfW, -68);
    ctx.quadraticCurveTo(0, -74, chestHalfW, -68);
    ctx.lineTo(waistHalfW + bellyBulge * 0.45, 1);
    ctx.lineTo(-waistHalfW, 1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    if (p.kurta && !isBack) {
      ctx.strokeStyle = OUTLINE_INK;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-8, -70);
      ctx.lineTo(4, -59);
      ctx.lineTo(12, -70);
      ctx.moveTo(4, -59);
      ctx.lineTo(4, -22);
      ctx.stroke();
      ctx.fillStyle = p.topShade;
      [-51, -40, -29].forEach((by) => {
        ctx.beginPath();
        ctx.arc(4, by, 1.3, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    if (p.jacketColor) {
      ctx.fillStyle = p.jacketColor;
      ctx.beginPath();
      ctx.moveTo(-chestHalfW + 4, -69);
      ctx.lineTo(-6, -69);
      ctx.lineTo(4, -53);
      ctx.lineTo(12, -69);
      ctx.lineTo(chestHalfW - 4, -68);
      ctx.lineTo(waistHalfW + 1, 1);
      ctx.lineTo(-waistHalfW, 1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (!isBack) {
        ctx.strokeStyle = p.jacketShade || OUTLINE_INK;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(4, -53);
        ctx.lineTo(4, 1);
        ctx.stroke();
        // Jacket buttons & pocket
        ctx.fillStyle = '#94a3b8';
        [-43, -29, -15].forEach((by) => {
          ctx.beginPath();
          ctx.arc(7, by, 1.5, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.strokeStyle = OUTLINE_INK;
        ctx.lineWidth = 1.2;
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(10, -45, 9, 3.5);
        ctx.strokeRect(10, -45, 9, 3.5);
      }
    }

    if (p.constable) {
      ctx.fillStyle = p.topShade;
      drawRounded(ctx, -chestHalfW + 2, -70, 12, 5, 2);
      drawRounded(ctx, chestHalfW - 14, -70, 12, 5, 2);
      ctx.fill();
      ctx.stroke();
      if (!isBack) {
        drawRounded(ctx, -16, -49, 12, 13, 2);
        drawRounded(ctx, 8, -49, 12, 13, 2);
        ctx.fill();
        ctx.stroke();
      }
    }

    if (p.female && !isBack) {
      // Saree diagonal pallu over shoulder with gold zari trim & crisp folds
      ctx.fillStyle = p.bottomColor;
      ctx.beginPath();
      ctx.moveTo(-21, -69);
      ctx.lineTo(22, 1);
      ctx.lineTo(6, 1);
      ctx.lineTo(-23, -46);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = p.bottomShade;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-19, -60);
      ctx.lineTo(14, -2);
      ctx.moveTo(-21, -52);
      ctx.lineTo(10, 0);
      ctx.stroke();

      ctx.fillStyle = p.accentColor;
      ctx.beginPath();
      ctx.moveTo(-17, -69);
      ctx.lineTo(22, 1);
      ctx.lineTo(17, 1);
      ctx.lineTo(-21, -67);
      ctx.closePath();
      ctx.fill();
    }

    if (p.tattered) {
      ctx.fillStyle = '#eab308';
      ctx.globalAlpha = 0.7;
      ctx.fillRect(6, -34, 8, 9);
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#443829';
      ctx.beginPath();
      ctx.ellipse(-6, -18, 5, 8, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (p.resolvedId === 'tantrik-baba' && !isBack) {
    ctx.fillStyle = '#92400e';
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.arc(i * 4.5, -55 + Math.abs(i) * -1.2, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawFaceMouth(
  ctx: CanvasRenderingContext2D,
  expr: CharacterExpression,
  activeViseme: VisemeShape | null,
  openVal: number,
  isGhost: boolean,
) {
  ctx.save();
  ctx.translate(9, -12);
  ctx.strokeStyle = OUTLINE_INK;
  ctx.lineWidth = 1.55;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const vis = activeViseme && activeViseme !== 'rest' ? activeViseme : null;
  if (vis && vis !== 'M') {
    if (vis === 'A') {
      const ry = 3.6 + openVal * 3.8;
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.2, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-4, -ry + 0.5, 8, 2);
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.ellipse(0, ry * 0.45, 3.6, ry * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (vis === 'E' || vis === 'I') {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.5, vis === 'E' ? 3.2 : 2.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // O / U
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.ellipse(0, 0, vis === 'O' ? 4.2 : 3, vis === 'O' ? 5 : 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (expr === 'scared' || expr === 'surprised') {
    ctx.fillStyle = '#450a0a';
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.8, 6.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-3.2, -5.2, 6.4, 2);
  } else if (expr === 'angry') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-6, 2);
    ctx.lineTo(-2.5, -2);
    ctx.lineTo(2.5, -2);
    ctx.lineTo(6, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (expr === 'sad') {
    ctx.beginPath();
    ctx.moveTo(-5.5, 2.5);
    ctx.quadraticCurveTo(0, -2.5, 5.5, 2.5);
    ctx.stroke();
  } else if (expr === 'spooky' || isGhost) {
    ctx.fillStyle = '#450a0a';
    ctx.beginPath();
    ctx.moveTo(-6, -1);
    ctx.lineTo(-3, 3.5);
    ctx.lineTo(0, 0);
    ctx.lineTo(3, 3.5);
    ctx.lineTo(6, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (expr === 'happy') {
    ctx.beginPath();
    ctx.moveTo(-5.5, -1);
    ctx.quadraticCurveTo(0, 4, 6, -1.5);
    ctx.stroke();
  } else {
    // Neutral / M
    ctx.beginPath();
    ctx.moveTo(-5.5, 0);
    ctx.quadraticCurveTo(0, 1.8, 5.5, -0.5);
    ctx.stroke();
  }
  ctx.restore();
}

function drawNeckAndHead(
  ctx: CanvasRenderingContext2D,
  p: CharacterVisualProfile,
  layer: CharacterLayer,
  utX: number,
  utY: number,
  utRad: number,
  neckRad: number,
  headRad: number,
  expr: CharacterExpression,
  activeViseme: VisemeShape | null,
  openVal: number,
  time: number,
  isPlaying: boolean,
  isBack: boolean,
  isSide: boolean,
) {
  ctx.save();
  ctx.translate(utX, utY);
  ctx.rotate(utRad);
  ctx.translate(0, -68); // Neck origin at top of upperTorso
  ctx.rotate(neckRad);

  // NECK
  ctx.strokeStyle = OUTLINE_INK;
  ctx.lineWidth = 1.75;
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.moveTo(-7, 2);
  ctx.lineTo(-6.5, -18);
  ctx.lineTo(7, -18);
  ctx.lineTo(8, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Chin shadow on neck
  ctx.fillStyle = p.skinShade;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.moveTo(-6.5, -18);
  ctx.quadraticCurveTo(1, -11, 7, -18);
  ctx.lineTo(7, -10);
  ctx.quadraticCurveTo(0, -8, -6.5, -13);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // HEAD
  ctx.translate(0, -17);
  ctx.rotate(headRad);

  if (isBack) {
    ctx.fillStyle = p.hairStyle === 'bald-white-sides' ? p.skin : p.hairColor;
    ctx.beginPath();
    ctx.ellipse(0, -29, 21, 29, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (p.hairStyle === 'bald-white-sides') {
      ctx.fillStyle = p.hairColor;
      ctx.beginPath();
      ctx.arc(0, -23, 21, 0, Math.PI);
      ctx.fill();
      ctx.stroke();
    }
    if (p.hairStyle === 'bun') {
      ctx.fillStyle = p.hairColor;
      ctx.beginPath();
      ctx.arc(0, -24, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // Realistic 1:6.5 3/4 Sculpted Head Contour (height 60px: y=0 chin to y=-60 crown)
  const cheekPad = p.plump ? 3.5 : 0;
  const hGrad = ctx.createLinearGradient(-20, -56, 22, -4);
  hGrad.addColorStop(0, p.skin);
  hGrad.addColorStop(1, p.skinShade);
  ctx.fillStyle = hGrad;
  ctx.beginPath();
  ctx.moveTo(-17 - cheekPad * 0.5, -44);
  ctx.quadraticCurveTo(-21 - cheekPad, -26, -15 - cheekPad * 0.5, -10);
  ctx.quadraticCurveTo(-4, 2, 7 + cheekPad * 0.3, 1);
  ctx.quadraticCurveTo(18 + cheekPad, -1, 21 + cheekPad * 0.4, -18);
  ctx.quadraticCurveTo(23, -34, 19, -48);
  ctx.quadraticCurveTo(10, -61, -6, -60);
  ctx.quadraticCurveTo(-16, -58, -17 - cheekPad * 0.5, -44);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Near Ear (-X side)
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.ellipse(-18 - cheekPad * 0.3, -27, 4.2, 7.5, -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = p.skinShade;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.arc(-18 - cheekPad * 0.3, -27, 2.2, -1.2, 1.4);
  ctx.stroke();
  ctx.strokeStyle = OUTLINE_INK;
  ctx.lineWidth = 1.75;

  const shiftX = isSide ? 4 : 0;

  // EYES & EYEBROWS (at mid-head y = -31)
  const eyeY = -31;
  const blink = Boolean(layer.rigOffsets?.blink) || (isPlaying && Math.sin(time * 1.95) > 0.965);
  const isGhostEyes =
    p.ghost || layer.eyeStyle === 'glowing-ghost' || expr === 'spooky';
  const isScared = expr === 'scared' || layer.eyeStyle === 'wide-scared';
  const isAngry = expr === 'angry' || layer.eyeStyle === 'angry-brows';
  const isSad = expr === 'sad' || layer.eyeStyle === 'sad-droop';
  const isCool = expr === 'cool';

  if (isCool) {
    ctx.fillStyle = '#0f172a';
    drawRounded(ctx, -3 + shiftX, eyeY - 5, 11, 8, 2);
    drawRounded(ctx, 11 + shiftX, eyeY - 5, 10, 8, 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(8 + shiftX, eyeY - 2);
    ctx.lineTo(11 + shiftX, eyeY - 2);
    ctx.moveTo(-3 + shiftX, eyeY - 2);
    ctx.lineTo(-16, eyeY - 3);
    ctx.stroke();
  } else if (isGhostEyes) {
    ctx.save();
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(2 + shiftX, eyeY, 4.8, 3.6, 0, 0, Math.PI * 2);
    ctx.ellipse(15 + shiftX, eyeY, 4.1, 3.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#e0f2fe';
    ctx.shadowBlur = 9;
    ctx.beginPath();
    ctx.arc(2.5 + shiftX, eyeY, 2.7, 0, Math.PI * 2);
    ctx.arc(15 + shiftX, eyeY, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (blink) {
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-2 + shiftX, eyeY);
    ctx.quadraticCurveTo(2.5 + shiftX, eyeY + 2, 7 + shiftX, eyeY);
    ctx.moveTo(11 + shiftX, eyeY);
    ctx.quadraticCurveTo(15 + shiftX, eyeY + 2, 18.5 + shiftX, eyeY);
    ctx.stroke();
  } else {
    const rxNear = isScared ? 4.6 : 4;
    const ryNear = isScared ? 4.6 : isSad ? 2.8 : 3.2;
    const rxFar = isScared ? 3.9 : 3.3;
    const ryFar = isScared ? 4.2 : isSad ? 2.6 : 3;

    ctx.fillStyle = '#ffffff';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.ellipse(2.5 + shiftX, eyeY, rxNear, ryNear, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(15 + shiftX, eyeY, rxFar, ryFar, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const jitter = isScared && isPlaying ? Math.sin(time * 26) * 0.7 : 0;
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.arc(3.3 + shiftX + jitter, eyeY, isScared ? 1.5 : 1.9, 0, Math.PI * 2);
    ctx.arc(15.5 + shiftX + jitter, eyeY, isScared ? 1.3 : 1.7, 0, Math.PI * 2);
    ctx.fill();

    // Catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(3.8 + shiftX, eyeY - 0.7, 0.7, 0, Math.PI * 2);
    ctx.arc(16 + shiftX, eyeY - 0.7, 0.6, 0, Math.PI * 2);
    ctx.fill();

    if (p.female) {
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-1.5 + shiftX, eyeY - 2);
      ctx.quadraticCurveTo(2.5 + shiftX, eyeY - 4, 6.5 + shiftX, eyeY - 1.5);
      ctx.stroke();
    }
  }

  // EYEBROWS
  const browColor =
    p.hairStyle === 'bald-white-sides' || p.hairStyle === 'grey-swept' ? p.hairColor : '#18181b';
  ctx.strokeStyle = browColor;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  if (isAngry) {
    ctx.moveTo(-2 + shiftX, eyeY - 7.5);
    ctx.lineTo(7 + shiftX, eyeY - 4.5);
    ctx.moveTo(19 + shiftX, eyeY - 7.5);
    ctx.lineTo(11 + shiftX, eyeY - 4.5);
  } else if (isSad) {
    ctx.moveTo(-2 + shiftX, eyeY - 5);
    ctx.lineTo(6.5 + shiftX, eyeY - 8);
    ctx.moveTo(11.5 + shiftX, eyeY - 8);
    ctx.lineTo(19 + shiftX, eyeY - 5);
  } else if (isScared) {
    ctx.moveTo(-2 + shiftX, eyeY - 7);
    ctx.quadraticCurveTo(2.5 + shiftX, eyeY - 11, 7 + shiftX, eyeY - 7);
    ctx.moveTo(11 + shiftX, eyeY - 7);
    ctx.quadraticCurveTo(15 + shiftX, eyeY - 11, 19 + shiftX, eyeY - 7);
  } else {
    ctx.moveTo(-2 + shiftX, eyeY - 6);
    ctx.quadraticCurveTo(2.5 + shiftX, eyeY - 8, 7 + shiftX, eyeY - 5.5);
    ctx.moveTo(11 + shiftX, eyeY - 5.5);
    ctx.quadraticCurveTo(15 + shiftX, eyeY - 8, 18.5 + shiftX, eyeY - 6);
  }
  ctx.stroke();

  // 3/4 NOSE
  ctx.strokeStyle = OUTLINE_INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(10.5 + shiftX, -30);
  ctx.lineTo(13.5 + shiftX, -21);
  ctx.lineTo(9 + shiftX, -19);
  ctx.stroke();

  // GLASSES (Masterji / Custom)
  if (p.glasses) {
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(2.5 + shiftX, eyeY, 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(15 + shiftX, eyeY, 5.2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(8.5 + shiftX, eyeY);
    ctx.lineTo(10 + shiftX, eyeY);
    ctx.moveTo(-3.5 + shiftX, eyeY);
    ctx.lineTo(-16, eyeY - 1);
    ctx.stroke();
  }

  // BINDI / TILAK
  if (p.bindi && !p.ghost) {
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(9.5 + shiftX, -39, 1.9, 0, Math.PI * 2);
    ctx.fill();
  }
  if (p.tilak) {
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(6 + shiftX, -43);
    ctx.lineTo(13 + shiftX, -43);
    ctx.moveTo(6.5 + shiftX, -40);
    ctx.lineTo(12.5 + shiftX, -40);
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(9.5 + shiftX, -37.5, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // MOUTH (Neutral, A/E/I/O/U Lip-Sync, Scared, Angry, Sad)
  drawFaceMouth(ctx, expr, activeViseme, openVal, Boolean(p.ghost));

  // FACIAL HAIR (drawn slightly above upper lip line!)
  if (p.mustache && p.mustache !== 'none') {
    ctx.fillStyle = browColor;
    ctx.strokeStyle = OUTLINE_INK;
    ctx.lineWidth = 1;
    if (p.mustache === 'handlebar') {
      ctx.beginPath();
      ctx.moveTo(9 + shiftX, -17);
      ctx.quadraticCurveTo(2 + shiftX, -20, -3 + shiftX, -13);
      ctx.quadraticCurveTo(3 + shiftX, -13, 9 + shiftX, -15);
      ctx.quadraticCurveTo(15 + shiftX, -13, 20 + shiftX, -14);
      ctx.quadraticCurveTo(16 + shiftX, -20, 9 + shiftX, -17);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(2 + shiftX, -15);
      ctx.quadraticCurveTo(9.5 + shiftX, -20, 17 + shiftX, -15.5);
      ctx.quadraticCurveTo(9.5 + shiftX, -13.5, 2 + shiftX, -15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }
  if (p.beard) {
    ctx.fillStyle = p.hairColor;
    ctx.strokeStyle = OUTLINE_INK;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-9, -15);
    ctx.quadraticCurveTo(6, 12, 20, -14);
    ctx.quadraticCurveTo(7, -1, -9, -15);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // HAIR & HEADGEAR (supports preset + customizer headwear)
  const hw: CharacterHeadwear = layer.headwear ?? 'default';
  ctx.strokeStyle = OUTLINE_INK;
  ctx.lineWidth = 1.75;

  if (hw === 'bald') {
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(-4, -52, 6, 2.5, -0.35, 0, Math.PI * 2);
    ctx.fill();
  } else if (hw === 'pagdi-rajasthani' || hw === 'pagdi-white') {
    ctx.fillStyle = hw === 'pagdi-white' ? '#f8fafc' : '#f59e0b';
    ctx.beginPath();
    ctx.ellipse(0, -54, 24, 11, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = hw === 'pagdi-white' ? '#cbd5e1' : '#dc2626';
    ctx.beginPath();
    ctx.ellipse(1, -60, 18, 8, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (hw === 'constable-cap' || (hw === 'default' && p.hairStyle === 'constable-cap')) {
    ctx.fillStyle = p.hairColor;
    ctx.beginPath();
    ctx.arc(0, -42, 20, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c29b61';
    ctx.beginPath();
    ctx.ellipse(0, -58, 25, 10, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-20, -52, 40, 5);
    ctx.strokeRect(-20, -52, 40, 5);
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(-4, -47);
    ctx.lineTo(27, -45);
    ctx.quadraticCurveTo(23, -39, 4, -42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(6, -59, 3.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (hw === 'gamcha' || (hw === 'default' && p.hairStyle === 'gamcha')) {
    ctx.fillStyle = p.hairColor;
    ctx.beginPath();
    ctx.moveTo(-21, -36);
    ctx.quadraticCurveTo(-20, -64, 4, -64);
    ctx.quadraticCurveTo(22, -62, 21, -39);
    ctx.quadraticCurveTo(4, -47, -21, -36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Pink/coral tied gamcha headband
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.moveTo(-22, -45);
    ctx.quadraticCurveTo(0, -58, 23, -44);
    ctx.lineTo(21, -35);
    ctx.quadraticCurveTo(0, -47, -21, -35);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.moveTo(-21, -37);
    ctx.quadraticCurveTo(-30, -30, -26, -20);
    ctx.lineTo(-19, -24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (hw === 'long-horror-hair' || (hw === 'default' && p.hairStyle === 'horror-long')) {
    const wind = isPlaying ? Math.sin(time * 5.2) * 5 : 0;
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.moveTo(-22, -38);
    ctx.quadraticCurveTo(-24, -67, 2, -67);
    ctx.quadraticCurveTo(24, -64, 22, -39);
    ctx.lineTo(29 + wind, 18);
    ctx.lineTo(20, 6);
    ctx.lineTo(17, -38);
    ctx.quadraticCurveTo(2, -45, -14, -39);
    ctx.lineTo(-18, 12);
    ctx.lineTo(-29 + wind, 22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (hw === 'default' && p.hairStyle === 'bald-white-sides') {
    // Sarpanch / Elder white hair on sides & back with smooth bald dome
    ctx.fillStyle = p.hairColor;
    ctx.beginPath();
    ctx.moveTo(-20, -44);
    ctx.quadraticCurveTo(-24, -32, -20, -21);
    ctx.lineTo(-15, -23);
    ctx.quadraticCurveTo(-17, -33, -14, -44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(19, -46);
    ctx.quadraticCurveTo(23, -38, 21, -31);
    ctx.lineTo(17, -33);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.ellipse(-4, -52, 6, 2.5, -0.35, 0, Math.PI * 2);
    ctx.fill();
  } else if (hw === 'bun' || hw === 'long-braid' || (hw === 'default' && (p.hairStyle === 'bun' || p.hairStyle === 'sage-bun'))) {
    ctx.fillStyle = p.hairColor;
    if (p.hairStyle === 'sage-bun') {
      ctx.beginPath();
      ctx.arc(-4, -64, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (hw === 'long-braid') {
      drawRounded(ctx, -23, -24, 9, 34, 4);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(-22, -31, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-21, -36);
    ctx.quadraticCurveTo(-21, -64, 3, -64);
    ctx.quadraticCurveTo(22, -62, 21, -39);
    ctx.quadraticCurveTo(3, -48, -21, -36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (hw === 'spiky') {
    ctx.fillStyle = p.hairColor;
    ctx.beginPath();
    ctx.moveTo(-21, -38);
    ctx.lineTo(-18, -68);
    ctx.lineTo(-4, -57);
    ctx.lineTo(5, -71);
    ctx.lineTo(13, -57);
    ctx.lineTo(22, -65);
    ctx.lineTo(21, -39);
    ctx.quadraticCurveTo(0, -49, -21, -38);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Realistic parted hair (youth / masterji / seth / villager)
    ctx.fillStyle = p.hairColor;
    ctx.beginPath();
    ctx.moveTo(-21, -36);
    ctx.quadraticCurveTo(-22, -65, 3, -65);
    ctx.quadraticCurveTo(23, -63, 22, -40);
    ctx.quadraticCurveTo(6, -51, -10, -44);
    ctx.quadraticCurveTo(-16, -39, -21, -36);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Mythology golden crown / crescent
  if (p.mythologyId) {
    if (p.mythologyId === 'shiva') {
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(8, -66, 5.5, 0.4, Math.PI * 1.45);
      ctx.fill();
    } else if (p.mythologyId !== 'zeus' && p.mythologyId !== 'anubis') {
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(-16, -56);
      ctx.lineTo(-9, -71);
      ctx.lineTo(2, -83);
      ctx.lineTo(13, -71);
      ctx.lineTo(18, -56);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}

/**
 * Draws a tall 1:6.5 proportioned, 3/4 perspective 2D Indian cartoon character
 * driven by the 12-bone articulated humanoid skeletal solver.
 */
export function drawIndian34Character(
  ctx: CanvasRenderingContext2D,
  layer: CharacterLayer,
  time: number,
  isPlaying: boolean,
  lipSample: MouthSample | null,
  drawToolOverlay?: (
    ctx: CanvasRenderingContext2D,
    activeTool: string,
    tint: string | undefined,
    time: number,
    isPlaying: boolean,
  ) => void,
): void {
  const profile = resolveProfile(layer);
  const activeExpression = resolveEmotionAtTime(layer, time);
  const activeAngle = resolveAngleAtTime(layer, time);
  const isBack = activeAngle === 'back';
  const isSide = activeAngle === 'side';
  const angleScaleX = isSide ? 0.86 : activeAngle === 'front' ? 1.03 : 1;

  const mocap = computeAutoSyncMotion(time, isPlaying, lipSample?.openness ?? 0, layer);
  const skel = solveToonCraft12BoneCharacterPose(layer, time, isPlaying, lipSample, mocap, activeExpression, {
    isGhost: Boolean(profile.ghost),
  });

  const activeViseme: VisemeShape | null =
    layer.rigOffsets?.liveViseme && layer.rigOffsets.liveViseme !== 'rest'
      ? layer.rigOffsets.liveViseme
      : lipSample
        ? lipSample.viseme
        : activeExpression === 'talking' ||
            layer.pose === 'talk' ||
            layer.skeletalClipId === 'walk-with-talk' ||
            (isPlaying && layer.animateTalk)
          ? (['A', 'E', 'O', 'I', 'U'][Math.floor(time * 10) % 5] as VisemeShape)
          : null;

  const openVal = lipSample?.openness ?? 0.65;
  const wScale = profile.plump ? 1.24 : profile.female ? 0.9 : 1.0;

  // Resolve 12-Bone World Chain Transforms
  const pelvisX = skel.pelvisSwayX;
  const pelvisY = 24 + skel.pelvisBobY;
  const pRad = degToRad(skel.pelvisDeg);

  const ltOrigin = transformPoint(pelvisX, pelvisY, pRad, 0, -10);
  const ltRad = pRad + degToRad(skel.lowerTorsoDeg);

  const utOrigin = transformPoint(ltOrigin.x, ltOrigin.y, ltRad, 0, -58);
  const utRad = ltRad + degToRad(skel.upperTorsoDeg);

  const backHip = transformPoint(pelvisX, pelvisY, pRad, 9 * wScale, 2);
  const frontHip = transformPoint(pelvisX, pelvisY, pRad, -9 * wScale, 2);
  const backShoulder = transformPoint(utOrigin.x, utOrigin.y, utRad, 21 * wScale, -60);
  const frontShoulder = transformPoint(utOrigin.x, utOrigin.y, utRad, -21 * wScale, -60);

  ctx.save();
  ctx.scale(angleScaleX, 1);

  // Ground contact shadow (stays anchored at ground level y = +194)
  const shadowScale = Math.max(0.65, 1 - Math.abs(skel.pelvisBobY) * 0.012);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
  ctx.beginPath();
  ctx.ellipse(pelvisX * 0.4, 194, 44 * shadowScale * wScale, 9.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // 1. Back Leg (Thigh -> Calf -> Foot)
  drawArticulatedLeg(
    ctx,
    profile,
    backHip.x,
    backHip.y,
    pRad + degToRad(skel.leftThighDeg),
    degToRad(skel.leftCalfDeg),
    degToRad(skel.leftFootDeg),
    true,
  );

  // 2. Back Arm (UpperArm -> Forearm -> Hand + Left Hand Prop)
  drawArticulatedArm(
    ctx,
    profile,
    backShoulder.x,
    backShoulder.y,
    utRad + degToRad(skel.leftUpperArmDeg),
    degToRad(skel.leftForearmDeg),
    degToRad(skel.leftHandDeg),
    true,
    time,
    isPlaying,
    layer.handProps?.left,
  );

  // 3. Pelvis + LowerTorso + UpperTorso
  drawTorsoAndGarments(
    ctx,
    profile,
    pelvisX,
    pelvisY,
    pRad,
    ltOrigin.x,
    ltOrigin.y,
    ltRad,
    utOrigin.x,
    utOrigin.y,
    utRad,
    skel.breathScaleY,
    isBack,
  );

  // 4. Neck + Head + Facial Expressions + Lip-Sync
  drawNeckAndHead(
    ctx,
    profile,
    layer,
    utOrigin.x,
    utOrigin.y,
    utRad,
    degToRad(skel.neckDeg),
    degToRad(skel.headDeg),
    activeExpression,
    activeViseme,
    openVal,
    time,
    isPlaying,
    isBack,
    isSide,
  );

  // 5. Front Leg (Thigh -> Calf -> Foot)
  drawArticulatedLeg(
    ctx,
    profile,
    frontHip.x,
    frontHip.y,
    pRad + degToRad(skel.rightThighDeg),
    degToRad(skel.rightCalfDeg),
    degToRad(skel.rightFootDeg),
    false,
  );

  // 6. Front Arm (UpperArm -> Forearm -> Hand + Right Hand Prop)
  drawArticulatedArm(
    ctx,
    profile,
    frontShoulder.x,
    frontShoulder.y,
    utRad + degToRad(skel.rightUpperArmDeg),
    degToRad(skel.rightForearmDeg),
    degToRad(skel.rightHandDeg),
    false,
    time,
    isPlaying,
    layer.handProps?.right,
  );

  // Interactive Prop / Vehicle Overlay (if driving tractor/car or using plough/shovel/matka)
  if (skel.activeTool !== 'none' && drawToolOverlay) {
    ctx.save();
    ctx.translate(0, 72);
    drawToolOverlay(ctx, skel.activeTool, layer.interactTint, time, isPlaying);
    ctx.restore();
  }

  ctx.restore();
}
