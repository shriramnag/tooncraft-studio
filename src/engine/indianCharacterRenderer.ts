import type {
  CharacterExpression,
  CharacterHeadwear,
  CharacterLayer,
  CharacterOutfit,
  HandGesturePose,
  HandPropId,
  VisemeShape,
} from '../types/studio';
import { resolvePoseAtTime } from './animation';
import { evaluateWalkPath } from './cameraAndWalkPaths';
import { getOrCreateCachedPartTexture } from './characterAssembler';
import type { MouthSample } from './lipsync';
import { computeAutoSyncMotion } from './mocap';
import { solveToonCraft12BoneCharacterPose } from './skeletalRig';
import { drawHandPropAtSocket } from './studioAssets';
import {
  resolveAngleAtTime,
  resolveEmotionAtTime,
  resolveHeadTurnAtTime,
} from './studioPro';

interface CharacterVisualProfile {
  resolvedId: string;
  skin: string;
  skinShade: string;
  hairColor: string;
  hairStyle:
    | 'bald-white-sides'
    | 'pagdi-white'
    | 'pagdi-rajasthani'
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
  shoeType: 'jutti' | 'sandals' | 'shoes' | 'barefoot' | 'boots';
  shoeColor: string;
  plump?: boolean;
  buildWidthScale?: number;
  childScale?: number;
  elderly?: boolean;
  ghostMorph?: number;
  angryRedTint?: boolean;
  sweatDrop?: boolean;
  female?: boolean;
  bareChest?: boolean;
  vestBanyan?: boolean;
  kurta?: boolean;
  longKurta?: boolean;
  halfSleeve?: boolean;
  gamchaCheckered?: boolean;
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

function blendHex(hexA: string, hexB: string, t: number): string {
  const mA = hexA.trim().match(/^#([0-9a-f]{6})$/i);
  const mB = hexB.trim().match(/^#([0-9a-f]{6})$/i);
  if (!mA || !mB) return hexA;
  const c = Math.max(0, Math.min(1, t));
  const nA = parseInt(mA[1], 16);
  const nB = parseInt(mB[1], 16);
  const r = Math.round(((nA >> 16) & 255) * (1 - c) + ((nB >> 16) & 255) * c);
  const g = Math.round(((nA >> 8) & 255) * (1 - c) + ((nB >> 8) & 255) * c);
  const b = Math.round((nA & 255) * (1 - c) + (nB & 255) * c);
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
      buildWidthScale: 1,
      childScale: 1,
      ghostMorph: 0,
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
          skin: '#e5ad82',
          skinShade: '#c48559',
          hairColor: '#e2e8f0',
          hairStyle: 'pagdi-white',
          topColor: layer.primaryColor || '#f59e0b',
          topShade: darkenHex(layer.primaryColor || '#f59e0b', 0.78),
          jacketColor: layer.secondaryColor || '#1e3a8a',
          jacketShade: darkenHex(layer.secondaryColor || '#1e3a8a', 0.75),
          bottomType: 'dhoti',
          bottomColor: '#f8fafc',
          bottomShade: '#cbd5e1',
          accentColor: layer.secondaryColor || '#1e3a8a',
          shoeType: 'jutti',
          shoeColor: '#78350f',
          kurta: true,
          longKurta: true,
          halfSleeve: false,
          tilak: true,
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
          skin: '#d29263',
          skinShade: '#ab6d42',
          hairColor: '#18181b',
          hairStyle: 'parted',
          topColor: layer.primaryColor || '#ded4bc',
          topShade: darkenHex(layer.primaryColor || '#ded4bc', 0.8),
          bottomType: 'dhoti',
          bottomColor: layer.secondaryColor || '#f8fafc',
          bottomShade: darkenHex(layer.secondaryColor || '#f8fafc', 0.82),
          accentColor: '#dc2626',
          shoeType: 'sandals',
          shoeColor: '#78350f',
          kurta: true,
          longKurta: true,
          halfSleeve: true,
          gamchaCheckered: true,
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
    } else if (outfit === 'villager-gamcha') {
      base.bareChest = false;
      base.vestBanyan = false;
      base.kurta = true;
      base.longKurta = true;
      base.halfSleeve = true;
      base.jacketColor = undefined;
      base.gamchaCheckered = true;
      base.bottomType = 'dhoti';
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

  // Body Build & Age Morphing (Slim / Average / Heavy / Child + Elder Wrinkles & Grey Hair)
  const build = layer.bodyBuild ?? 'average';
  base.buildWidthScale =
    build === 'slim' ? 0.84 : build === 'heavy' ? 1.24 : build === 'child' ? 0.9 : 1.0;
  base.childScale = build === 'child' ? 0.72 : 1.0;
  if (build === 'heavy') base.plump = true;
  if (build === 'slim') base.plump = false;
  if (build === 'child') {
    base.plump = false;
    base.mustache = 'none';
    base.beard = false;
  }

  if (layer.elderly) {
    base.elderly = true;
    base.hairColor = '#e2e8f0';
    if (!base.female) {
      base.beard = true;
    }
  }

  // Facial FX (Sweat, Red Angry Tint, Normal-to-Chudail Ghost Morph 0..1)
  const gm = Math.max(0, Math.min(1, layer.facialFx?.ghostMorph ?? (base.ghost ? 1 : 0)));
  base.ghostMorph = gm;
  base.sweatDrop = Boolean(layer.facialFx?.sweatDrop);
  base.angryRedTint = Boolean(layer.facialFx?.angryRedTint);
  if (gm > 0 && !base.ghost) {
    base.skin = blendHex(base.skin, '#cbd5e1', gm);
    base.skinShade = blendHex(base.skinShade, '#94a3b8', gm);
    if (gm >= 0.45) {
      base.hairColor = blendHex(base.hairColor, '#090d16', (gm - 0.45) / 0.55);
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
  } else if (p.shoeType === 'jutti') {
    // Traditional Indian curved-toe Jutti / Mojari with embroidered piping
    const juttiGrad = ctx.createLinearGradient(-7, 0, 26, 13);
    juttiGrad.addColorStop(0, isBack ? '#57280a' : '#78350f');
    juttiGrad.addColorStop(1, '#451a03');
    ctx.fillStyle = juttiGrad;
    ctx.beginPath();
    ctx.moveTo(-7, 2);
    ctx.lineTo(7, 2);
    ctx.quadraticCurveTo(18, 6, 28, 3);
    ctx.quadraticCurveTo(25, 14, 14, 14);
    ctx.lineTo(-7, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(-3, 7);
    ctx.quadraticCurveTo(11, 10, 24, 6);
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

function resolveEffectiveHandPose(
  posePref: HandGesturePose | undefined,
  layerPose: CharacterLayer['pose'],
  hasProp: boolean,
  isTalkingGesture: boolean,
): Exclude<HandGesturePose, 'auto'> {
  if (posePref && posePref !== 'auto') return posePref;
  if (hasProp || ['plough', 'dig', 'harvest', 'carry-pot'].includes(layerPose)) {
    return 'holding-prop';
  }
  if (isTalkingGesture || layerPose === 'talk' || layerPose === 'wave') {
    return 'explaining';
  }
  return 'relaxed';
}

function drawHandGestureShape(
  ctx: CanvasRenderingContext2D,
  armSkin: string,
  skinShade: string,
  gesture: Exclude<HandGesturePose, 'auto'>,
) {
  ctx.fillStyle = armSkin;
  ctx.strokeStyle = OUTLINE_INK;
  ctx.lineWidth = 1.65;

  if (gesture === 'explaining') {
    // Open expressive 5-finger talking hand (Sarpanch gesture)
    ctx.beginPath();
    ctx.moveTo(-4.5, -1);
    ctx.lineTo(5, -1);
    ctx.quadraticCurveTo(9, 4, 11, 10);
    ctx.lineTo(13, 18);
    ctx.quadraticCurveTo(10.5, 20, 8.5, 14);
    ctx.lineTo(9.5, 24);
    ctx.quadraticCurveTo(7, 26, 5.5, 16);
    ctx.lineTo(4.5, 26);
    ctx.quadraticCurveTo(2, 27, 1, 16);
    ctx.lineTo(-0.5, 25);
    ctx.quadraticCurveTo(-3, 25, -3.5, 15);
    ctx.lineTo(-6.5, 21);
    ctx.quadraticCurveTo(-9, 20, -8, 12);
    ctx.quadraticCurveTo(-8.5, 5, -4.5, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = skinShade;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-2, 7);
    ctx.quadraticCurveTo(2, 10, 5, 7);
    ctx.stroke();
  } else if (gesture === 'pointing') {
    // Extended index finger with curled palm
    ctx.beginPath();
    ctx.moveTo(-4.5, -1);
    ctx.lineTo(5, -1);
    ctx.lineTo(9.5, 11);
    ctx.lineTo(14.5, 21);
    ctx.quadraticCurveTo(14, 24, 11, 23);
    ctx.lineTo(5, 14);
    ctx.lineTo(4, 21);
    ctx.quadraticCurveTo(1, 23, -2, 21);
    ctx.lineTo(-6, 17);
    ctx.quadraticCurveTo(-8.5, 10, -4.5, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (gesture === 'namaste') {
    // Upright joined palm profile for Namaste
    ctx.beginPath();
    ctx.moveTo(-4, -1);
    ctx.lineTo(4.5, -1);
    ctx.lineTo(6.5, 11);
    ctx.quadraticCurveTo(7, 23, 1.5, 26);
    ctx.quadraticCurveTo(-3.5, 26, -5, 17);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = skinShade;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(1, 5);
    ctx.lineTo(1.5, 23);
    ctx.stroke();
  } else if (gesture === 'holding-prop') {
    // Closed C-grip wrapped hand for tools & props
    ctx.beginPath();
    ctx.moveTo(-5, -1);
    ctx.lineTo(5.5, -1);
    ctx.quadraticCurveTo(9, 7, 8, 16);
    ctx.quadraticCurveTo(5, 21, -2, 20);
    ctx.quadraticCurveTo(-7.5, 18, -7, 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = skinShade;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-3, 9);
    ctx.lineTo(5, 9);
    ctx.moveTo(-2, 14);
    ctx.lineTo(5, 14);
    ctx.stroke();
  } else {
    // Relaxed natural curved palm & fingers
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
    ctx.strokeStyle = skinShade;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-1, 11);
    ctx.lineTo(-0.5, 20);
    ctx.moveTo(2, 10.5);
    ctx.lineTo(2.5, 20);
    ctx.stroke();
  }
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
  attachedProp: HandPropId | undefined,
  handGesture: Exclude<HandGesturePose, 'auto'>,
) {
  const upperLen = 64;
  const foreLen = 56;
  const armBuildW = p.buildWidthScale ?? 1;
  const upperW = (p.plump ? 10 : p.female ? 7.2 : 8.2) * (armBuildW < 1 ? 0.88 : 1);
  const foreW = (p.plump ? 8 : p.female ? 5.8 : 6.8) * (armBuildW < 1 ? 0.88 : 1);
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

  // Rolled sleeve cuff on halfSleeve kurta (e.g. Villager mockup)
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

    ctx.fillStyle = isBack ? p.topShade : p.topColor;
    drawRounded(ctx, -upperW - 0.5, upperLen * 0.63, upperW * 2 + 1, 8, 2.5);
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
    ctx.fillStyle = isBack ? p.topShade : p.topColor;
    drawRounded(ctx, -foreW - 2, -2, (foreW + 2) * 2, 11, 3);
    ctx.fill();
    ctx.stroke();
  }

  // Hand at Wrist Joint (Switchable 5 Hand Pose Gestures)
  ctx.translate(0, foreLen);
  ctx.rotate(handRad);
  drawHandGestureShape(ctx, armSkin, p.skinShade, handGesture);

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

function drawGamchaCheckeredScarf(
  ctx: CanvasRenderingContext2D,
  proxyScale: number,
  clothSway: number,
) {
  const w = 22;
  const h = 92;
  const cached = getOrCreateCachedPartTexture('gamcha_checkered_v1', w, h, proxyScale, (oCtx) => {
    oCtx.fillStyle = '#f8fafc';
    oCtx.fillRect(0, 0, w, h);
    oCtx.fillStyle = '#dc2626';
    for (let x = 0; x < w; x += 6) {
      oCtx.fillRect(x, 0, 3, h);
    }
    oCtx.fillStyle = 'rgba(185, 28, 28, 0.72)';
    for (let y = 0; y < h; y += 6) {
      oCtx.fillRect(0, y, w, 3);
    }
  });

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(6, -71);
  ctx.quadraticCurveTo(18, -72, 23, -63);
  ctx.quadraticCurveTo(25 + clothSway * 0.6, -24, 24 + clothSway, 16);
  ctx.lineTo(8 + clothSway, 16);
  ctx.quadraticCurveTo(10 + clothSway * 0.4, -22, 6, -71);
  ctx.closePath();

  if (cached) {
    ctx.save();
    ctx.clip();
    ctx.drawImage(
      cached.surface as CanvasImageSource,
      4 + Math.min(0, clothSway),
      -72,
      24 + Math.abs(clothSway),
      90,
    );
    ctx.restore();
  } else {
    ctx.fillStyle = '#dc2626';
    ctx.fill();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(11, -69);
    ctx.lineTo(13 + clothSway, 14);
    ctx.moveTo(17, -69);
    ctx.lineTo(19 + clothSway, 14);
    ctx.stroke();
  }

  ctx.strokeStyle = OUTLINE_INK;
  ctx.lineWidth = 1.65;
  ctx.stroke();

  // Gamcha bottom tassel fringe swaying slightly behind fabric
  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 1.3;
  for (let fx = 10; fx <= 22; fx += 4) {
    ctx.beginPath();
    ctx.moveTo(fx + clothSway, 16);
    ctx.lineTo(fx + clothSway * 1.3, 24);
    ctx.stroke();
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
  clothSway: number,
  proxyScale: number,
) {
  const wScale = (p.plump ? 1.24 : p.female ? 0.9 : 1.0) * (p.buildWidthScale ?? 1);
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
      // Saree diagonal pallu over shoulder with gold zari trim & secondary sway folds
      ctx.fillStyle = p.bottomColor;
      ctx.beginPath();
      ctx.moveTo(-21, -69);
      ctx.lineTo(22 + clothSway * 0.35, 2);
      ctx.lineTo(6 + clothSway * 0.45, 2);
      ctx.lineTo(-23, -46);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = p.bottomShade;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-19, -60);
      ctx.lineTo(14 + clothSway * 0.35, -1);
      ctx.moveTo(-21, -52);
      ctx.lineTo(10 + clothSway * 0.35, 1);
      ctx.stroke();

      ctx.fillStyle = p.accentColor;
      ctx.beginPath();
      ctx.moveTo(-17, -69);
      ctx.lineTo(22 + clothSway * 0.35, 2);
      ctx.lineTo(17 + clothSway * 0.35, 2);
      ctx.lineTo(-21, -67);
      ctx.closePath();
      ctx.fill();
    }

    if (p.gamchaCheckered && !isBack) {
      drawGamchaCheckeredScarf(ctx, proxyScale, clothSway);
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
  offsetX = 9,
  offsetY = -12,
  yawScale = 1,
) {
  ctx.save();
  ctx.translate(offsetX, offsetY);
  ctx.scale(yawScale, 1);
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
    // Rich cartoon open grin showing upper teeth + shaded interior
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.moveTo(-6, -1.5);
    ctx.quadraticCurveTo(0, 6.5, 6.5, -1.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-5, -1.2);
    ctx.quadraticCurveTo(0, 2.2, 5.5, -1.2);
    ctx.closePath();
    ctx.fill();
  } else {
    // Crisp closed mouth with subtle lip shadow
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
  clothSway: number,
  gazeShift: number,
  proxyScale: number,
) {
  ctx.save();
  ctx.translate(utX, utY);
  ctx.rotate(utRad);
  ctx.translate(0, -68); // Neck origin at top of upperTorso
  ctx.rotate(neckRad);

  const childHeadZoom = (p.childScale ?? 1) < 1 ? 1.2 : 1;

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
  if (childHeadZoom !== 1) {
    ctx.scale(childHeadZoom, childHeadZoom);
  }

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

  // Resolve 2.5D Head Turn Parallax (yaw: -1 Left .. 0 Center .. +1 Right, pitch: nod)
  const headTurn = resolveHeadTurnAtTime(layer, time, isPlaying);
  const yaw = isSide ? (headTurn.yaw >= 0 ? 1 : -1) : headTurn.yaw;
  const pitch = headTurn.pitch;
  const pitchY = pitch * 3.5;
  const centerShift = yaw * 8.8;
  const farSymFactor = Math.max(0, 1 - Math.abs(yaw) / 0.72);
  const gm = p.ghostMorph ?? (p.ghost ? 1 : 0);

  // Realistic 1:6.5 Sculpted Head Contour (height 60px: y=0 chin to y=-60 crown)
  const cheekPad = p.plump ? 3.5 : 0;
  const craniumW = 20 + cheekPad * 0.5;
  const hGrad = ctx.createLinearGradient(-craniumW, -56, craniumW, -4);
  hGrad.addColorStop(0, p.skin);
  hGrad.addColorStop(1, p.skinShade);
  ctx.fillStyle = hGrad;
  ctx.beginPath();
  ctx.moveTo(-craniumW + 2, -44);
  ctx.quadraticCurveTo(-craniumW - 2, -26, -15 - cheekPad * 0.5, -10);
  ctx.quadraticCurveTo(yaw * 2 - 2, 2, yaw * 3 + 3 + cheekPad * 0.2, 1);
  ctx.quadraticCurveTo(16 + cheekPad * 0.6, -2, craniumW - 1, -18);
  ctx.quadraticCurveTo(craniumW + 2, -34, 17, -48);
  ctx.quadraticCurveTo(8, -61, -7, -60);
  ctx.quadraticCurveTo(-16, -58, -craniumW + 2, -44);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Facial FX: Red Angry Flush Tint inside face contour
  if (p.angryRedTint) {
    ctx.save();
    const angryGrad = ctx.createRadialGradient(centerShift, -32, 4, centerShift, -28, 25);
    angryGrad.addColorStop(0, 'rgba(220, 38, 38, 0.44)');
    angryGrad.addColorStop(1, 'rgba(220, 38, 38, 0.14)');
    ctx.fillStyle = angryGrad;
    ctx.beginPath();
    ctx.ellipse(0, -29, craniumW - 1, 28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Ears with 2.5D Left / Center / Right Parallax visibility
  const drawSingleEar = (ex: number, ey: number, alpha: number) => {
    if (alpha <= 0.05) return;
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.fillStyle = p.skin;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 4.1, 7.2, ex < 0 ? -0.1 : 0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = p.skinShade;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(ex, ey, 2.1, -1.2, 1.4);
    ctx.stroke();
    ctx.restore();
  };
  const leftEarAlpha = yaw >= 0 ? 1 : farSymFactor;
  const rightEarAlpha = yaw <= 0 ? 1 : farSymFactor;
  drawSingleEar(-18.5 - cheekPad * 0.3, -27 + pitchY * 0.4, leftEarAlpha);
  drawSingleEar(18.5 + cheekPad * 0.3, -27 + pitchY * 0.4, rightEarAlpha);
  ctx.strokeStyle = OUTLINE_INK;
  ctx.lineWidth = 1.75;

  // EYES & INDEPENDENT EYEBROWS (3.5-second natural blink loop + 2.5D gaze & head parallax)
  const eyeY = -31 + pitchY;
  const blinkPhase = time >= 0 ? time % 3.5 : 0;
  const blink = Boolean(layer.rigOffsets?.blink) || (time > 0.05 && blinkPhase >= 3.35);
  const isGhostEyes =
    p.ghost || layer.eyeStyle === 'glowing-ghost' || expr === 'spooky' || gm >= 0.5;
  const isScared = expr === 'scared' || layer.eyeStyle === 'wide-scared';
  const isAngry = expr === 'angry' || layer.eyeStyle === 'angry-brows';
  const isSad = expr === 'sad' || layer.eyeStyle === 'sad-droop';
  const isCool = expr === 'cool';

  const eyeSpan = 6.6 - Math.abs(yaw) * 0.25;
  const leftEyeX = centerShift - eyeSpan;
  const rightEyeX = centerShift + eyeSpan;
  const rxL = (isScared ? 4.5 : 4.0) * (yaw < 0 ? 1 + yaw * 0.18 : 1);
  const rxR = (isScared ? 4.5 : 4.0) * (yaw > 0 ? 1 - yaw * 0.18 : 1);
  const ryBase = isScared ? 4.4 : isSad ? 2.8 : 3.2;

  if (isCool) {
    ctx.fillStyle = '#0f172a';
    drawRounded(ctx, leftEyeX - 5.5, eyeY - 5, 11, 8, 2);
    drawRounded(ctx, rightEyeX - 5, eyeY - 5, 10.5, 8, 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(leftEyeX + 5.5, eyeY - 2);
    ctx.lineTo(rightEyeX - 5, eyeY - 2);
    if (yaw >= -0.2) {
      ctx.moveTo(leftEyeX - 5.5, eyeY - 2);
      ctx.lineTo(-17, eyeY - 3);
    }
    ctx.stroke();
  } else if (isGhostEyes || gm > 0.15) {
    if (gm > 0 && gm < 0.5 && !isGhostEyes) {
      ctx.save();
      ctx.globalAlpha = gm * 1.4;
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.ellipse(leftEyeX, eyeY, rxL + 1.1, ryBase + 0.9, 0, 0, Math.PI * 2);
      ctx.ellipse(rightEyeX, eyeY, rxR + 1.1, ryBase + 0.9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    if (isGhostEyes) {
      ctx.save();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.ellipse(leftEyeX, eyeY, rxL + 0.8, 3.6, 0, 0, Math.PI * 2);
      ctx.ellipse(rightEyeX, eyeY, rxR + 0.8, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      if (proxyScale > 0.6) {
        ctx.shadowColor = '#e0f2fe';
        ctx.shadowBlur = 9 * Math.max(0.5, gm);
      }
      ctx.beginPath();
      ctx.arc(leftEyeX + gazeShift * 0.45, eyeY, 2.6, 0, Math.PI * 2);
      ctx.arc(rightEyeX + gazeShift * 0.45, eyeY, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  if (!isCool && !isGhostEyes) {
    if (blink) {
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(leftEyeX - rxL, eyeY);
      ctx.quadraticCurveTo(leftEyeX, eyeY + 2, leftEyeX + rxL, eyeY);
      ctx.moveTo(rightEyeX - rxR, eyeY);
      ctx.quadraticCurveTo(rightEyeX, eyeY + 2, rightEyeX + rxR, eyeY);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#ffffff';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.ellipse(leftEyeX, eyeY, rxL, ryBase, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(rightEyeX, eyeY, rxR, ryBase * 0.96, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const jitter = isScared && isPlaying ? Math.sin(time * 26) * 0.7 : 0;
      const pupilDx = Math.max(-2.1, Math.min(2.1, gazeShift + jitter));
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.arc(leftEyeX + pupilDx, eyeY, isScared ? 1.5 : 1.9, 0, Math.PI * 2);
      ctx.arc(rightEyeX + pupilDx, eyeY, isScared ? 1.4 : 1.8, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(leftEyeX + pupilDx + 0.5, eyeY - 0.7, 0.7, 0, Math.PI * 2);
      ctx.arc(rightEyeX + pupilDx + 0.4, eyeY - 0.7, 0.6, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = p.female ? '#18181b' : OUTLINE_INK;
      ctx.lineWidth = p.female ? 1.45 : 1.15;
      ctx.beginPath();
      ctx.moveTo(leftEyeX - rxL, eyeY - ryBase * 0.55);
      ctx.quadraticCurveTo(leftEyeX, eyeY - ryBase - 0.8, leftEyeX + rxL, eyeY - ryBase * 0.45);
      ctx.stroke();
    }
  }

  // INDEPENDENT EYEBROW RIGGING
  const browColor =
    p.elderly || p.hairStyle === 'bald-white-sides' || p.hairStyle === 'grey-swept'
      ? p.hairColor
      : '#18181b';
  const browMode =
    layer.eyebrowStyle && layer.eyebrowStyle !== 'auto'
      ? layer.eyebrowStyle
      : isAngry
        ? 'angry-tilt'
        : isScared
          ? 'scared-raise'
          : isSad
            ? 'sad-curve'
            : expr === 'happy'
              ? 'happy-arch'
              : 'neutral';
  const browLiftY = (layer.eyebrowLift ?? 0) * -0.8;
  const bY = eyeY - 6 + browLiftY;

  ctx.strokeStyle = browColor;
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  if (browMode === 'angry-tilt') {
    ctx.moveTo(leftEyeX - rxL, bY - 1.5);
    ctx.lineTo(leftEyeX + rxL, bY + 2);
    ctx.moveTo(rightEyeX + rxR, bY - 1.5);
    ctx.lineTo(rightEyeX - rxR, bY + 2);
  } else if (browMode === 'sad-curve') {
    ctx.moveTo(leftEyeX - rxL, bY + 1);
    ctx.lineTo(leftEyeX + rxL, bY - 2);
    ctx.moveTo(rightEyeX - rxR, bY - 2);
    ctx.lineTo(rightEyeX + rxR, bY + 1);
  } else if (browMode === 'scared-raise') {
    ctx.moveTo(leftEyeX - rxL, bY - 1.5);
    ctx.quadraticCurveTo(leftEyeX, bY - 5.5, leftEyeX + rxL, bY - 1.5);
    ctx.moveTo(rightEyeX - rxR, bY - 1.5);
    ctx.quadraticCurveTo(rightEyeX, bY - 5.5, rightEyeX + rxR, bY - 1.5);
  } else if (browMode === 'happy-arch') {
    ctx.moveTo(leftEyeX - rxL, bY);
    ctx.quadraticCurveTo(leftEyeX, bY - 4, leftEyeX + rxL, bY);
    ctx.moveTo(rightEyeX - rxR, bY);
    ctx.quadraticCurveTo(rightEyeX, bY - 4, rightEyeX + rxR, bY);
  } else {
    ctx.moveTo(leftEyeX - rxL, bY);
    ctx.quadraticCurveTo(leftEyeX, bY - 2, leftEyeX + rxL, bY + 0.4);
    ctx.moveTo(rightEyeX - rxR, bY + 0.4);
    ctx.quadraticCurveTo(rightEyeX, bY - 2, rightEyeX + rxR, bY);
  }
  ctx.stroke();

  // ELDER WRINKLES
  if (p.elderly) {
    ctx.strokeStyle = p.skinShade;
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(centerShift - 8, eyeY - 12);
    ctx.quadraticCurveTo(centerShift, eyeY - 13.5, centerShift + 8, eyeY - 12);
    ctx.moveTo(centerShift - 6, eyeY - 15.5);
    ctx.quadraticCurveTo(centerShift, eyeY - 17, centerShift + 6, eyeY - 15.5);
    ctx.moveTo(leftEyeX - 3, eyeY + 4.5);
    ctx.quadraticCurveTo(leftEyeX, eyeY + 6, leftEyeX + 3, eyeY + 4.5);
    ctx.moveTo(rightEyeX - 3, eyeY + 4.5);
    ctx.quadraticCurveTo(rightEyeX, eyeY + 6, rightEyeX + 3, eyeY + 4.5);
    ctx.stroke();
  }

  // 2.5D PARALLAX NOSE
  const noseRootX = centerShift + yaw * 1.8;
  const noseTipX = centerShift + yaw * 4.8;
  const noseY = -29 + pitchY * 1.15;
  ctx.strokeStyle = OUTLINE_INK;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (Math.abs(yaw) < 0.28) {
    ctx.moveTo(noseRootX, noseY);
    ctx.lineTo(noseRootX + yaw * 2, noseY + 8);
    ctx.quadraticCurveTo(noseRootX, noseY + 11, noseRootX - 2.8, noseY + 9.5);
    ctx.moveTo(noseRootX, noseY + 10);
    ctx.quadraticCurveTo(noseRootX + 2.8, noseY + 11, noseRootX + 3.2, noseY + 9.2);
  } else {
    ctx.moveTo(noseRootX, noseY);
    ctx.lineTo(noseTipX, noseY + 8.5);
    ctx.lineTo(noseRootX - Math.sign(yaw) * 0.5, noseY + 10.5);
  }
  ctx.stroke();

  // GLASSES (Masterji / Custom — follows 2.5D head turn)
  if (p.glasses) {
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(leftEyeX, eyeY, Math.max(4.6, rxL + 1.8), 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rightEyeX, eyeY, Math.max(4.6, rxR + 1.8), 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(leftEyeX + rxL + 1.8, eyeY);
    ctx.lineTo(rightEyeX - rxR - 1.8, eyeY);
    if (yaw >= -0.3) {
      ctx.moveTo(leftEyeX - rxL - 1.8, eyeY);
      ctx.lineTo(-17, eyeY - 1);
    }
    if (yaw <= 0.3) {
      ctx.moveTo(rightEyeX + rxR + 1.8, eyeY);
      ctx.lineTo(17, eyeY - 1);
    }
    ctx.stroke();
  }

  // BINDI / TILAK
  if (p.bindi && !p.ghost && gm < 0.7) {
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(centerShift + yaw * 1.1, eyeY - 8, 1.9, 0, Math.PI * 2);
    ctx.fill();
  }
  if (p.tilak && gm < 0.7) {
    const tx = centerShift + yaw * 1.0;
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(tx - 3.5, eyeY - 12);
    ctx.lineTo(tx + 3.5, eyeY - 12);
    ctx.moveTo(tx - 3, eyeY - 9);
    ctx.lineTo(tx + 3, eyeY - 9);
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(tx, eyeY - 6.5, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // MOUTH (Shifted cleanly with 2.5D head turn + gradual ghost horror grin)
  const mouthOffsetX = centerShift + yaw * 0.6;
  const mouthOffsetY = -12 + pitchY * 0.9;
  drawFaceMouth(
    ctx,
    expr,
    activeViseme,
    openVal,
    Boolean(p.ghost || gm >= 0.6),
    mouthOffsetX,
    mouthOffsetY,
    0.88 + farSymFactor * 0.12,
  );

  // FACIAL HAIR
  if (p.mustache && p.mustache !== 'none') {
    ctx.fillStyle = browColor;
    ctx.strokeStyle = OUTLINE_INK;
    ctx.lineWidth = 1;
    const mx = mouthOffsetX;
    const my = mouthOffsetY - 4;
    if (p.mustache === 'handlebar') {
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.quadraticCurveTo(mx - 7, my - 3, mx - 12, my + 4);
      ctx.quadraticCurveTo(mx - 6, my + 4, mx, my + 2);
      ctx.quadraticCurveTo(mx + 6, my + 4, mx + 11, my + 3);
      ctx.quadraticCurveTo(mx + 7, my - 3, mx, my);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(mx - 7.5, my + 1);
      ctx.quadraticCurveTo(mx, my - 4, mx + 8, my + 0.5);
      ctx.quadraticCurveTo(mx, my + 2.5, mx - 7.5, my + 1);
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
    ctx.moveTo(centerShift - 14, -15 + pitchY * 0.6);
    ctx.quadraticCurveTo(centerShift, 13 + pitchY * 0.5, centerShift + 14, -14 + pitchY * 0.6);
    ctx.quadraticCurveTo(centerShift, 0, centerShift - 14, -15 + pitchY * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // FACIAL FX: Falling Sweat Drop & Angry Vein
  if (p.sweatDrop || (isScared && layer.facialFx?.sweatDrop !== false && time > 0.1)) {
    const dropCycle = (time * 1.1) % 1;
    const sweatX = yaw >= 0 ? -13 : 13;
    const sweatY = -43 + dropCycle * 18;
    ctx.save();
    ctx.globalAlpha = 1 - Math.max(0, dropCycle - 0.72) * 3.5;
    ctx.fillStyle = '#7dd3fc';
    ctx.strokeStyle = '#0369a1';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(sweatX, sweatY - 5.5);
    ctx.quadraticCurveTo(sweatX + 3.5, sweatY, sweatX, sweatY + 3.5);
    ctx.quadraticCurveTo(sweatX - 3.5, sweatY, sweatX, sweatY - 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(sweatX - 0.7, sweatY, 0.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  if (p.angryRedTint) {
    ctx.save();
    const vx = centerShift + (yaw >= 0 ? -9 : 9);
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(vx - 3, -47);
    ctx.quadraticCurveTo(vx, -44, vx - 3, -41);
    ctx.moveTo(vx + 3, -47);
    ctx.quadraticCurveTo(vx, -44, vx + 3, -41);
    ctx.stroke();
    ctx.restore();
  }

  // HAIR & HEADGEAR (with 2.5D Layer Parallax shift + Ghost Morph horror tendrils)
  ctx.save();
  ctx.translate(-yaw * 2.1, -pitch * 2.0);
  const hw: CharacterHeadwear = layer.headwear ?? 'default';
  ctx.strokeStyle = OUTLINE_INK;
  ctx.lineWidth = 1.75;

  if (hw === 'bald') {
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(-4, -52, 6, 2.5, -0.35, 0, Math.PI * 2);
    ctx.fill();
  } else if (
    hw === 'pagdi-rajasthani' ||
    hw === 'pagdi-white' ||
    (hw === 'default' && (p.hairStyle === 'pagdi-white' || p.hairStyle === 'pagdi-rajasthani'))
  ) {
    const isWhitePagdi =
      hw === 'pagdi-white' || (hw === 'default' && p.hairStyle === 'pagdi-white');
    const mainFill = isWhitePagdi ? '#f8fafc' : '#f59e0b';
    const foldFill = isWhitePagdi ? '#e2e8f0' : '#d97706';

    // Secondary swaying turban tail behind back of neck
    ctx.fillStyle = foldFill;
    ctx.beginPath();
    ctx.moveTo(-18, -42);
    ctx.quadraticCurveTo(-28 + clothSway * 0.7, -30, -24 + clothSway, -14);
    ctx.lineTo(-16 + clothSway * 0.6, -16);
    ctx.quadraticCurveTo(-18, -32, -13, -42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Layered pleated Indian Pagdi / Turban crown
    ctx.fillStyle = mainFill;
    ctx.beginPath();
    ctx.ellipse(0, -54, 25, 12, -0.05, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = foldFill;
    ctx.beginPath();
    ctx.ellipse(1, -61, 19, 8.5, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Diagonal criss-cross turban wrap seams & center kalgi brooch dot
    ctx.strokeStyle = isWhitePagdi ? '#94a3b8' : '#b45309';
    ctx.lineWidth = 1.35;
    ctx.beginPath();
    ctx.moveTo(-21, -50);
    ctx.quadraticCurveTo(0, -61, 22, -49);
    ctx.moveTo(-17, -58);
    ctx.quadraticCurveTo(4, -67, 19, -56);
    ctx.stroke();

    ctx.fillStyle = '#b91c1c';
    ctx.strokeStyle = OUTLINE_INK;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(4, -58, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 1.75;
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

  // Gradual Horror Hair Growth (Normal-to-Chudail transformation 0..1)
  if (gm > 0.18 && hw !== 'long-horror-hair' && p.hairStyle !== 'horror-long') {
    const reach = gm * 52;
    const wind = isPlaying ? Math.sin(time * 5.2) * 5 * gm : 0;
    ctx.save();
    ctx.globalAlpha = Math.min(0.92, gm * 1.15);
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.moveTo(-21, -38);
    ctx.lineTo(-27 + wind, -36 + reach);
    ctx.lineTo(-16, -24 + reach * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(20, -38);
    ctx.lineTo(27 + wind, -34 + reach);
    ctx.lineTo(15, -24 + reach * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Close 2.5D Hair Parallax save group
  ctx.restore();
  ctx.restore();
}

export interface DrawCharacterRenderOptions {
  proxyScale?: number;
  autoGazeOffset?: number;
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
  renderOpts?: DrawCharacterRenderOptions,
): void {
  const profile = resolveProfile(layer);
  const activeExpression = resolveEmotionAtTime(layer, time);
  const activeAngle = resolveAngleAtTime(layer, time);
  const isBack = activeAngle === 'back';
  const isSide = activeAngle === 'side';
  const angleScaleX = isSide ? 0.86 : activeAngle === 'front' ? 1.03 : 1;
  const proxyScale = renderOpts?.proxyScale ?? 1;

  const walkEval = layer.walkPath ? evaluateWalkPath(layer.walkPath, time) : null;
  const timedPose = resolvePoseAtTime(layer, time);
  const effectivePose = walkEval?.walking && timedPose === 'idle' ? 'walk' : timedPose;
  const effectiveLayer = effectivePose === layer.pose ? layer : { ...layer, pose: effectivePose };

  const mocap = computeAutoSyncMotion(time, isPlaying, lipSample?.openness ?? 0, effectiveLayer);
  const skel = solveToonCraft12BoneCharacterPose(effectiveLayer, time, isPlaying, lipSample, mocap, activeExpression, {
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
  const wScale = (profile.plump ? 1.24 : profile.female ? 0.9 : 1.0) * (profile.buildWidthScale ?? 1);
  const childScale = profile.childScale ?? 1;

  // Secondary cloth & hair follow-through physics sway during motion
  const motionImpulse =
    (layer.pose === 'walk' || layer.pose === 'run' ? Math.sin(time * 7.2) * 3.8 : 0) +
    (isPlaying ? Math.sin(time * 2.4 + 0.5) * 1.4 : 0);
  const clothSway = Math.max(-7, Math.min(7, motionImpulse));

  // Eye-Gaze horizontal offset (-1.6..+1.6)
  const gazeShift =
    layer.eyeGaze === 'left'
      ? -1.6
      : layer.eyeGaze === 'right'
        ? 1.6
        : layer.eyeGaze === 'center'
          ? 0
          : renderOpts?.autoGazeOffset ?? 0.35;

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

  // Compute solved ankle contact positions so elliptical Ground Contact Shadow follows feet
  const backKnee = transformPoint(backHip.x, backHip.y, pRad + degToRad(skel.leftThighDeg), 0, 78);
  const backAnkle = transformPoint(
    backKnee.x,
    backKnee.y,
    pRad + degToRad(skel.leftThighDeg + skel.leftCalfDeg),
    0,
    78,
  );
  const frontKnee = transformPoint(frontHip.x, frontHip.y, pRad + degToRad(skel.rightThighDeg), 0, 78);
  const frontAnkle = transformPoint(
    frontKnee.x,
    frontKnee.y,
    pRad + degToRad(skel.rightThighDeg + skel.rightCalfDeg),
    0,
    78,
  );
  const footCenterX = (backAnkle.x + frontAnkle.x) * 0.5;
  const lowestFootY = Math.max(backAnkle.y + 14, frontAnkle.y + 14);
  const footGroundGap = Math.max(0, 194 - lowestFootY);

  const rightHandGesture = resolveEffectiveHandPose(
    layer.handPose,
    layer.pose,
    skel.hasHandPropRight,
    skel.isTalkingGesture,
  );
  const leftHandGesture = resolveEffectiveHandPose(
    layer.leftHandPose ?? (layer.handPose === 'namaste' ? 'namaste' : layer.handPose),
    layer.pose,
    skel.hasHandPropLeft,
    skel.isTalkingGesture,
  );

  ctx.save();
  ctx.scale(angleScaleX, 1);
  if (childScale < 1) {
    ctx.translate(0, 194);
    ctx.scale(childScale * 1.14, childScale);
    ctx.translate(0, -194);
  }

  // Soft Radial Ground Contact Shadow directly beneath character's feet
  const shadowScale = Math.max(0.55, 1 - footGroundGap * 0.015);
  const stridePad = Math.min(18, Math.abs(frontAnkle.x - backAnkle.x) * 0.25);
  const shadowRx = (42 + stridePad) * shadowScale * wScale;
  const shadowRy = 10 * shadowScale;
  const shGrad = ctx.createRadialGradient(footCenterX, 194, 4, footCenterX, 194, shadowRx);
  shGrad.addColorStop(0, `rgba(15, 23, 42, ${(0.34 * shadowScale).toFixed(2)})`);
  shGrad.addColorStop(0.65, `rgba(15, 23, 42, ${(0.18 * shadowScale).toFixed(2)})`);
  shGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = shGrad;
  ctx.beginPath();
  ctx.ellipse(footCenterX, 194, shadowRx, shadowRy, 0, 0, Math.PI * 2);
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
    leftHandGesture,
  );

  // 3. Pelvis + LowerTorso + UpperTorso (+ Secondary Cloth Sway)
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
    clothSway,
    proxyScale,
  );

  // 4. Neck + Head + Facial Expressions + Lip-Sync + 3.5s Blink + Gaze + 2.5D Turn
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
    clothSway,
    gazeShift,
    proxyScale,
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
    rightHandGesture,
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
