import type {
  AudioClip,
  CharacterLayer,
  ImageLayer,
  LayerTransform,
  PropLayer,
  PuppetAutoRig,
  PuppetJointKey,
  Scene,
  SceneBackground,
  SceneStudioEffects,
  SkeletalBoneId,
  StickerLayer,
  StudioLayer,
  TextLayer,
  VisemeShape,
  WeatherEffectId,
} from '../types/studio';
import { computeDynamicCameraTransform, interpolateLayerTransform } from './animation';
import { MODULAR_STORY_IDS } from './library';
import { sampleMouthState, type MouthSample } from './lipsync';
import { computeAutoSyncMotion } from './mocap';
import { drawHorrorCameraFilters, drawModularNineLayerCharacter } from './modularRenderer';
import { getSlicedSheetCanvas } from './sheetSlicer';
import { BONE_DRAW_ORDER, solveSkeletalPose } from './skeletalRig';
import { drawHandPropAtSocket } from './studioAssets';
import {
  applyLayerMaskClip,
  computeParallaxOffset,
  getAngleVisualParams,
  resolveAngleAtTime,
} from './studioPro';

const imageCache = new Map<string, HTMLImageElement>();

function getCachedImage(src: string, onLoad?: () => void): HTMLImageElement | null {
  const existing = imageCache.get(src);
  if (existing) {
    return existing.complete && existing.naturalWidth > 0 ? existing : null;
  }
  const img = new Image();
  img.onload = () => {
    onLoad?.();
  };
  img.src = src;
  imageCache.set(src, img);
  return null;
}

export function getLayerLocalBounds(
  ctx: CanvasRenderingContext2D | null,
  layer: StudioLayer,
): { width: number; height: number } {
  switch (layer.kind) {
    case 'character':
      return layer.presetId === 'dog'
        ? { width: 170, height: 150 }
        : { width: 175, height: 245 };
    case 'prop':
      return layer.presetId === 'bicycle' || layer.presetId === 'auto' || layer.presetId === 'car'
        ? { width: 200, height: 140 }
        : { width: 170, height: 175 };
    case 'sticker':
      return { width: 180, height: 130 };
    case 'image': {
      const maxDim = 260;
      const w = layer.naturalWidth || 200;
      const h = layer.naturalHeight || 200;
      const ratio = Math.min(maxDim / w, maxDim / h, 1.5);
      return { width: Math.max(60, w * ratio), height: Math.max(60, h * ratio) };
    }
    case 'text': {
      const lines = wrapTextLines(ctx, layer.text || 'Text', 360, layer.fontSize, layer.fontFamily);
      const lineHeight = layer.fontSize * 1.25;
      const maxLineW = lines.reduce((acc, line) => {
        if (!ctx) return Math.max(acc, line.length * layer.fontSize * 0.55);
        ctx.save();
        ctx.font = `700 ${layer.fontSize}px ${layer.fontFamily}`;
        const w = ctx.measureText(line).width;
        ctx.restore();
        return Math.max(acc, w);
      }, 120);
      return {
        width: Math.max(160, Math.min(430, maxLineW + 52)),
        height: Math.max(76, lines.length * lineHeight + 40),
      };
    }
  }
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D | null,
  text: string,
  maxWidth: number,
  fontSize: number,
  fontFamily: string,
): string[] {
  const paragraphs = text.split('\n');
  const out: string[] = [];
  if (ctx) {
    ctx.save();
    ctx.font = `700 ${fontSize}px ${fontFamily}`;
  }
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      out.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      const width = ctx
        ? ctx.measureText(candidate).width
        : candidate.length * fontSize * 0.56;
      if (width <= maxWidth) {
        current = candidate;
      } else {
        out.push(current);
        current = words[i];
      }
    }
    out.push(current);
  }
  if (ctx) ctx.restore();
  return out.length > 0 ? out : [''];
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawVillageHut(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  ctx.save();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#451a03';
  // Mud wall
  ctx.fillStyle = '#fde68a';
  ctx.fillRect(x, y, w, h);
  ctx.strokeRect(x, y, w, h);
  // Terracotta sloped roof
  ctx.fillStyle = '#ea580c';
  ctx.beginPath();
  ctx.moveTo(x - 16, y);
  ctx.lineTo(x + w * 0.5, y - h * 0.58);
  ctx.lineTo(x + w + 16, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Door
  ctx.fillStyle = '#78350f';
  ctx.fillRect(x + w * 0.36, y + h * 0.35, w * 0.28, h * 0.65);
  ctx.strokeRect(x + w * 0.36, y + h * 0.35, w * 0.28, h * 0.65);
  ctx.restore();
}

export function drawBackground(
  ctx: CanvasRenderingContext2D,
  bg: SceneBackground,
  width: number,
  height: number,
  time: number,
  isPlaying: boolean,
  onImageLoad?: () => void,
) {
  if (bg.customImageSrc) {
    const img = getCachedImage(bg.customImageSrc, onImageLoad);
    if (img) {
      const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);
      return;
    }
  }

  switch (bg.presetId) {
    case 'village-banyan-ref': {
      const refImg = getCachedImage(
        '/assets/cinecode_studio/Library/Backgrounds/village_banyan_chabutra.jpg',
        onImageLoad,
      );
      if (refImg) {
        const cropW = refImg.naturalWidth;
        const cropH = Math.round(refImg.naturalHeight * 0.96);
        const scale = Math.max((width * 1.06) / cropW, (height * 1.06) / cropH);
        const dw = cropW * scale;
        const dh = cropH * scale;
        const driftX = isPlaying ? Math.sin(time * 0.45) * 6 : 0;
        ctx.drawImage(
          refImg,
          0,
          0,
          cropW,
          cropH,
          (width - dw) / 2 + driftX,
          (height - dh) / 2,
          dw,
          dh,
        );
        return;
      }
      // Fallback gradient while decoding
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, '#fef08a');
      sky.addColorStop(0.55, '#65a30d');
      sky.addColorStop(1, '#d99b52');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);
      return;
    }
    case 'mud-houses-ref':
    case 'night-haveli': {
      const svgUrl =
        bg.presetId === 'night-haveli'
          ? '/assets/cinecode_studio/Library/Backgrounds/night_haveli.svg'
          : '/assets/cinecode_studio/Library/Backgrounds/mud_houses.svg';
      const svgImg = getCachedImage(svgUrl, onImageLoad);
      if (svgImg) {
        const scale = Math.max(width / svgImg.naturalWidth, height / svgImg.naturalHeight);
        const dw = svgImg.naturalWidth * scale;
        const dh = svgImg.naturalHeight * scale;
        ctx.drawImage(svgImg, (width - dw) / 2, (height - dh) / 2, dw, dh);
        return;
      }
      ctx.fillStyle = bg.presetId === 'night-haveli' ? '#0f172a' : '#bae6fd';
      ctx.fillRect(0, 0, width, height);
      return;
    }
    case 'gaon-chabutra-day':
    case 'gaon-chabutra-night': {
      const isNight = bg.presetId === 'gaon-chabutra-night';
      const svgPath = isNight
        ? '/assets/cinecode_scenes/gaon_chabutra_night.svg'
        : '/assets/cinecode_scenes/gaon_chabutra_day.svg';
      const sceneImg = getCachedImage(svgPath, onImageLoad);
      if (sceneImg) {
        const scale = Math.max(width / sceneImg.naturalWidth, height / sceneImg.naturalHeight);
        const dw = sceneImg.naturalWidth * scale;
        const dh = sceneImg.naturalHeight * scale;
        ctx.drawImage(sceneImg, (width - dw) / 2, (height - dh) / 2, dw, dh);
        return;
      }
      // Crisp layered procedural fallback matching Gaon Chabutra & Banyan scene
      const sky = ctx.createLinearGradient(0, 0, 0, height * 0.56);
      sky.addColorStop(0, isNight ? '#060918' : '#38bdf8');
      sky.addColorStop(1, isNight ? '#1e1b4b' : '#e0f2fe');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height * 0.56);

      if (isNight) {
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.arc(width * 0.84, height * 0.16, 40, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(width * 0.84, height * 0.18, 42, 0, Math.PI * 2);
        ctx.fill();
      }

      // Ground meadow & sandy village yard
      ctx.fillStyle = isNight ? '#14532d' : '#65a30d';
      ctx.fillRect(0, height * 0.48, width, height * 0.52);
      ctx.fillStyle = isNight ? '#422006' : '#d99b52';
      ctx.beginPath();
      ctx.ellipse(width * 0.55, height * 0.82, width * 0.54, height * 0.25, 0, 0, Math.PI * 2);
      ctx.fill();

      // Mud Huts
      drawVillageHut(ctx, width * 0.14, height * 0.43, width * 0.2, height * 0.16);
      drawVillageHut(ctx, width * 0.86, height * 0.46, width * 0.17, height * 0.14);

      // Giant Banyan Tree + Stone Chabutra
      ctx.fillStyle = isNight ? '#475569' : '#94a3b8';
      drawRoundedRect(ctx, width * 0.34, height * 0.56, width * 0.42, height * 0.1, 16);
      ctx.fill();
      ctx.fillStyle = isNight ? '#271a0c' : '#78350f';
      ctx.fillRect(width * 0.52, height * 0.2, width * 0.09, height * 0.38);
      ctx.fillStyle = isNight ? '#064e3b' : '#22c55e';
      ctx.beginPath();
      ctx.arc(width * 0.56, height * 0.18, width * 0.18, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    case 'village-huts':
    case 'village-courtyard': {
      const path = `/assets/backgrounds/${bg.presetId}.jpg`;
      const img = getCachedImage(path, onImageLoad);
      if (img) {
        const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);
        return;
      }
      // Fallback gradient while local image decodes
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, '#38bdf8');
      sky.addColorStop(0.55, '#86efac');
      sky.addColorStop(1, '#d97706');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);
      return;
    }
    case 'village-farming': {
      const sky = ctx.createLinearGradient(0, 0, 0, height * 0.56);
      sky.addColorStop(0, '#38bdf8');
      sky.addColorStop(1, '#fef9c3');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height * 0.56);

      // Morning sun
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(width * 0.16, height * 0.2, Math.min(width, height) * 0.08, 0, Math.PI * 2);
      ctx.fill();

      // Distant village hut + fields
      drawVillageHut(ctx, width * 0.72, height * 0.36, width * 0.18, height * 0.16);
      ctx.fillStyle = '#65a30d';
      ctx.fillRect(0, height * 0.5, width * 0.54, height * 0.5);

      // Ploughed brown soil furrows (farmland)
      ctx.fillStyle = '#78350f';
      ctx.fillRect(width * 0.5, height * 0.5, width * 0.5, height * 0.5);
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 4;
      for (let i = 0; i < 8; i++) {
        const y0 = height * (0.55 + i * 0.055);
        ctx.beginPath();
        ctx.moveTo(width * 0.52, y0);
        ctx.lineTo(width, y0 + 26);
        ctx.stroke();
      }

      // Irrigation water channel between crops and ploughed field
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.moveTo(width * 0.46, height * 0.5);
      ctx.lineTo(width * 0.52, height * 0.5);
      ctx.lineTo(width * 0.56, height);
      ctx.lineTo(width * 0.4, height);
      ctx.closePath();
      ctx.fill();

      // Swaying green & golden crops on left
      const sway = isPlaying ? Math.sin(time * 2.2) * 5 : 0;
      for (let r = 0; r < 14; r++) {
        const cx = width * (0.04 + r * 0.028);
        const cy = height * (0.62 + (r % 3) * 0.11);
        ctx.strokeStyle = r % 2 === 0 ? '#15803d' : '#eab308';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cx, cy + 28);
        ctx.quadraticCurveTo(cx + sway, cy + 8, cx + sway * 1.4, cy - 16);
        ctx.stroke();
      }
      break;
    }
    case 'village-harvest': {
      const sky = ctx.createLinearGradient(0, 0, 0, height * 0.55);
      sky.addColorStop(0, '#7dd3fc');
      sky.addColorStop(1, '#fef08a');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height * 0.55);

      ctx.fillStyle = '#ca8a04';
      ctx.fillRect(0, height * 0.5, width, height * 0.5);

      // Golden harvest grass field lines
      ctx.fillStyle = '#eab308';
      ctx.fillRect(0, height * 0.5, width, height * 0.18);

      // Two golden haystacks (puaal / khaliyan)
      [0.2, 0.78].forEach((hx) => {
        const cx = width * hx;
        const cy = height * 0.72;
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#854d0e';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cx - 72, cy);
        ctx.quadraticCurveTo(cx, cy - 120, cx + 72, cy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });

      // Packed earth khaliyan courtyard center
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.ellipse(width * 0.5, height * 0.8, width * 0.28, height * 0.14, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'village-market': {
      const sky = ctx.createLinearGradient(0, 0, 0, height * 0.55);
      sky.addColorStop(0, '#60a5fa');
      sky.addColorStop(1, '#fed7aa');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height * 0.55);

      ctx.fillStyle = '#4ade80';
      ctx.fillRect(0, height * 0.5, width, height * 0.16);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(0, height * 0.62, width, height * 0.38);

      // Haat bazaar striped stalls
      [
        { rx: 0.18, col: '#dc2626' },
        { rx: 0.78, col: '#16a34a' },
      ].forEach(({ rx, col }) => {
        const sx = width * rx;
        const sy = height * 0.44;
        ctx.fillStyle = '#78350f';
        ctx.fillRect(sx - 68, sy, 10, height * 0.24);
        ctx.fillRect(sx + 58, sy, 10, height * 0.24);
        ctx.fillStyle = col;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 3;
        drawRoundedRect(ctx, sx - 82, sy - 26, 164, 34, 8);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(sx - 64, sy + 64, 128, 36);
        ctx.strokeRect(sx - 64, sy + 64, 128, 36);
      });
      break;
    }
    case 'car-interior': {
      // Moving scenery outside front windshield
      const sky = ctx.createLinearGradient(0, 0, 0, height * 0.56);
      sky.addColorStop(0, '#38bdf8');
      sky.addColorStop(1, '#e0f2fe');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height * 0.56);

      ctx.fillStyle = '#4ade80';
      ctx.fillRect(0, height * 0.44, width, height * 0.36);

      // Perspective village road outside windshield
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(width * 0.44, height * 0.44);
      ctx.lineTo(width * 0.56, height * 0.44);
      ctx.lineTo(width * 0.85, height * 0.78);
      ctx.lineTo(width * 0.15, height * 0.78);
      ctx.closePath();
      ctx.fill();

      // Scrolling dashed center road stripes & passing roadside trees
      const travel = isPlaying ? time * 140 : 0;
      ctx.fillStyle = '#fef08a';
      for (let i = 0; i < 4; i++) {
        const p = ((i / 4) + (time * (isPlaying ? 1.4 : 0))) % 1;
        const sy = height * (0.45 + p * 0.3);
        ctx.fillRect(width * 0.495 - p * 4, sy, 4 + p * 8, 12 + p * 24);
      }
      [0.12, 0.28, 0.72, 0.88].forEach((txBase, idx) => {
        const shift = ((travel + idx * 180) % (width * 0.4));
        const tx = txBase < 0.5 ? width * txBase - shift * 0.25 : width * txBase + shift * 0.25;
        ctx.fillStyle = '#15803d';
        ctx.beginPath();
        ctx.arc(tx, height * 0.38, 34, 0, Math.PI * 2);
        ctx.fill();
      });

      // Car roof headliner + windshield A-pillars
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, width, height * 0.11);
      ctx.beginPath();
      ctx.moveTo(0, height * 0.1);
      ctx.lineTo(width * 0.08, height * 0.1);
      ctx.lineTo(width * 0.03, height * 0.72);
      ctx.lineTo(0, height * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(width, height * 0.1);
      ctx.lineTo(width * 0.92, height * 0.1);
      ctx.lineTo(width * 0.97, height * 0.72);
      ctx.lineTo(width, height * 0.72);
      ctx.closePath();
      ctx.fill();

      // Rear-view mirror gently swaying
      ctx.save();
      ctx.translate(width * 0.5, height * 0.12);
      ctx.rotate(isPlaying ? Math.sin(time * 3.5) * 0.05 : 0);
      ctx.fillStyle = '#1e293b';
      drawRoundedRect(ctx, -56, 0, 112, 28, 8);
      ctx.fill();
      ctx.fillStyle = '#7dd3fc';
      drawRoundedRect(ctx, -48, 4, 96, 20, 5);
      ctx.fill();
      ctx.restore();

      // Car dashboard & seats silhouette in lower foreground
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(0, height * 0.7);
      ctx.quadraticCurveTo(width * 0.5, height * 0.64, width, height * 0.7);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();

      // Glowing speedometer cluster + steering wheel turning smoothly
      const wheelRot = isPlaying ? Math.sin(time * 2.4) * 0.18 : 0;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(width * 0.28, height * 0.76, 42, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(width * 0.28, height * 0.75);
      ctx.lineTo(
        width * 0.28 + Math.cos(-Math.PI * 0.65 + (isPlaying ? Math.sin(time * 4) * 0.35 : 0)) * 28,
        height * 0.75 + Math.sin(-Math.PI * 0.65) * 28,
      );
      ctx.stroke();

      ctx.save();
      ctx.translate(width * 0.28, height * 0.84);
      ctx.rotate(wheelRot);
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(0, 0, 68, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      break;
    }
    case 'tractor-interior': {
      const sky = ctx.createLinearGradient(0, 0, 0, height * 0.48);
      sky.addColorStop(0, '#38bdf8');
      sky.addColorStop(1, '#fef9c3');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height * 0.48);

      // Ploughed farm field scrolling under hood
      ctx.fillStyle = '#78350f';
      ctx.fillRect(0, height * 0.46, width, height * 0.54);
      const scrollY = isPlaying ? (time * 90) % 44 : 0;
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 4;
      for (let i = 0; i < 8; i++) {
        const y = height * 0.48 + i * 44 + scrollY;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // Projecting red tractor engine hood + exhaust chimney vibrating in cab POV
      const engVib = isPlaying ? Math.sin(time * 24) * 2 : 0;
      ctx.save();
      ctx.translate(0, engVib);
      ctx.fillStyle = '#dc2626';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(width * 0.34, height);
      ctx.lineTo(width * 0.41, height * 0.52);
      ctx.lineTo(width * 0.59, height * 0.52);
      ctx.lineTo(width * 0.66, height);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#334155';
      drawRoundedRect(ctx, width * 0.54, height * 0.25, 18, height * 0.28, 6);
      ctx.fill();
      ctx.stroke();
      if (isPlaying) {
        const puffY = height * 0.22 - ((time * 42) % 44);
        ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
        ctx.beginPath();
        ctx.arc(width * 0.56, puffY, 16, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // Yellow tractor canopy roof & pillars overhead
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, 0, width, height * 0.09);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(width * 0.06, height * 0.09, 14, height * 0.7);
      ctx.fillRect(width * 0.92, height * 0.09, 14, height * 0.7);

      // Tractor cab steering wheel
      ctx.save();
      ctx.translate(width * 0.5, height * 0.84);
      ctx.rotate(isPlaying ? Math.sin(time * 2.8) * 0.2 : 0);
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(0, 0, 74, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-70, 0);
      ctx.lineTo(70, 0);
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 70);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'bus-interior': {
      // Wide rural bus interior with scrolling trees through passenger windows
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(0, height * 0.14, width, height * 0.44);
      const treeShift = isPlaying ? (time * 160) % (width + 160) : 0;
      ctx.fillStyle = '#16a34a';
      for (let i = 0; i < 6; i++) {
        const tx = ((i * 260 - treeShift + width * 2) % (width + 200)) - 100;
        ctx.beginPath();
        ctx.arc(tx, height * 0.46, 54, 0, Math.PI * 2);
        ctx.fill();
      }
      // Bus window pillars + blue interior wall & seats
      ctx.fillStyle = '#1e3a8a';
      ctx.fillRect(0, 0, width, height * 0.15);
      ctx.fillRect(0, height * 0.56, width, height * 0.44);
      [0.02, 0.33, 0.66, 0.96].forEach((px) => {
        ctx.fillRect(width * px - 12, height * 0.14, 24, height * 0.44);
      });
      // Metal overhead grab rail
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(width * 0.05, height * 0.11);
      ctx.lineTo(width * 0.95, height * 0.11);
      ctx.stroke();
      // Bus bench backrests
      ctx.fillStyle = '#b45309';
      drawRoundedRect(ctx, width * 0.08, height * 0.7, width * 0.32, height * 0.22, 12);
      ctx.fill();
      drawRoundedRect(ctx, width * 0.6, height * 0.7, width * 0.32, height * 0.22, 12);
      ctx.fill();
      break;
    }
    case 'village-well': {
      const sky = ctx.createLinearGradient(0, 0, 0, height * 0.55);
      sky.addColorStop(0, '#34d399');
      sky.addColorStop(1, '#fef9c3');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height * 0.55);

      ctx.fillStyle = '#65a30d';
      ctx.fillRect(0, height * 0.5, width, height * 0.5);

      // Winding village path
      ctx.fillStyle = '#ca8a04';
      ctx.beginPath();
      ctx.moveTo(width * 0.35, height);
      ctx.quadraticCurveTo(width * 0.45, height * 0.68, width * 0.72, height * 0.52);
      ctx.lineTo(width * 0.85, height * 0.52);
      ctx.quadraticCurveTo(width * 0.65, height * 0.72, width * 0.58, height);
      ctx.closePath();
      ctx.fill();

      // Thatched mud huts
      drawVillageHut(ctx, width * 0.04, height * 0.38, width * 0.19, height * 0.18);
      drawVillageHut(ctx, width * 0.36, height * 0.37, width * 0.2, height * 0.17);
      drawVillageHut(ctx, width * 0.6, height * 0.4, width * 0.14, height * 0.14);

      // Big shade tree
      const tx = width * 0.28;
      const ty = height * 0.64;
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(tx - 24, ty);
      ctx.quadraticCurveTo(tx - 16, ty - 90, tx - 38, ty - 170);
      ctx.lineTo(tx + 38, ty - 170);
      ctx.quadraticCurveTo(tx + 16, ty - 90, tx + 24, ty);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#15803d';
      [
        [0, -210, 130],
        [-95, -180, 90],
        [95, -180, 90],
      ].forEach(([dx, dy, r]) => {
        ctx.beginPath();
        ctx.arc(tx + dx, ty + dy, r, 0, Math.PI * 2);
        ctx.fill();
      });

      // Stone circular water well (Kua)
      const wx = width * 0.2;
      const wy = height * 0.78;
      ctx.fillStyle = '#94a3b8';
      ctx.strokeStyle = '#334155';
      ctx.beginPath();
      ctx.ellipse(wx, wy + 26, 95, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#64748b';
      ctx.fillRect(wx - 68, wy - 36, 136, 56);
      ctx.strokeRect(wx - 68, wy - 36, 136, 56);
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.ellipse(wx, wy - 36, 68, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.ellipse(wx, wy - 36, 48, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      // Wooden pulley frame
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(wx - 58, wy - 36);
      ctx.lineTo(wx - 58, wy - 102);
      ctx.lineTo(wx + 58, wy - 102);
      ctx.lineTo(wx + 58, wy - 36);
      ctx.stroke();
      break;
    }
    case 'village-chaupal': {
      const sky = ctx.createLinearGradient(0, 0, 0, height * 0.6);
      sky.addColorStop(0, '#38bdf8');
      sky.addColorStop(1, '#e0f2fe');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height * 0.6);

      // Distant soft clouds
      const drift = isPlaying ? (time * 12) % (width + 180) : 0;
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      [0.2, 0.72].forEach((cx, i) => {
        const px = ((cx * width + drift * (i + 1) * 0.4) % (width + 140)) - 70;
        const py = height * (0.14 + i * 0.08);
        ctx.beginPath();
        ctx.arc(px, py, 26, 0, Math.PI * 2);
        ctx.arc(px + 24, py - 8, 32, 0, Math.PI * 2);
        ctx.arc(px + 52, py, 24, 0, Math.PI * 2);
        ctx.fill();
      });

      // Distant greenery & hills
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(0, height * 0.46, width, height * 0.16);
      ctx.fillStyle = '#16a34a';
      for (let x = 0; x < width + 80; x += 72) {
        ctx.beginPath();
        ctx.arc(x, height * 0.47, 46, 0, Math.PI * 2);
        ctx.fill();
      }

      // Dusty village ground & road
      const ground = ctx.createLinearGradient(0, height * 0.56, 0, height);
      ground.addColorStop(0, '#fcd34d');
      ground.addColorStop(1, '#d97706');
      ctx.fillStyle = ground;
      ctx.fillRect(0, height * 0.56, width, height * 0.44);

      // Grass patches
      ctx.fillStyle = '#65a30d';
      ctx.fillRect(0, height * 0.56, width * 0.34, height * 0.07);
      ctx.fillRect(width * 0.68, height * 0.56, width * 0.32, height * 0.07);

      // Two village huts
      drawVillageHut(ctx, width * 0.05, height * 0.42, width * 0.16, height * 0.16);
      drawVillageHut(ctx, width * 0.81, height * 0.43, width * 0.15, height * 0.15);

      // Big Banyan Tree + circular stone chabutra in center-right
      const treeX = width * 0.56;
      const treeBaseY = height * 0.62;
      ctx.fillStyle = '#78350f';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(treeX - 38, treeBaseY);
      ctx.quadraticCurveTo(treeX - 24, treeBaseY - 90, treeX - 55, treeBaseY - 170);
      ctx.lineTo(treeX + 55, treeBaseY - 170);
      ctx.quadraticCurveTo(treeX + 24, treeBaseY - 90, treeX + 38, treeBaseY);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Banyan canopy
      ctx.fillStyle = '#15803d';
      [
        [0, -210, 115],
        [-95, -180, 82],
        [95, -180, 82],
        [-50, -245, 78],
        [55, -245, 78],
      ].forEach(([dx, dy, r]) => {
        ctx.beginPath();
        ctx.arc(treeX + dx, treeBaseY + dy, r, 0, Math.PI * 2);
        ctx.fill();
      });

      // Circular brick chabutra platform
      ctx.fillStyle = '#94a3b8';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(treeX, treeBaseY + 12, 130, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.ellipse(treeX, treeBaseY + 2, 126, 26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Foreground palm trunk & swaying fronds on left
      const sway = isPlaying ? Math.sin(time * 2.2) * 8 : 0;
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.moveTo(width * 0.08, height * 0.86);
      ctx.quadraticCurveTo(width * 0.11, height * 0.52, width * 0.14, height * 0.25);
      ctx.lineTo(width * 0.165, height * 0.25);
      ctx.quadraticCurveTo(width * 0.14, height * 0.52, width * 0.115, height * 0.86);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#14532d';
      ctx.fillStyle = '#22c55e';
      [-2.4, -1.6, -0.7, 0.2, 0.9].forEach((ang) => {
        ctx.save();
        ctx.translate(width * 0.15, height * 0.25);
        ctx.rotate(ang + sway * 0.01);
        ctx.beginPath();
        ctx.ellipse(65, 0, 72, 16, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });
      break;
    }
    case 'city-street': {
      const sky = ctx.createLinearGradient(0, 0, 0, height * 0.62);
      sky.addColorStop(0, '#0284c7');
      sky.addColorStop(1, '#bae6fd');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height * 0.62);

      // City buildings
      const colors = ['#64748b', '#475569', '#94a3b8', '#334155', '#64748b'];
      const bw = width / 5;
      for (let i = 0; i < 5; i++) {
        const bh = height * (0.28 + ((i * 19) % 18) / 100);
        const bx = i * bw;
        const by = height * 0.62 - bh;
        ctx.fillStyle = colors[i];
        ctx.fillRect(bx + 2, by, bw - 4, bh);
        ctx.fillStyle = '#e0f2fe';
        for (let wy = by + 16; wy < height * 0.55; wy += 32) {
          for (let wx = bx + 16; wx < bx + bw - 26; wx += 30) {
            ctx.fillRect(wx, wy, 14, 18);
          }
        }
      }
      // Sidewalk
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(0, height * 0.62, width, height * 0.1);
      // Road
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, height * 0.72, width, height * 0.28);
      ctx.fillStyle = '#facc15';
      for (let x = 20; x < width; x += 90) {
        ctx.fillRect(x, height * 0.85, 48, 8);
      }
      break;
    }
    case 'jungle-river': {
      const sky = ctx.createLinearGradient(0, 0, 0, height * 0.45);
      sky.addColorStop(0, '#4ade80');
      sky.addColorStop(1, '#fef08a');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height * 0.45);

      ctx.fillStyle = '#15803d';
      ctx.fillRect(0, height * 0.36, width, height * 0.3);
      ctx.fillStyle = '#166534';
      for (let x = 0; x < width + 60; x += 64) {
        ctx.beginPath();
        ctx.arc(x, height * 0.36, 48, 0, Math.PI * 2);
        ctx.fill();
      }
      // River
      const river = ctx.createLinearGradient(0, height * 0.62, 0, height);
      river.addColorStop(0, '#0ea5e9');
      river.addColorStop(1, '#0369a1');
      ctx.fillStyle = river;
      ctx.fillRect(0, height * 0.62, width, height * 0.38);

      // Ripples
      ctx.strokeStyle = 'rgba(255,255,255,0.4)';
      ctx.lineWidth = 3;
      const offset = isPlaying ? (time * 40) % 120 : 0;
      for (let i = 0; i < 6; i++) {
        const rx = ((i * 220 + offset) % (width + 100)) - 50;
        const ry = height * (0.7 + (i % 3) * 0.08);
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx + 60, ry);
        ctx.stroke();
      }
      break;
    }
    case 'solid': {
      ctx.fillStyle = bg.solidColor || '#22c55e';
      ctx.fillRect(0, 0, width, height);
      break;
    }
    case 'night-city': {
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, '#090d1f');
      sky.addColorStop(0.65, '#1e1b4b');
      sky.addColorStop(1, '#312e81');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let i = 0; i < 36; i++) {
        const sx = ((i * 197) % 100) * (width / 100);
        const sy = ((i * 83) % 55) * (height / 100);
        ctx.beginPath();
        ctx.arc(sx, sy, (i % 3) + 1, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(width * 0.82, height * 0.18, Math.min(width, height) * 0.06, 0, Math.PI * 2);
      ctx.fill();

      const groundY = height * 0.72;
      const bCount = 9;
      const bw = width / bCount;
      for (let i = 0; i < bCount; i++) {
        const bh = height * (0.2 + ((i * 37) % 24) / 100);
        ctx.fillStyle = i % 2 === 0 ? '#0f172a' : '#1e293b';
        ctx.fillRect(i * bw, groundY - bh, bw + 2, bh + height * 0.3);
        ctx.fillStyle = '#fde047';
        for (let wy = groundY - bh + 18; wy < groundY - 24; wy += 28) {
          for (let wx = i * bw + 14; wx < (i + 1) * bw - 18; wx += 26) {
            if ((wx + wy) % 3 !== 0) {
              ctx.fillRect(wx, wy, 10, 14);
            }
          }
        }
      }
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, groundY, width, height - groundY);
      break;
    }
    case 'classroom': {
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(0, 0, width, height * 0.72);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(0, height * 0.72, width, height * 0.28);
      const bx = width * 0.14;
      const by = height * 0.12;
      const bW = width * 0.72;
      const bH = height * 0.44;
      ctx.fillStyle = '#78350f';
      drawRoundedRect(ctx, bx - 12, by - 12, bW + 24, bH + 24, 14);
      ctx.fill();
      ctx.fillStyle = '#14532d';
      drawRoundedRect(ctx, bx, by, bW, bH, 6);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(bx + 40, by + 56);
      ctx.lineTo(bx + 180, by + 56);
      ctx.stroke();
      break;
    }
    case 'sunset-desert': {
      const sky = ctx.createLinearGradient(0, 0, 0, height * 0.72);
      sky.addColorStop(0, '#5b21b6');
      sky.addColorStop(0.55, '#ea580c');
      sky.addColorStop(1, '#fbbf24');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = 'rgba(254, 240, 138, 0.9)';
      ctx.beginPath();
      ctx.arc(width * 0.5, height * 0.52, Math.min(width, height) * 0.14, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.moveTo(0, height * 0.72);
      ctx.quadraticCurveTo(width * 0.28, height * 0.58, width * 0.58, height * 0.72);
      ctx.quadraticCurveTo(width * 0.82, height * 0.82, width, height * 0.66);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.moveTo(0, height * 0.82);
      ctx.quadraticCurveTo(width * 0.45, height * 0.72, width, height * 0.84);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'studio-stage': {
      const bgGrad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.35,
        40,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.75,
      );
      bgGrad.addColorStop(0, '#334155');
      bgGrad.addColorStop(1, '#0f172a');
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, height * 0.74, width, height * 0.26);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, height * 0.74);
      ctx.lineTo(width, height * 0.74);
      ctx.stroke();
      break;
    }
    case 'sunny-park':
    default: {
      const sky = ctx.createLinearGradient(0, 0, 0, height * 0.7);
      sky.addColorStop(0, '#0ea5e9');
      sky.addColorStop(1, '#bae6fd');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = '#4ade80';
      ctx.beginPath();
      ctx.moveTo(0, height * 0.7);
      ctx.quadraticCurveTo(width * 0.28, height * 0.58, width * 0.55, height * 0.68);
      ctx.quadraticCurveTo(width * 0.82, height * 0.78, width, height * 0.64);
      ctx.lineTo(width, height);
      ctx.lineTo(0, height);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#22c55e';
      ctx.fillRect(0, height * 0.73, width, height * 0.27);
      break;
    }
    case 'haunted-mansion': {
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, '#050814');
      sky.addColorStop(0.55, '#2e1065');
      sky.addColorStop(1, '#111827');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      // Full blood/harvest moon
      ctx.fillStyle = 'rgba(254, 240, 138, 0.9)';
      ctx.beginPath();
      ctx.arc(width * 0.78, height * 0.2, Math.min(width, height) * 0.1, 0, Math.PI * 2);
      ctx.fill();

      // Haunted Haveli Mansion silhouette
      const mx = width * 0.28;
      const my = height * 0.22;
      const mw = width * 0.44;
      const mh = height * 0.52;
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      ctx.fillRect(mx, my + 70, mw, mh - 70);
      ctx.strokeRect(mx, my + 70, mw, mh - 70);
      // Spooky towers & spires
      ctx.fillRect(mx - 40, my + 20, 75, mh - 20);
      ctx.fillRect(mx + mw - 35, my + 20, 75, mh - 20);
      [mx - 48, mx + mw * 0.42, mx + mw - 43].forEach((rx) => {
        ctx.beginPath();
        ctx.moveTo(rx, my + 24);
        ctx.lineTo(rx + 46, my - 46);
        ctx.lineTo(rx + 92, my + 24);
        ctx.closePath();
        ctx.fill();
      });
      // Glowing eerie windows
      const flicker = isPlaying && Math.sin(time * 9) > 0.4 ? '#f97316' : '#facc15';
      ctx.fillStyle = flicker;
      [mx + 60, mx + mw * 0.46, mx + mw - 85].forEach((wx) => {
        ctx.fillRect(wx, my + 120, 26, 42);
      });
      // Misty ground
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(0, height * 0.72, width, height * 0.28);
      break;
    }
    case 'spooky-forest': {
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, '#020617');
      sky.addColorStop(0.6, '#1e1b4b');
      sky.addColorStop(1, '#064e3b');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
      ctx.beginPath();
      ctx.arc(width * 0.5, height * 0.2, Math.min(width, height) * 0.08, 0, Math.PI * 2);
      ctx.fill();

      // Twisted dead trees
      ctx.strokeStyle = '#090d16';
      ctx.fillStyle = '#090d16';
      [0.12, 0.28, 0.74, 0.9].forEach((rx, idx) => {
        const bx = width * rx;
        const by = height * 0.75;
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(bx + (idx % 2 === 0 ? 18 : -18), by - 140, bx, by - 260);
        ctx.stroke();
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.moveTo(bx, by - 160);
        ctx.lineTo(bx - 55, by - 225);
        ctx.moveTo(bx, by - 190);
        ctx.lineTo(bx + 60, by - 255);
        ctx.stroke();
      });
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, height * 0.74, width, height * 0.26);
      break;
    }
    case 'graveyard-fog': {
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, '#090d16');
      sky.addColorStop(0.65, '#312e81');
      sky.addColorStop(1, '#1f2937');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(width * 0.22, height * 0.18, Math.min(width, height) * 0.07, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#111827';
      ctx.fillRect(0, height * 0.68, width, height * 0.32);

      // Tombstones & iron fence
      ctx.fillStyle = '#475569';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3;
      [0.18, 0.36, 0.64, 0.84].forEach((rx, i) => {
        const gx = width * rx;
        const gy = height * (0.72 + (i % 2) * 0.04);
        drawRoundedRect(ctx, gx - 24, gy - 68, 48, 68, 20);
        ctx.fill();
        ctx.stroke();
      });
      break;
    }
    case 'kailash-peaks': {
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, '#090d16');
      sky.addColorStop(0.55, '#312e81');
      sky.addColorStop(1, '#1e3a8a');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      // Crescent moon & stars
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(width * 0.82, height * 0.18, Math.min(width, height) * 0.06, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(width * 0.84, height * 0.16, Math.min(width, height) * 0.055, 0, Math.PI * 2);
      ctx.fill();

      // Snow-capped Himalayan peaks
      [
        [0.0, 0.35, 0.78, '#94a3b8'],
        [0.25, 0.52, 0.32, '#e2e8f0'],
        [0.58, 0.88, 0.44, '#cbd5e1'],
      ].forEach(([l, mid, pkY, col]) => {
        ctx.fillStyle = col as string;
        ctx.beginPath();
        ctx.moveTo(width * (l as number), height * 0.8);
        ctx.lineTo(width * (mid as number), height * (pkY as number));
        ctx.lineTo(width * ((mid as number) + 0.35), height * 0.8);
        ctx.closePath();
        ctx.fill();
      });
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(0, height * 0.76, width, height * 0.24);
      break;
    }
    case 'vaikuntha-lotus': {
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, '#1e1b4b');
      sky.addColorStop(0.55, '#6d28d9');
      sky.addColorStop(1, '#0369a1');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      // Celestial golden aura behind center
      const aura = ctx.createRadialGradient(
        width * 0.5,
        height * 0.44,
        20,
        width * 0.5,
        height * 0.44,
        width * 0.34,
      );
      aura.addColorStop(0, 'rgba(250, 204, 21, 0.45)');
      aura.addColorStop(1, 'rgba(250, 204, 21, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, width, height);

      // Cosmic ocean waves & floating lotuses
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(0, height * 0.72, width, height * 0.28);
      [0.2, 0.5, 0.8].forEach((lx) => {
        const px = width * lx;
        const py = height * 0.78;
        ctx.fillStyle = '#16a34a';
        ctx.beginPath();
        ctx.ellipse(px, py + 8, 56, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f472b6';
        [-16, 0, 16].forEach((dx) => {
          ctx.beginPath();
          ctx.ellipse(px + dx, py - 4, 15, 22, dx * 0.02, 0, Math.PI * 2);
          ctx.fill();
        });
      });
      break;
    }
    case 'swarga-palace': {
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, '#fef3c7');
      sky.addColorStop(0.55, '#f59e0b');
      sky.addColorStop(1, '#92400e');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      // Golden clouds & ornate darbar pillars
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      [0.18, 0.5, 0.84].forEach((cx) => {
        ctx.beginPath();
        ctx.arc(width * cx, height * 0.22, 42, 0, Math.PI * 2);
        ctx.arc(width * cx + 38, height * 0.24, 32, 0, Math.PI * 2);
        ctx.fill();
      });
      [0.14, 0.86].forEach((px) => {
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 4;
        drawRoundedRect(ctx, width * px - 22, height * 0.14, 44, height * 0.64, 8);
        ctx.fill();
        ctx.stroke();
      });
      ctx.fillStyle = '#b45309';
      ctx.fillRect(0, height * 0.74, width, height * 0.26);
      break;
    }
    case 'ram-ayodhya': {
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, '#7c2d12');
      sky.addColorStop(0.55, '#ea580c');
      sky.addColorStop(1, '#fde68a');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      // Temple dome silhouette + saffron flag
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(width * 0.34, height * 0.72);
      ctx.lineTo(width * 0.5, height * 0.26);
      ctx.lineTo(width * 0.66, height * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(width * 0.5, height * 0.14);
      ctx.lineTo(width * 0.58, height * 0.18);
      ctx.lineTo(width * 0.5, height * 0.22);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#d97706';
      ctx.fillRect(0, height * 0.72, width, height * 0.28);
      break;
    }
  }
}

function drawWeatherEffect(
  ctx: CanvasRenderingContext2D,
  weather: WeatherEffectId | undefined,
  width: number,
  height: number,
  time: number,
) {
  if (!weather || weather === 'none') return;
  ctx.save();
  if (weather === 'rain') {
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.65)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 65; i++) {
      const x = ((i * 97 + time * 180) % (width + 60)) - 30;
      const y = ((i * 131 + time * 640) % (height + 40)) - 20;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 8, y + 22);
      ctx.stroke();
    }
  } else if (weather === 'snow') {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    for (let i = 0; i < 48; i++) {
      const x = ((i * 113 + Math.sin(time * 2 + i) * 28) % width + width) % width;
      const y = (i * 89 + time * 95) % height;
      ctx.beginPath();
      ctx.arc(x, y, (i % 3) + 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (weather === 'petals') {
    for (let i = 0; i < 28; i++) {
      const x = ((i * 149 + time * 70 + Math.sin(time * 3 + i) * 25) % width + width) % width;
      const y = (i * 107 + time * 85) % height;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(time * 2 + i);
      ctx.fillStyle = i % 2 === 0 ? '#f472b6' : '#fbbf24';
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (weather === 'fireflies') {
    for (let i = 0; i < 26; i++) {
      const x = ((i * 167 + Math.sin(time * 1.4 + i) * 45) % width + width) % width;
      const y = ((i * 93 + Math.cos(time * 1.2 + i) * 35) % height + height) % height;
      const glow = 0.35 + 0.65 * Math.abs(Math.sin(time * 3 + i));
      ctx.fillStyle = `rgba(253, 224, 71, ${glow.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x, y, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (weather === 'haunted-fog') {
    for (let i = 0; i < 9; i++) {
      const x = ((i * 210 + time * (24 + (i % 3) * 10)) % (width + 260)) - 130;
      const y = height * (0.62 + (i % 4) * 0.09);
      ctx.fillStyle = 'rgba(148, 163, 184, 0.24)';
      ctx.beginPath();
      ctx.ellipse(x, y, 160, 42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (weather === 'divine-aura') {
    for (let i = 0; i < 36; i++) {
      const x = ((i * 109 + Math.sin(time * 1.3 + i) * 32) % (width - 40)) + 20;
      const y = height - (((i * 83 + time * 44) % (height - 20)) + 10);
      const glow = 0.4 + 0.5 * Math.abs(Math.sin(time * 3 + i));
      ctx.fillStyle = `rgba(250, 204, 21, ${glow.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(x, y, 3.5 + (i % 3), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawDogCharacter(
  ctx: CanvasRenderingContext2D,
  layer: CharacterLayer,
  time: number,
  isPlaying: boolean,
  lipSyncOpen: number | null,
) {
  const walkStep = layer.pose === 'walk' && isPlaying ? Math.sin(time * 10) * 12 : 0;
  const tailWag = isPlaying ? Math.sin(time * 14) * 0.45 : 0.2;
  const bob = layer.pose === 'jump' && isPlaying ? -Math.abs(Math.sin(time * 6)) * 16 : 0;
  const isSleep = layer.pose === 'sleep';

  ctx.save();
  ctx.translate(0, bob + (isSleep ? 24 : 0));
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3.5;

  // Shadow
  ctx.fillStyle = 'rgba(15,23,42,0.18)';
  ctx.beginPath();
  ctx.ellipse(0, 56 - bob * 0.5, 48, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Tail
  ctx.save();
  ctx.translate(-44, 0);
  ctx.rotate(-0.6 + tailWag);
  ctx.fillStyle = layer.primaryColor;
  drawRoundedRect(ctx, -26, -6, 28, 11, 5);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Legs
  [
    [-30 + walkStep, 20],
    [-14 - walkStep, 20],
    [22 - walkStep, 20],
    [36 + walkStep, 20],
  ].forEach(([lx, ly]) => {
    ctx.fillStyle = layer.primaryColor;
    drawRoundedRect(ctx, lx - 5, ly, 10, 32, 5);
    ctx.fill();
    ctx.stroke();
  });

  // Body
  ctx.fillStyle = layer.primaryColor;
  ctx.beginPath();
  ctx.ellipse(-2, 6, 44, 24, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Collar
  ctx.fillStyle = '#ef4444';
  drawRoundedRect(ctx, 20, -16, 16, 28, 6);
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = layer.primaryColor;
  ctx.beginPath();
  ctx.arc(38, -16, 24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Snout
  ctx.fillStyle = layer.secondaryColor;
  ctx.beginPath();
  ctx.ellipse(58, -10, 14, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Nose
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(69, -14, 4, 0, Math.PI * 2);
  ctx.fill();

  // Floppy ear
  ctx.fillStyle = layer.secondaryColor;
  ctx.beginPath();
  ctx.ellipse(24, -10, 8, 17, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Eye
  if (isSleep) {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(39, -21);
    ctx.lineTo(49, -21);
    ctx.stroke();

    // Floating Zzz
    const zFloat = isPlaying ? (time * 18) % 24 : 6;
    ctx.fillStyle = '#38bdf8';
    ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText('Z', 56, -42 - zFloat * 0.4);
    ctx.font = '800 14px system-ui, sans-serif';
    ctx.fillText('z', 68, -56 - zFloat * 0.6);
  } else {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(44, -22, 3.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Barking/Lip-sync mouth
  const openAmt =
    lipSyncOpen !== null
      ? lipSyncOpen
      : layer.expression === 'talking' || (isPlaying && layer.animateTalk)
        ? Math.abs(Math.sin(time * 10)) * 0.6
        : 0;
  if (openAmt > 0.15) {
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.ellipse(56, -2, 7, 3 + openAmt * 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

const MYTHOLOGY_IDS = new Set([
  'brahma',
  'vishnu',
  'shiva',
  'indra',
  'ganesh',
  'hanuman',
  'ram',
  'durga',
  'lakshmi',
  'zeus',
  'anubis',
]);

const MULTI_ARM_DEITIES = new Set(['brahma', 'vishnu', 'ganesh', 'durga', 'lakshmi']);
const CROWNED_DEITIES = new Set([
  'brahma',
  'vishnu',
  'indra',
  'ganesh',
  'hanuman',
  'ram',
  'durga',
  'lakshmi',
]);
const DHOTI_DEITIES = new Set(['brahma', 'vishnu', 'indra', 'ganesh', 'hanuman', 'ram', 'shiva']);
const SAREE_DEITIES = new Set(['durga', 'lakshmi']);

const SKIN_TONE_BY_PRESET: Record<string, string> = {
  zombie: '#84cc16',
  ghost: '#f1f5f9',
  skeleton: '#f1f5f9',
  witch: '#a3e635',
  kisan: '#c27c4e',
  meera: '#f5cba7',
  youth: '#f5cba7',
  sita: '#f5cba7',
  dadi: '#f1c29b',
  vishnu: '#7dd3fc',
  ram: '#7dd3fc',
  shiva: '#cbd5e1',
  ganesh: '#fdba74',
  hanuman: '#fb923c',
  anubis: '#1e293b',
  durga: '#fde68a',
  lakshmi: '#fde68a',
  brahma: '#f5cba7',
  indra: '#f5cba7',
  zeus: '#f5cba7',
};

function drawMythologyBackLayer(
  ctx: CanvasRenderingContext2D,
  layer: CharacterLayer,
  skinTone: string,
  time: number,
  isPlaying: boolean,
  leftRigRad: number,
  rightRigRad: number,
) {
  const pulse = isPlaying ? 0.55 + Math.sin(time * 4) * 0.15 : 0.6;
  // Golden celestial aura behind head
  ctx.save();
  ctx.strokeStyle = layer.presetId === 'anubis' ? 'rgba(245, 158, 11, 0.7)' : 'rgba(250, 204, 21, 0.85)';
  ctx.lineWidth = 4;
  ctx.fillStyle = `rgba(253, 224, 71, ${(pulse * 0.25).toFixed(2)})`;
  ctx.beginPath();
  ctx.arc(0, -48, 56, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (layer.presetId === 'vishnu') {
    // Rotating Sudarshan Chakra halo rays
    const rot = isPlaying ? time * 1.4 : 0;
    ctx.save();
    ctx.translate(46, -24);
    ctx.rotate(rot);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
      ctx.lineTo(Math.cos(a) * 20, Math.sin(a) * 20);
      ctx.stroke();
    }
    ctx.restore();
  } else if (layer.presetId === 'shiva' || layer.presetId === 'durga') {
    // Sacred Trishul (trident)
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(46, 86);
    ctx.lineTo(46, -86);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(32, -88);
    ctx.quadraticCurveTo(46, -68, 60, -88);
    ctx.moveTo(46, -104);
    ctx.lineTo(46, -72);
    ctx.stroke();
  } else if (layer.presetId === 'ram') {
    // Golden Dhanush bow over shoulder
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(-18, 6, 62, -Math.PI * 0.72, Math.PI * 0.42);
    ctx.stroke();
  } else if (layer.presetId === 'hanuman') {
    // Vanara tail + Golden Gada mace
    ctx.strokeStyle = '#ea580c';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(-24, 52);
    ctx.quadraticCurveTo(-72, 26, -54, -22);
    ctx.stroke();
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(52, 42, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (layer.presetId === 'indra' || layer.presetId === 'zeus') {
    // Vajra / Lightning bolt emblem
    ctx.fillStyle = '#fde047';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(52, -46);
    ctx.lineTo(40, -18);
    ctx.lineTo(50, -18);
    ctx.lineTo(42, 8);
    ctx.lineTo(62, -24);
    ctx.lineTo(52, -24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Upper secondary divine arms (tracks hand-tracking offsets smoothly!)
  if (MULTI_ARM_DEITIES.has(layer.presetId)) {
    [
      { sx: -26, base: -2.25 + leftRigRad * 0.6 },
      { sx: 26, base: 2.25 + rightRigRad * 0.6 },
    ].forEach(({ sx, base }) => {
      ctx.save();
      ctx.translate(sx, 2);
      ctx.rotate(base);
      ctx.fillStyle = skinTone;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.5;
      drawRoundedRect(ctx, -7, 0, 14, 38, 7);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 40, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    });
  }
  ctx.restore();
}

function drawMythologyHeadDetails(
  ctx: CanvasRenderingContext2D,
  presetId: string,
  skinTone: string,
) {
  if (presetId === 'brahma') {
    // Subtle left & right creator faces + white sage beard
    [-38, 38].forEach((ox) => {
      ctx.fillStyle = skinTone;
      ctx.beginPath();
      ctx.arc(ox, -50, 22, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(-22, -22);
    ctx.quadraticCurveTo(0, 8, 22, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (presetId === 'ganesh') {
    // Rounded elephant ears
    [-42, 42].forEach((ex) => {
      ctx.fillStyle = skinTone;
      ctx.beginPath();
      ctx.ellipse(ex, -46, 18, 26, ex < 0 ? -0.25 : 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });
    // Graceful side-curved trunk leaving mouth viseme clearly visible!
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 13;
    ctx.beginPath();
    ctx.moveTo(-4, -44);
    ctx.quadraticCurveTo(-24, -42, -28, -22);
    ctx.stroke();
    ctx.strokeStyle = skinTone;
    ctx.lineWidth = 8.5;
    ctx.beginPath();
    ctx.moveTo(-4, -44);
    ctx.quadraticCurveTo(-24, -42, -28, -22);
    ctx.stroke();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4.2;
  } else if (presetId === 'anubis') {
    // Pointed jackal ears & Egyptian nemes flaps
    [
      [-34, -12],
      [34, 12],
    ].forEach(([ex, tipShift]) => {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(ex - 10, -74);
      ctx.lineTo(ex + tipShift, -124);
      ctx.lineTo(ex + 10, -74);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
    ctx.fillStyle = '#f59e0b';
    drawRoundedRect(ctx, -44, -84, 88, 12, 5);
    ctx.fill();
    ctx.stroke();
  } else if (presetId === 'shiva') {
    // Jata hair bun + crescent moon + tripundra tilak
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(0, -96, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(14, -100, 9, 0.4, Math.PI * 1.45);
    ctx.fill();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.4;
    [-70, -65].forEach((ty) => {
      ctx.beginPath();
      ctx.moveTo(-10, ty);
      ctx.lineTo(10, ty);
      ctx.stroke();
    });
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, -61, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4.2;
  } else if (presetId === 'zeus') {
    // Silver hair, full beard & golden laurel band
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(0, -56, 43, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-26, -22);
    ctx.quadraticCurveTo(0, 12, 26, -22);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#eab308';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-36, -74);
    ctx.lineTo(36, -74);
    ctx.stroke();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4.2;
  }

  if (CROWNED_DEITIES.has(presetId)) {
    // Dark hairline + ornate golden Mukut crown + sacred tilak
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, -56, 42, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(-34, -80);
    ctx.lineTo(-22, -104);
    ctx.lineTo(0, -124);
    ctx.lineTo(22, -104);
    ctx.lineTo(34, -80);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, -96, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = presetId === 'durga' || presetId === 'lakshmi' ? '#dc2626' : '#fef08a';
    ctx.beginPath();
    ctx.arc(0, -64, 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCustomHeadwear(
  ctx: CanvasRenderingContext2D,
  headwear: NonNullable<CharacterLayer['headwear']>,
  primaryColor: string,
  secondaryColor: string,
  isBack: boolean,
): boolean {
  if (headwear === 'default') return false;
  if (headwear === 'bald') {
    // Clean bald scalp shine
    if (!isBack) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.beginPath();
      ctx.ellipse(-14, -72, 10, 5, -0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    return true;
  }

  if (headwear === 'pagdi-rajasthani' || headwear === 'pagdi-white') {
    const base = headwear === 'pagdi-white' ? '#f8fafc' : '#f59e0b';
    const band = headwear === 'pagdi-white' ? '#e2e8f0' : secondaryColor || '#dc2626';
    ctx.fillStyle = base;
    ctx.beginPath();
    ctx.ellipse(0, -76, 48, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = band;
    ctx.beginPath();
    ctx.ellipse(0, -86, 36, 15, -0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (!isBack && headwear === 'pagdi-rajasthani') {
      // Kalgi plume ornament
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.moveTo(14, -96);
      ctx.lineTo(24, -120);
      ctx.lineTo(28, -94);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    return true;
  }

  if (headwear === 'gamcha') {
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(0, -54, 42, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    drawRoundedRect(ctx, -44, -78, 88, 16, 8);
    ctx.fill();
    ctx.stroke();
    return true;
  }

  if (headwear === 'spiky') {
    ctx.fillStyle = '#0f172a';
    if (isBack) {
      ctx.beginPath();
      ctx.arc(0, -52, 43, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-42, -56);
      ctx.lineTo(-32, -104);
      ctx.lineTo(-10, -86);
      ctx.lineTo(4, -110);
      ctx.lineTo(20, -86);
      ctx.lineTo(36, -100);
      ctx.lineTo(42, -56);
      ctx.quadraticCurveTo(0, -70, -42, -56);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    return true;
  }

  if (headwear === 'parted') {
    ctx.fillStyle = '#1e293b';
    if (isBack) {
      ctx.beginPath();
      ctx.arc(0, -52, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(-42, -56);
      ctx.quadraticCurveTo(-18, -98, 16, -94);
      ctx.quadraticCurveTo(40, -86, 42, -56);
      ctx.quadraticCurveTo(8, -72, -42, -56);
      ctx.fill();
      ctx.stroke();
    }
    return true;
  }

  if (headwear === 'long-braid' || headwear === 'bun') {
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(0, -54, 43, isBack ? 0 : Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (headwear === 'long-braid') {
      drawRoundedRect(ctx, isBack ? -10 : -44, -22, 18, 56, 9);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(isBack ? 0 : -36, isBack ? -68 : -68, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    void primaryColor;
    return true;
  }

  return false;
}

function drawCustomOutfitLegs(
  ctx: CanvasRenderingContext2D,
  layer: CharacterLayer,
  legSwing: number,
  isSit: boolean,
  isGhost: boolean,
): boolean {
  const outfit = layer.outfit ?? 'default';
  if (outfit === 'default' || isGhost || isSit) return false;
  if (outfit === 'kurta-dhoti') {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.moveTo(-30, 50);
    ctx.lineTo(-26 - legSwing * 0.5, 96);
    ctx.lineTo(0, 86);
    ctx.lineTo(26 + legSwing * 0.5, 96);
    ctx.lineTo(30, 50);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    return true;
  }
  if (outfit === 'saree') {
    ctx.fillStyle = layer.primaryColor;
    ctx.beginPath();
    ctx.moveTo(-32, 42);
    ctx.lineTo(-34 - legSwing * 0.35, 98);
    ctx.lineTo(34 + legSwing * 0.35, 98);
    ctx.lineTo(32, 42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = layer.secondaryColor;
    ctx.fillRect(-33, 86, 66, 11);
    return true;
  }
  // kurta-pajama | shirt-pant | salwar-suit
  ctx.strokeStyle =
    outfit === 'kurta-pajama' ? '#f8fafc' : layer.secondaryColor || '#1e293b';
  ctx.lineWidth = outfit === 'salwar-suit' ? 16 : 13;
  ctx.beginPath();
  ctx.moveTo(-15, 56);
  ctx.lineTo(-19 - legSwing, 98);
  ctx.moveTo(15, 56);
  ctx.lineTo(19 + legSwing, 98);
  ctx.stroke();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4.2;
  return true;
}

function drawCustomOutfitTorso(
  ctx: CanvasRenderingContext2D,
  layer: CharacterLayer,
  isSide: boolean,
  isBack: boolean,
): boolean {
  const outfit = layer.outfit ?? 'default';
  if (outfit === 'default') return false;
  if (outfit === 'saree' && !isBack) {
    ctx.fillStyle = layer.secondaryColor;
    ctx.beginPath();
    ctx.moveTo(-30, -6);
    ctx.lineTo(28, 56);
    ctx.lineTo(8, 58);
    ctx.lineTo(-32, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    return true;
  }
  if ((outfit === 'kurta-dhoti' || outfit === 'kurta-pajama' || outfit === 'salwar-suit') && !isBack) {
    // Traditional kurta collar & placket
    ctx.fillStyle = layer.secondaryColor;
    drawRoundedRect(ctx, -4, -6, 8, 28, 4);
    ctx.fill();
    ctx.stroke();
    if (outfit === 'salwar-suit') {
      drawRoundedRect(ctx, isSide ? -27 : -35, 44, isSide ? 54 : 70, 14, 5);
      ctx.fill();
      ctx.stroke();
    }
    return true;
  }
  if (outfit === 'shirt-pant' && !isBack) {
    ctx.fillStyle = layer.secondaryColor;
    ctx.beginPath();
    ctx.moveTo(-14, -8);
    ctx.lineTo(0, 8);
    ctx.lineTo(14, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    return true;
  }
  return true;
}

function drawCharacterInteractOverlay(
  ctx: CanvasRenderingContext2D,
  activeTool:
    | 'plough'
    | 'shovel'
    | 'pickaxe'
    | 'tractor'
    | 'tractor-plough'
    | 'car'
    | 'harvest'
    | 'carry-pot',
  interactTint: string | undefined,
  time: number,
  isPlaying: boolean,
  wheelAngle: number,
  digSwing: number,
) {
  ctx.save();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;

  if (activeTool === 'tractor' || activeTool === 'tractor-plough') {
    const tint = interactTint || '#dc2626';
    // Steering column + wheel in driver's grip
    ctx.beginPath();
    ctx.moveTo(42, 42);
    ctx.lineTo(30, 8);
    ctx.moveTo(22, 6);
    ctx.lineTo(38, 12);
    ctx.stroke();

    ctx.save();
    ctx.translate(22, 26);
    ctx.scale(1.38, 1.38);
    drawPropVehicleOrTool(ctx, 'tractor', tint, time, isPlaying, wheelAngle);
    ctx.restore();

    if (activeTool === 'tractor-plough') {
      // Hitched trailing Hal/plough behind tractor rear wheel actively ploughing field
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-48, 80);
      ctx.lineTo(-96, 88);
      ctx.stroke();
      ctx.save();
      ctx.translate(-128, 72);
      ctx.scale(0.95, 0.95);
      drawPropVehicleOrTool(ctx, 'plough', '#92400e', time, isPlaying, wheelAngle);
      ctx.restore();
      if (isPlaying) {
        ctx.fillStyle = '#78350f';
        for (let i = 0; i < 5; i++) {
          const phase = (time * 6 + i * 0.35) % 1;
          const dx = -126 - phase * 42;
          const dy = 104 - Math.sin(phase * Math.PI) * 24;
          ctx.beginPath();
          ctx.arc(dx, dy, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  } else if (activeTool === 'car') {
    const tint = interactTint || '#ec4899';
    ctx.beginPath();
    ctx.moveTo(44, 42);
    ctx.lineTo(28, 10);
    ctx.moveTo(20, 8);
    ctx.lineTo(36, 14);
    ctx.stroke();

    ctx.save();
    ctx.translate(18, 56);
    ctx.scale(1.32, 1.32);
    // Draw open-top driving car so driver remains clearly visible
    ctx.fillStyle = tint;
    drawRoundedRect(ctx, -68, -6, 136, 42, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(186, 230, 253, 0.72)';
    ctx.beginPath();
    ctx.moveTo(16, -6);
    ctx.lineTo(38, -32);
    ctx.lineTo(46, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#1e293b';
    [-38, 38].forEach((wx) => {
      ctx.beginPath();
      ctx.arc(wx, 38, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      drawSpokedWheel(ctx, wx, 38, 11, wheelAngle);
    });
    ctx.restore();
  } else if (activeTool === 'plough') {
    const tint = interactTint || '#92400e';
    const pushX = isPlaying ? Math.sin(time * 8) * 4 : 0;
    ctx.save();
    ctx.translate(72 + pushX, 54);
    ctx.scale(-1.05, 1.05); // Face handle toward farmer & ploughshare forward/down
    drawPropVehicleOrTool(ctx, 'plough', tint, time, isPlaying, wheelAngle);
    ctx.restore();
    if (isPlaying) {
      // Animated soil clods kicking behind ploughshare blade
      ctx.fillStyle = '#78350f';
      for (let i = 0; i < 4; i++) {
        const phase = (time * 5 + i * 0.45) % 1;
        const dx = 42 - phase * 34;
        const dy = 104 - Math.sin(phase * Math.PI) * 22;
        ctx.beginPath();
        ctx.arc(dx, dy, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (activeTool === 'shovel' || activeTool === 'pickaxe') {
    const tint = interactTint || (activeTool === 'shovel' ? '#78350f' : '#475569');
    ctx.save();
    ctx.translate(48, 30);
    ctx.rotate(digSwing * 0.9 - 0.15);
    drawPropVehicleOrTool(ctx, activeTool, tint, time, isPlaying, wheelAngle);
    ctx.restore();
    if (isPlaying && digSwing > 0.32) {
      ctx.fillStyle = '#78350f';
      [-8, 6, 18].forEach((dx, idx) => {
        ctx.beginPath();
        ctx.arc(62 + dx, 76 - idx * 8, 4.5, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  } else if (activeTool === 'harvest') {
    // Golden wheat bundle on left hand + curved iron sickle (Hansiya) on right hand
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.ellipse(-44, 24, 14, 26, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.translate(46, 28);
    ctx.rotate(digSwing * 0.9);
    ctx.fillStyle = '#92400e';
    drawRoundedRect(ctx, -4, 0, 8, 22, 3);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(14, -4, 18, Math.PI * 0.85, Math.PI * 2.05);
    ctx.stroke();
    ctx.restore();
  } else if (activeTool === 'carry-pot') {
    // Traditional terracotta earthen Matka balanced cleanly at shoulder/hip or overhead
    ctx.fillStyle = '#b45309';
    ctx.beginPath();
    ctx.arc(-44, -22, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#92400e';
    drawRoundedRect(ctx, -56, -46, 24, 8, 4);
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawCharacter(
  ctx: CanvasRenderingContext2D,
  layer: CharacterLayer,
  time: number,
  isPlaying: boolean,
  lipSample: MouthSample | null,
) {
  if (layer.presetId === 'dog') {
    drawDogCharacter(ctx, layer, time, isPlaying, lipSample ? lipSample.openness : null);
    return;
  }
  if (layer.modularRig || MODULAR_STORY_IDS.has(layer.presetId)) {
    drawModularNineLayerCharacter(ctx, layer, time, isPlaying, lipSample);
    return;
  }

  const rig = layer.rigOffsets;
  const leftRigRad = ((rig?.leftArmAngle ?? 0) * Math.PI) / 180;
  const rightRigRad = ((rig?.rightArmAngle ?? 0) * Math.PI) / 180;
  const headRigRad = ((rig?.headAngle ?? 0) * Math.PI) / 180;

  const activeTool =
    layer.interactTool && layer.interactTool !== 'none'
      ? layer.interactTool
      : layer.pose === 'plough'
        ? 'plough'
        : layer.pose === 'dig'
          ? 'shovel'
          : layer.pose === 'drive-tractor'
            ? 'tractor'
            : layer.pose === 'tractor-plough'
              ? 'tractor-plough'
              : layer.pose === 'drive-car'
                ? 'car'
                : layer.pose === 'harvest'
                  ? 'harvest'
                  : layer.pose === 'carry-pot'
                    ? 'carry-pot'
                    : 'none';
  const isDriving =
    activeTool === 'tractor' || activeTool === 'tractor-plough' || activeTool === 'car';
  const isPloughing = activeTool === 'plough';
  const isDigging = activeTool === 'shovel' || activeTool === 'pickaxe' || activeTool === 'harvest';
  const isCarryPot = activeTool === 'carry-pot';
  const isSit = layer.pose === 'sit' || isDriving;
  const isSleep = layer.pose === 'sleep';
  const isScaredShake = layer.pose === 'scared-shake' || layer.expression === 'scared';
  const isRun = layer.pose === 'run';
  const isHaunt = layer.pose === 'haunt';
  const isHorror = Boolean(layer.horrorReactive) || isHaunt || layer.expression === 'spooky';
  const isGhost = layer.presetId === 'ghost';
  const isBack = layer.angle === 'back';
  const isSide = layer.angle === 'side';
  const wheelAngle = isPlaying ? time * 7 : 0;

  const hasBvhClip = Boolean(layer.mocapClipId && layer.mocapClipId !== 'none');
  const mocap =
    !isSleep && !isDriving
      ? computeAutoSyncMotion(time, isPlaying, lipSample?.openness ?? 0, layer)
      : null;
  const mocapActive = Boolean(mocap?.hasActiveMotion);
  const mocapTorsoRad = mocapActive && mocap ? (mocap.torsoDeg * Math.PI) / 180 : 0;
  const mocapLeftArmRad = mocapActive && mocap ? (mocap.leftArmDeg * Math.PI) / 180 : 0;
  const mocapRightArmRad = mocapActive && mocap ? (mocap.rightArmDeg * Math.PI) / 180 : 0;
  const mocapHeadRad = mocapActive && mocap ? (mocap.headDeg * Math.PI) / 180 : 0;

  // Audio spike drives sudden spooky head & erratic hand twitches
  const audioSpike = lipSample ? lipSample.openness : isPlaying && isHorror ? Math.abs(Math.sin(time * 7)) * 0.55 : 0;
  const horrorJitterL =
    isHorror && (isPlaying || audioSpike > 0.1)
      ? Math.sin(time * 23) * (0.28 + audioSpike * 0.85) + (audioSpike > 0.5 ? -0.45 : 0)
      : 0;
  const horrorJitterR =
    isHorror && (isPlaying || audioSpike > 0.1)
      ? Math.cos(time * 27) * (0.3 + audioSpike * 0.9) + (audioSpike > 0.5 ? -0.5 : 0)
      : 0;
  const horrorHeadTwitch =
    isHorror && (isPlaying || audioSpike > 0.1)
      ? Math.sin(time * 19) * (0.08 + audioSpike * 0.32)
      : 0;

  const baseBob = isSleep
    ? isPlaying
      ? Math.sin(time * 2) * 2
      : 0
    : isDriving
      ? isPlaying
        ? Math.sin(time * 24) * 2.2
        : 0
      : isGhost
        ? isPlaying
          ? Math.sin(time * 3.5) * 14 - 8
          : -6
        : isPlaying
          ? layer.pose === 'jump'
            ? -Math.abs(Math.sin(time * 5.5)) * 18
            : layer.pose === 'walk' || isPloughing || isCarryPot
              ? Math.abs(Math.sin(time * 8)) * -7
              : isHaunt
                ? Math.sin(time * 11) * 5
                : isDigging
                  ? Math.abs(Math.sin(time * 6.5)) * 4
                  : Math.sin(time * 3) * 3
          : 0;
  const bob = baseBob + (mocapActive && mocap ? mocap.bobPx : 0);
  const scaredJitter = isScaredShake && isPlaying ? Math.sin(time * 36) * 0.25 : 0;
  const mocapSwayX =
    (mocapActive && mocap ? mocap.swayPx : 0) + (isScaredShake && isPlaying ? Math.sin(time * 42) * 3 : 0);
  const digSwing = isDigging ? (isPlaying ? Math.sin(time * 6.5) * 0.65 : 0.25) : 0;
  const steerWobble = isDriving && isPlaying ? Math.sin(time * 5.5) * 0.14 : 0;
  const baseRightArm = hasBvhClip && layer.pose === 'idle' ? 0 : 0.25;
  const waveAngle =
    layer.pose === 'wave'
      ? -0.9 + (isPlaying ? Math.sin(time * 8) * 0.38 : 0.15)
      : isHaunt
        ? -1.15 + horrorJitterR
        : isScaredShake
          ? -2.1 + scaredJitter
          : isDriving
            ? -0.92 + steerWobble
            : isPloughing
              ? -1.05 + (isPlaying ? Math.sin(time * 8) * 0.12 : 0)
              : isDigging
                ? -1.1 + digSwing
                : (layer.pose === 'walk' || isRun) && isPlaying
                  ? Math.sin(time * (isRun ? 14 : 8)) * (isRun ? 0.78 : 0.45)
                  : isSleep
                    ? 0.12
                    : baseRightArm + horrorJitterR + mocapRightArmRad;
  const legSwing =
    (layer.pose === 'walk' || isRun || isHaunt || isPloughing || isCarryPot) && isPlaying
      ? Math.sin(time * (isRun ? 14 : 8)) * (isRun ? 22 : 14)
      : mocapActive && mocap
        ? Math.sin(((mocap.rightLegDeg - mocap.leftLegDeg) * Math.PI) / 180) * 24
        : 0;

  ctx.save();
  ctx.translate(mocapSwayX, bob + (isDriving ? -4 : isSit ? 18 : isSleep ? 42 : 0));
  if (isSleep) {
    ctx.rotate(-Math.PI / 2.2);
  } else if (mocapTorsoRad !== 0) {
    ctx.rotate(mocapTorsoRad);
  }
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4.2;

  // Ground shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
  ctx.beginPath();
  ctx.ellipse(0, (isSit ? 86 : 108) - bob * 0.5, 42, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  const skinTone =
    layer.presetId === 'cat'
      ? layer.secondaryColor
      : (SKIN_TONE_BY_PRESET[layer.presetId] ?? '#fde68a');

  if (MYTHOLOGY_IDS.has(layer.presetId) && !isBack) {
    drawMythologyBackLayer(ctx, layer, skinTone, time, isPlaying, leftRigRad, rightRigRad);
  }

  // Legs / Dhoti / Saree / Ghost Shroud
  if (drawCustomOutfitLegs(ctx, layer, legSwing, isSit, isGhost)) {
    // Handled by custom selected outfit
  } else if (isGhost) {
    // Floating ghost tail instead of legs
    ctx.fillStyle = 'rgba(226, 232, 240, 0.9)';
    ctx.beginPath();
    ctx.moveTo(-36, 40);
    ctx.quadraticCurveTo(-24, 92, -12, 80);
    ctx.quadraticCurveTo(0, 102, 14, 80);
    ctx.quadraticCurveTo(28, 96, 36, 40);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (layer.presetId === 'kisan' || DHOTI_DEITIES.has(layer.presetId) || layer.presetId === 'zeus') {
    // Traditional Dhoti / Pitambari / Chiton
    ctx.fillStyle =
      layer.presetId === 'kisan'
        ? '#f8fafc'
        : layer.presetId === 'shiva'
          ? '#ea580c'
          : layer.presetId === 'zeus'
            ? '#f8fafc'
            : '#fef08a';
    ctx.beginPath();
    ctx.moveTo(-30, 50);
    ctx.lineTo(-26 - legSwing * 0.5, 96);
    ctx.lineTo(0, 86);
    ctx.lineTo(26 + legSwing * 0.5, 96);
    ctx.lineTo(30, 50);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (layer.presetId === 'sita' || layer.presetId === 'dadi' || SAREE_DEITIES.has(layer.presetId)) {
    // Traditional Saree skirt
    ctx.fillStyle = layer.primaryColor;
    ctx.beginPath();
    ctx.moveTo(-32, 42);
    ctx.lineTo(-34 - legSwing * 0.35, 98);
    ctx.lineTo(34 + legSwing * 0.35, 98);
    ctx.lineTo(32, 42);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = layer.secondaryColor;
    ctx.fillRect(-33, 86, 66, 11);
  } else if (isSit) {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(-16, 56);
    ctx.lineTo(-34, 72);
    ctx.lineTo(-32, 86);
    ctx.moveTo(16, 56);
    ctx.lineTo(34, 72);
    ctx.lineTo(32, 86);
    ctx.stroke();
  } else {
    ctx.strokeStyle = layer.presetId === 'youth' ? layer.secondaryColor : '#0f172a';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(-15, 56);
    ctx.lineTo(-19 - legSwing, 98);
    ctx.moveTo(15, 56);
    ctx.lineTo(19 + legSwing, 98);
    ctx.stroke();
  }

  // Shoes/feet
  if (!isSit && !isGhost) {
    ctx.fillStyle = layer.presetId === 'youth' ? '#92400e' : layer.secondaryColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(-19 - legSwing * 0.7, 102, 13, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(19 + legSwing * 0.7, 102, 13, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Left arm (supports erratic horror twitch + haunt reach + farm tools + steering)
  ctx.save();
  ctx.translate(-32, 4);
  ctx.rotate(
    (isHaunt
      ? 1.15
      : isDriving
        ? -0.82 - steerWobble
        : isPloughing
          ? -0.95 + (isPlaying ? Math.sin(time * 8) * 0.12 : 0)
          : isCarryPot
            ? 2.25
            : isDigging
              ? -0.95 + digSwing
              : hasBvhClip && layer.pose === 'idle'
                ? mocapLeftArmRad
                : -0.35 + mocapLeftArmRad) -
      (layer.pose === 'walk' && isPlaying ? Math.sin(time * 8) * 0.45 : 0) +
      horrorJitterL +
      leftRigRad,
  );
  ctx.fillStyle = layer.presetId === 'youth' ? skinTone : layer.primaryColor;
  drawRoundedRect(ctx, -8, 0, 16, 46, 8);
  ctx.fill();
  ctx.stroke();
  if (layer.presetId === 'youth') {
    // Polo short sleeve
    ctx.fillStyle = layer.primaryColor;
    drawRoundedRect(ctx, -9, 0, 18, 18, 6);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = skinTone;
  ctx.beginPath();
  ctx.arc(0, 48, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Torso
  ctx.fillStyle = layer.primaryColor;
  drawRoundedRect(ctx, isSide ? -26 : -34, -8, isSide ? 52 : 68, 68, 22);
  ctx.fill();
  ctx.stroke();

  if (drawCustomOutfitTorso(ctx, layer, isSide, isBack)) {
    // Handled by custom selected outfit
  } else if (layer.presetId === 'skeleton' && !isBack) {
    // Ribcage stripes
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    [6, 18, 30].forEach((ry) => {
      ctx.beginPath();
      ctx.moveTo(-20, ry);
      ctx.lineTo(20, ry);
      ctx.stroke();
    });
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 40);
    ctx.stroke();
  } else if (layer.presetId === 'kisan') {
    // Waist sash (gamcha/patka)
    ctx.fillStyle = layer.secondaryColor;
    drawRoundedRect(ctx, -35, 42, 70, 14, 5);
    ctx.fill();
    ctx.stroke();
  } else if (layer.presetId === 'youth' && !isBack) {
    // Polo collar
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.moveTo(-14, -8);
    ctx.lineTo(0, 8);
    ctx.lineTo(14, -8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if ((layer.presetId === 'sita' || layer.presetId === 'dadi' || SAREE_DEITIES.has(layer.presetId)) && !isBack) {
    // Saree pallu diagonal drape
    ctx.fillStyle = layer.secondaryColor;
    ctx.beginPath();
    ctx.moveTo(-30, -6);
    ctx.lineTo(28, 56);
    ctx.lineTo(8, 58);
    ctx.lineTo(-32, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (MYTHOLOGY_IDS.has(layer.presetId) && !isBack) {
    // Sacred golden chest necklace / Egyptian collar
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = layer.presetId === 'anubis' ? 8 : 5;
    ctx.beginPath();
    ctx.arc(0, -2, 22, 0.15, Math.PI - 0.15);
    ctx.stroke();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4.2;
  } else if (!isBack) {
    ctx.fillStyle = layer.secondaryColor;
    ctx.beginPath();
    ctx.arc(0, 22, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Right arm
  ctx.save();
  ctx.translate(32, 4);
  ctx.rotate(waveAngle + rightRigRad);
  ctx.fillStyle = layer.presetId === 'youth' ? skinTone : layer.primaryColor;
  drawRoundedRect(ctx, -8, 0, 16, 46, 8);
  ctx.fill();
  ctx.stroke();
  if (layer.presetId === 'youth') {
    ctx.fillStyle = layer.primaryColor;
    drawRoundedRect(ctx, -9, 0, 18, 18, 6);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = skinTone;
  ctx.beginPath();
  ctx.arc(0, 48, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Head (with puppet/camera head tilt + sudden horror twitch + mocap nod)
  ctx.save();
  ctx.translate(0, -14);
  ctx.rotate(headRigRad + mocapHeadRad + horrorHeadTwitch);
  ctx.translate(0, 14);
  if (layer.presetId === 'robo') {
    ctx.beginPath();
    ctx.moveTo(0, -82);
    ctx.lineTo(0, -104);
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, -106, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#cbd5e1';
    drawRoundedRect(ctx, -44, -84, 88, 72, 18);
    ctx.fill();
    ctx.stroke();
    if (!isBack) {
      ctx.fillStyle = '#0f172a';
      drawRoundedRect(ctx, -32, -68, 64, 34, 10);
      ctx.fill();
    }
  } else {
    if (layer.presetId === 'cat') {
      ctx.fillStyle = layer.primaryColor;
      ctx.beginPath();
      ctx.moveTo(-36, -66);
      ctx.lineTo(-42, -106);
      ctx.lineTo(-10, -84);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(36, -66);
      ctx.lineTo(42, -106);
      ctx.lineTo(10, -84);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.fillStyle = skinTone;
    ctx.beginPath();
    ctx.arc(0, -48, 43, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (isBack) {
      if (
        drawCustomHeadwear(
          ctx,
          layer.headwear ?? 'default',
          layer.primaryColor,
          layer.secondaryColor,
          true,
        )
      ) {
        ctx.restore();
        ctx.restore();
        return;
      }
      // Hair / Head back view
      ctx.fillStyle = layer.presetId === 'sage' ? '#e2e8f0' : '#1e293b';
      ctx.beginPath();
      ctx.arc(0, -50, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (layer.presetId === 'kisan') {
        // White gamcha headband
        ctx.fillStyle = '#f8fafc';
        drawRoundedRect(ctx, -42, -78, 84, 16, 8);
        ctx.fill();
        ctx.stroke();
      } else if (layer.presetId === 'meera') {
        // Long braid on back
        ctx.fillStyle = '#1e293b';
        drawRoundedRect(ctx, -10, -14, 20, 48, 10);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
      ctx.restore();
      return;
    }

    if (
      drawCustomHeadwear(
        ctx,
        layer.headwear ?? 'default',
        layer.primaryColor,
        layer.secondaryColor,
        false,
      )
    ) {
      // Custom headwear / hair / bald applied automatically
    } else if (layer.presetId === 'kisan') {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(0, -58, 40, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8fafc';
      drawRoundedRect(ctx, -43, -78, 86, 16, 8);
      ctx.fill();
      ctx.stroke();
    } else if (layer.presetId === 'youth') {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(-42, -56);
      ctx.quadraticCurveTo(-18, -98, 16, -94);
      ctx.quadraticCurveTo(40, -86, 42, -56);
      ctx.quadraticCurveTo(8, -72, -42, -56);
      ctx.fill();
      ctx.stroke();
    } else if (layer.presetId === 'meera' || layer.presetId === 'sita' || layer.presetId === 'dadi') {
      ctx.fillStyle = layer.presetId === 'dadi' ? '#cbd5e1' : '#1e293b';
      ctx.beginPath();
      ctx.arc(0, -56, 43, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Hair bun on side/back for Sita & Dadi
      if (layer.presetId === 'sita' || layer.presetId === 'dadi') {
        ctx.beginPath();
        ctx.arc(-36, -66, 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      // Bindi
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(0, -64, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (layer.presetId === 'witch') {
      // Pointed Witch Hat + dark hair
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, -54, 43, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#581c87';
      ctx.beginPath();
      ctx.ellipse(0, -78, 56, 11, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-28, -80);
      ctx.lineTo(6, -138);
      ctx.lineTo(28, -80);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (layer.presetId === 'zombie') {
      // Messy hair + scar stitch
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(0, -56, 42, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#991b1b';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-22, -74);
      ctx.lineTo(-6, -64);
      ctx.stroke();
    } else if (layer.presetId === 'hero') {
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(-42, -56);
      ctx.quadraticCurveTo(-20, -102, 12, -92);
      ctx.quadraticCurveTo(38, -88, 42, -56);
      ctx.quadraticCurveTo(14, -74, -42, -56);
      ctx.fill();
      ctx.stroke();
    } else if (MYTHOLOGY_IDS.has(layer.presetId)) {
      drawMythologyHeadDetails(ctx, layer.presetId, skinTone);
    } else if (layer.presetId === 'sage') {
      ctx.fillStyle = layer.primaryColor;
      ctx.beginPath();
      ctx.ellipse(0, -82, 42, 18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.moveTo(-26, -24);
      ctx.quadraticCurveTo(0, 6, 26, -24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // Eyes (with periodic natural blinking or AI camera blink)
  const eyeY = layer.presetId === 'robo' ? -52 : -54;
  const eyeShiftX = isSide ? 8 : 0;
  const blink = Boolean(rig?.blink) || (isPlaying && Math.sin(time * 1.9) > 0.96);

  if (layer.expression === 'cool' && !isSleep) {
    ctx.fillStyle = '#0f172a';
    drawRoundedRect(ctx, -28 + eyeShiftX, eyeY - 7, 24, 14, 4);
    ctx.fill();
    drawRoundedRect(ctx, 4 + eyeShiftX, eyeY - 7, 24, 14, 4);
    ctx.fill();
  } else if (blink || isSleep) {
    ctx.strokeStyle = layer.presetId === 'robo' ? '#38bdf8' : '#0f172a';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-21 + eyeShiftX, eyeY);
    ctx.lineTo(-9 + eyeShiftX, eyeY);
    ctx.moveTo(9 + eyeShiftX, eyeY);
    ctx.lineTo(21 + eyeShiftX, eyeY);
    ctx.stroke();
  } else {
    const eyeFill =
      layer.expression === 'spooky' || isHorror
        ? '#ef4444'
        : layer.presetId === 'robo'
          ? '#38bdf8'
          : layer.presetId === 'anubis'
            ? '#facc15'
            : '#0f172a';
    ctx.fillStyle = eyeFill;
    const eyeR = layer.expression === 'surprised' || isHorror ? 7 : 5.5;
    ctx.beginPath();
    ctx.arc(-15 + eyeShiftX, eyeY, eyeR, 0, Math.PI * 2);
    ctx.arc(15 + eyeShiftX, eyeY, eyeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = isHorror ? '#fef08a' : '#ffffff';
    ctx.beginPath();
    ctx.arc(-13 + eyeShiftX, eyeY - 2, 2.2, 0, Math.PI * 2);
    ctx.arc(17 + eyeShiftX, eyeY - 2, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mouth (Viseme Lip-Sync from Audio/Cam, else timer loop if talking)
  const mouthY = layer.presetId === 'robo' ? -24 : -30;
  const mouthX = isSide ? 8 : 0;
  const activeViseme: VisemeShape | null =
    rig?.liveViseme && rig.liveViseme !== 'rest'
      ? rig.liveViseme
      : lipSample
        ? lipSample.viseme
        : layer.expression === 'talking' || (isPlaying && layer.animateTalk)
          ? (['A', 'E', 'O', 'I', 'U'][Math.floor(time * 10) % 5] as VisemeShape)
          : null;

  ctx.strokeStyle = layer.presetId === 'robo' ? '#38bdf8' : '#0f172a';
  ctx.lineWidth = 3.5;
  if (isSleep) {
    ctx.beginPath();
    ctx.arc(mouthX, mouthY + 2, 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    ctx.restore();

    ctx.save();
    const zRise = isPlaying ? (time * 22) % 28 : 8;
    ctx.fillStyle = '#38bdf8';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3;
    ctx.font = '900 26px system-ui, sans-serif';
    ctx.strokeText('Z', -44, -22 - zRise * 0.5);
    ctx.fillText('Z', -44, -22 - zRise * 0.5);
    ctx.font = '900 20px system-ui, sans-serif';
    ctx.strokeText('z', -22, -44 - zRise * 0.8);
    ctx.fillText('z', -22, -44 - zRise * 0.8);
    ctx.restore();
    return;
  } else if (layer.expression === 'surprised') {
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.ellipse(mouthX, mouthY + 2, 8, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (layer.expression === 'spooky' || (isHorror && (!activeViseme || activeViseme === 'rest'))) {
    // Jagged eerie spooky grin / fangs reacting to audioSpike
    const jaw = 4 + audioSpike * 12;
    ctx.fillStyle = '#450a0a';
    ctx.beginPath();
    ctx.moveTo(mouthX - 18, mouthY - 2);
    ctx.lineTo(mouthX - 9, mouthY + jaw);
    ctx.lineTo(mouthX, mouthY);
    ctx.lineTo(mouthX + 9, mouthY + jaw);
    ctx.lineTo(mouthX + 18, mouthY - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (activeViseme && activeViseme !== 'rest') {
    if (activeViseme === 'M') {
      ctx.beginPath();
      ctx.moveTo(mouthX - 13, mouthY + 2);
      ctx.lineTo(mouthX + 13, mouthY + 2);
      ctx.stroke();
    } else if (activeViseme === 'O' || activeViseme === 'U') {
      const r = activeViseme === 'O' ? 9 : 6;
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.arc(mouthX, mouthY + 1, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (activeViseme === 'E' || activeViseme === 'I') {
      const mh = activeViseme === 'E' ? 7 : 5;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(mouthX, mouthY + 1, 14, mh, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      // 'A' wide open
      const openVal = lipSample ? Math.max(0.45, lipSample.openness) : 0.75;
      const mh = 6 + openVal * 8;
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.ellipse(mouthX, mouthY + 1, 13, mh, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.ellipse(mouthX, mouthY + mh * 0.45, 7, mh * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.beginPath();
    ctx.moveTo(mouthX - 13, mouthY);
    ctx.quadraticCurveTo(mouthX, mouthY + 10, mouthX + 13, mouthY);
    ctx.stroke();
  }

  ctx.restore();
  if (activeTool !== 'none') {
    drawCharacterInteractOverlay(
      ctx,
      activeTool,
      layer.interactTint,
      time,
      isPlaying,
      wheelAngle,
      digSwing,
    );
  }
  ctx.restore();
}

function drawSpokedWheel(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  angle: number,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * radius, Math.sin(a) * radius);
    ctx.lineTo(-Math.cos(a) * radius, -Math.sin(a) * radius);
    ctx.stroke();
  }
  ctx.restore();
}

function drawPropVehicleOrTool(
  ctx: CanvasRenderingContext2D,
  presetId: 'car' | 'tractor' | 'plough' | 'shovel' | 'pickaxe',
  tintColor: string,
  time: number,
  isPlaying: boolean,
  wheelAngle: number,
) {
  switch (presetId) {
    case 'car': {
      ctx.fillStyle = tintColor;
      drawRoundedRect(ctx, -68, -6, 136, 42, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#bae6fd';
      drawRoundedRect(ctx, -38, -36, 76, 32, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e293b';
      [-38, 38].forEach((wx) => {
        ctx.beginPath();
        ctx.arc(wx, 38, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawSpokedWheel(ctx, wx, 38, 11, wheelAngle);
      });
      break;
    }
    case 'tractor': {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-46, -12);
      ctx.lineTo(-46, -68);
      ctx.moveTo(6, -12);
      ctx.lineTo(6, -68);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      drawRoundedRect(ctx, -58, -76, 76, 14, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#334155';
      drawRoundedRect(ctx, 44, -46, 10, 34, 4);
      ctx.fill();
      ctx.stroke();
      if (isPlaying) {
        const puffY = -58 - ((time * 28) % 24);
        ctx.fillStyle = 'rgba(226, 232, 240, 0.78)';
        ctx.beginPath();
        ctx.arc(52, puffY, 9, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = tintColor;
      drawRoundedRect(ctx, -54, -14, 128, 44, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e293b';
      drawRoundedRect(ctx, -6, -6, 62, 16, 4);
      ctx.fill();

      [
        { wx: -34, r: 30, inner: 18 },
        { wx: 52, r: 17, inner: 10 },
      ].forEach(({ wx, r, inner }) => {
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(wx, 60 - r, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawSpokedWheel(ctx, wx, 60 - r, inner, wheelAngle);
      });
      break;
    }
    case 'plough': {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.fillStyle = tintColor;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(-64, -22);
      ctx.lineTo(54, 24);
      ctx.lineTo(48, 36);
      ctx.lineTo(-70, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      drawRoundedRect(ctx, 22, -48, 12, 74, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(26, 22);
      ctx.lineTo(6, 62);
      ctx.lineTo(44, 42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'shovel': {
      ctx.fillStyle = tintColor;
      ctx.save();
      ctx.rotate(-0.35);
      drawRoundedRect(ctx, -6, -64, 12, 86, 6);
      ctx.fill();
      ctx.stroke();
      drawRoundedRect(ctx, -16, -74, 32, 12, 5);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(-24, 18);
      ctx.lineTo(24, 18);
      ctx.lineTo(18, 62);
      ctx.quadraticCurveTo(0, 74, -18, 62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'pickaxe': {
      ctx.save();
      ctx.rotate(-0.25);
      ctx.fillStyle = '#92400e';
      drawRoundedRect(ctx, -6, -42, 12, 108, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = tintColor;
      ctx.beginPath();
      ctx.moveTo(-58, -12);
      ctx.quadraticCurveTo(0, -48, 58, -12);
      ctx.lineTo(48, -2);
      ctx.quadraticCurveTo(0, -28, -48, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      break;
    }
  }
}

function drawProp(
  ctx: CanvasRenderingContext2D,
  layer: PropLayer,
  time: number,
  isPlaying: boolean,
) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  const wheelAngle = isPlaying ? time * 7 : 0;

  switch (layer.presetId) {
    case 'bicycle': {
      drawSpokedWheel(ctx, -48, 34, 26, wheelAngle);
      drawSpokedWheel(ctx, 48, 34, 26, wheelAngle);
      ctx.strokeStyle = layer.tintColor;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-48, 34);
      ctx.lineTo(-8, 34);
      ctx.lineTo(24, -8);
      ctx.lineTo(-24, -8);
      ctx.closePath();
      ctx.moveTo(-24, -8);
      ctx.lineTo(-30, -24);
      ctx.moveTo(24, -8);
      ctx.lineTo(48, 34);
      ctx.moveTo(24, -8);
      ctx.lineTo(20, -28);
      ctx.lineTo(34, -28);
      ctx.stroke();
      // Seat
      ctx.fillStyle = '#0f172a';
      drawRoundedRect(ctx, -42, -30, 22, 8, 4);
      ctx.fill();
      break;
    }
    case 'auto': {
      // Auto-rickshaw body
      ctx.fillStyle = layer.tintColor;
      drawRoundedRect(ctx, -74, -4, 148, 44, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#16a34a';
      drawRoundedRect(ctx, -74, 16, 148, 24, 8);
      ctx.fill();
      ctx.stroke();
      // Canopy
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(-70, -4);
      ctx.quadraticCurveTo(-60, -56, 36, -54);
      ctx.lineTo(64, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Windshield
      ctx.fillStyle = '#bae6fd';
      drawRoundedRect(ctx, 18, -42, 34, 34, 6);
      ctx.fill();
      ctx.stroke();
      // Spinning wheels
      ctx.fillStyle = '#1e293b';
      [-46, 48].forEach((wx) => {
        ctx.beginPath();
        ctx.arc(wx, 42, 18, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawSpokedWheel(ctx, wx, 42, 11, wheelAngle);
      });
      break;
    }
    case 'sparrow':
    case 'crow':
    case 'owl':
    case 'parrot':
    case 'pigeon':
    case 'bird': {
      const flap = isPlaying ? Math.sin(time * 12) * 24 : -10;
      const hover = isPlaying ? Math.sin(time * 5) * 6 : 0;
      ctx.translate(0, hover);
      const bodyColor =
        layer.presetId === 'crow'
          ? '#1e293b'
          : layer.presetId === 'owl'
            ? '#92400e'
            : layer.presetId === 'parrot'
              ? '#22c55e'
              : layer.presetId === 'pigeon'
                ? '#94a3b8'
                : layer.presetId === 'sparrow'
                  ? '#b45309'
                  : layer.tintColor;
      // Wing back
      ctx.fillStyle = layer.presetId === 'sparrow' ? '#fde68a' : bodyColor;
      ctx.beginPath();
      ctx.moveTo(-6, -4);
      ctx.quadraticCurveTo(-24, -38 + flap, 12, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Body
      ctx.fillStyle = bodyColor;
      ctx.beginPath();
      ctx.ellipse(0, 6, 32, 16, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // Belly patch for sparrow
      if (layer.presetId === 'sparrow') {
        ctx.fillStyle = '#fef3c7';
        ctx.beginPath();
        ctx.ellipse(4, 11, 20, 9, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Beak
      ctx.fillStyle = layer.presetId === 'crow' ? '#475569' : '#facc15';
      ctx.beginPath();
      ctx.moveTo(28, 2);
      ctx.lineTo(48, 8);
      ctx.lineTo(28, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Eye
      ctx.fillStyle = layer.presetId === 'crow' ? '#ffffff' : '#0f172a';
      ctx.beginPath();
      ctx.arc(18, 2, 3.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'scooter': {
      const wheelAngle = isPlaying ? time * 8 : 0;
      ctx.fillStyle = '#1e293b';
      [-48, 48].forEach((wx) => {
        ctx.beginPath();
        ctx.arc(wx, 34, 19, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        drawSpokedWheel(ctx, wx, 34, 12, wheelAngle);
      });
      ctx.strokeStyle = layer.tintColor;
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(-48, 24);
      ctx.quadraticCurveTo(-20, -10, 12, 22);
      ctx.lineTo(36, 22);
      ctx.lineTo(42, -32);
      ctx.lineTo(24, -38);
      ctx.stroke();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.5;
      break;
    }
    case 'wooden-bench': {
      ctx.fillStyle = '#78350f';
      drawRoundedRect(ctx, -64, 12, 12, 42, 3);
      drawRoundedRect(ctx, 52, 12, 12, 42, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = layer.tintColor;
      drawRoundedRect(ctx, -76, -24, 152, 18, 4);
      drawRoundedRect(ctx, -76, 4, 152, 18, 4);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'village-well': {
      ctx.fillStyle = layer.tintColor;
      drawRoundedRect(ctx, -56, 6, 112, 54, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0284c7';
      ctx.beginPath();
      ctx.ellipse(0, 6, 56, 14, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#78350f';
      ctx.fillRect(-44, -48, 8, 54);
      ctx.fillRect(36, -48, 8, 54);
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.moveTo(-62, -46);
      ctx.lineTo(0, -76);
      ctx.lineTo(62, -46);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'bus-stop': {
      ctx.fillStyle = '#475569';
      drawRoundedRect(ctx, -6, -12, 12, 76, 3);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = layer.tintColor;
      drawRoundedRect(ctx, -46, -56, 92, 46, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('BUS', 0, -33);
      break;
    }
    case 'campfire': {
      // Logs
      ctx.fillStyle = '#78350f';
      drawRoundedRect(ctx, -46, 28, 92, 16, 6);
      ctx.fill();
      ctx.stroke();
      const flicker = isPlaying ? Math.sin(time * 14) * 8 : 0;
      ctx.fillStyle = layer.tintColor;
      ctx.beginPath();
      ctx.moveTo(-34, 28);
      ctx.quadraticCurveTo(-24, -46 + flicker, 0, -68 - flicker);
      ctx.quadraticCurveTo(28, -42 - flicker, 34, 28);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(-18, 28);
      ctx.quadraticCurveTo(-10, -18 - flicker * 0.5, 0, -36 + flicker * 0.5);
      ctx.quadraticCurveTo(14, -16, 18, 28);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'palm-tree': {
      ctx.fillStyle = '#92400e';
      drawRoundedRect(ctx, -12, -16, 24, 92, 8);
      ctx.fill();
      ctx.stroke();
      const sway = isPlaying ? Math.sin(time * 2.5) * 0.08 : 0;
      ctx.fillStyle = layer.tintColor;
      [-2.3, -1.3, -0.4, 0.5].forEach((a) => {
        ctx.save();
        ctx.translate(0, -22);
        ctx.rotate(a + sway);
        ctx.beginPath();
        ctx.ellipse(42, 0, 48, 12, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      });
      break;
    }
    case 'tree': {
      ctx.fillStyle = '#92400e';
      drawRoundedRect(ctx, -16, 10, 32, 68, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = layer.tintColor;
      ctx.beginPath();
      ctx.arc(0, -18, 48, 0, Math.PI * 2);
      ctx.arc(-32, 4, 32, 0, Math.PI * 2);
      ctx.arc(32, 4, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'house': {
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(-52, -10, 104, 78);
      ctx.strokeRect(-52, -10, 104, 78);
      ctx.fillStyle = layer.tintColor;
      ctx.beginPath();
      ctx.moveTo(-66, -10);
      ctx.lineTo(0, -72);
      ctx.lineTo(66, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#78350f';
      drawRoundedRect(ctx, -16, 22, 32, 46, 4);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'sun': {
      ctx.fillStyle = layer.tintColor;
      const spin = isPlaying ? time * 0.5 : 0;
      for (let i = 0; i < 8; i++) {
        const a = spin + (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 44, Math.sin(a) * 44);
        ctx.lineTo(Math.cos(a) * 64, Math.sin(a) * 64);
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'cloud': {
      ctx.fillStyle = layer.tintColor;
      ctx.beginPath();
      ctx.arc(-28, 8, 24, 0, Math.PI * 2);
      ctx.arc(0, -8, 32, 0, Math.PI * 2);
      ctx.arc(30, 8, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'car':
    case 'tractor':
    case 'plough':
    case 'shovel':
    case 'pickaxe': {
      drawPropVehicleOrTool(ctx, layer.presetId, layer.tintColor, time, isPlaying, wheelAngle);
      break;
    }
    case 'mic': {
      ctx.fillStyle = layer.tintColor;
      drawRoundedRect(ctx, -20, -64, 40, 64, 20);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, 54);
      ctx.moveTo(-28, 54);
      ctx.lineTo(28, 54);
      ctx.stroke();
      break;
    }
    case 'book': {
      ctx.fillStyle = layer.tintColor;
      drawRoundedRect(ctx, -56, -42, 112, 84, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-44, -32, 38, 64);
      ctx.fillRect(6, -32, 38, 64);
      ctx.strokeRect(-44, -32, 38, 64);
      ctx.strokeRect(6, -32, 38, 64);
      break;
    }
    case 'star':
    default: {
      ctx.fillStyle = layer.tintColor;
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 === 0 ? 58 : 26;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

function drawSticker(ctx: CanvasRenderingContext2D, layer: StickerLayer) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4.5;

  ctx.fillStyle = layer.accentColor;
  ctx.beginPath();
  const points = 16;
  for (let i = 0; i < points; i++) {
    const rX = i % 2 === 0 ? 84 : 62;
    const rY = i % 2 === 0 ? 56 : 40;
    const a = (i * Math.PI * 2) / points;
    const px = Math.cos(a) * rX;
    const py = Math.sin(a) * rY;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = '900 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(layer.label, 0, 2);
  ctx.restore();
}

function drawTextLayer(ctx: CanvasRenderingContext2D, layer: TextLayer) {
  const bounds = getLayerLocalBounds(ctx, layer);
  const w = bounds.width;
  const h = bounds.height;
  const x = -w / 2;
  const y = -h / 2;

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 4;

  if (layer.bubbleStyle !== 'none') {
    ctx.fillStyle = layer.bubbleColor;
    ctx.strokeStyle = layer.borderColor;

    if (layer.bubbleStyle === 'shout') {
      ctx.beginPath();
      const spikes = 18;
      for (let i = 0; i < spikes; i++) {
        const a = (i * Math.PI * 2) / spikes;
        const rx = i % 2 === 0 ? w * 0.56 : w * 0.46;
        const ry = i % 2 === 0 ? h * 0.62 : h * 0.46;
        const px = Math.cos(a) * rx;
        const py = Math.sin(a) * ry;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      drawRoundedRect(ctx, x, y, w, h, layer.bubbleStyle === 'thought' ? 34 : 22);
      ctx.fill();
      ctx.stroke();

      if (layer.tailDirection !== 'none') {
        if (layer.bubbleStyle === 'thought') {
          const dir = layer.tailDirection === 'bottom-right' ? 1 : -1;
          ctx.beginPath();
          ctx.arc(dir * (w * 0.25), h / 2 + 12, 9, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(dir * (w * 0.32), h / 2 + 28, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        } else {
          const isTop = layer.tailDirection === 'top-left';
          const isRight = layer.tailDirection === 'bottom-right';
          const tx = isRight ? w * 0.2 : -w * 0.2;
          const baseY = isTop ? y : y + h;
          const tipY = isTop ? y - 24 : y + h + 24;
          ctx.beginPath();
          ctx.moveTo(tx - 12, baseY);
          ctx.lineTo(tx + (isRight ? 18 : -18), tipY);
          ctx.lineTo(tx + 12, baseY);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }
    }
  }

  const lines = wrapTextLines(ctx, layer.text || 'Text', 360, layer.fontSize, layer.fontFamily);
  const lineHeight = layer.fontSize * 1.25;
  const startY = -((lines.length - 1) * lineHeight) / 2;

  ctx.fillStyle = layer.textColor;
  ctx.font = `700 ${layer.fontSize}px ${layer.fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  lines.forEach((line, idx) => {
    ctx.fillText(line, 0, startY + idx * lineHeight);
  });

  ctx.restore();
}

function drawImageLayer(
  ctx: CanvasRenderingContext2D,
  layer: ImageLayer,
  time: number,
  isPlaying: boolean,
  onImageLoad?: () => void,
  lipSample: MouthSample | null = null,
) {
  const bounds = getLayerLocalBounds(ctx, layer);
  const rig = layer.autoRig;
  const clip = layer.skeletalClipId;
  const leftProp = layer.handProps?.left;
  const rightProp = layer.handProps?.right;
  const offsetY =
    isPlaying && layer.spriteMotion === 'bounce'
      ? -Math.abs(Math.sin(time * 7)) * 10
      : isPlaying && layer.spriteMotion === 'float'
        ? Math.sin(time * 4) * 10
        : 0;
  ctx.save();
  ctx.translate(0, offsetY);

  const bw = bounds.width;
  const bh = bounds.height;

  // Determine active Lip-Sync Viseme for talk clips & multi-part mouth swapping
  const activeViseme: VisemeShape =
    lipSample?.viseme && lipSample.viseme !== 'rest'
      ? lipSample.viseme
      : (clip === 'walk-with-talk' || rig?.pose === 'talk') && isPlaying
        ? (['A', 'E', 'O', 'I', 'U'][Math.floor(time * 10) % 5] as VisemeShape)
        : 'rest';

  if (rig?.enabled && rig.slots && rig.slots.length > 0) {
    // True Multi-Part HD Cut-Out Skeletal Renderer (DragonBones / Spine Bone Tree)
    const worldBones = solveSkeletalPose(rig, time, isPlaying, bh, {
      clipId: clip,
      handProps: layer.handProps,
    });
    for (const boneId of BONE_DRAW_ORDER) {
      const wb = worldBones.get(boneId);
      if (!wb) continue;
      for (const slot of rig.slots) {
        if (slot.boneId !== boneId) continue;
        const partSrc = (slot.mouthSprites?.[activeViseme] ?? slot.src) || layer.src;
        const partImg: CanvasImageSource | null = slot.crop
          ? getSlicedSheetCanvas(partSrc, slot.crop, onImageLoad)
          : getCachedImage(partSrc, onImageLoad);
        if (!partImg) continue;
        ctx.save();
        ctx.translate(wb.headX, wb.headY);
        ctx.rotate(wb.worldAngleRad - wb.bindAngleRad);
        ctx.drawImage(partImg, slot.x, slot.y, slot.width, slot.height);
        ctx.restore();
      }
    }
    const lHand = worldBones.get('leftHand');
    if (leftProp && leftProp !== 'none' && lHand) {
      ctx.save();
      ctx.translate(lHand.headX, lHand.headY);
      ctx.rotate(lHand.worldAngleRad - lHand.bindAngleRad);
      drawHandPropAtSocket(ctx, leftProp, time, isPlaying, 1.05);
      ctx.restore();
    }
    const rHand = worldBones.get('rightHand');
    if (rightProp && rightProp !== 'none' && rHand) {
      ctx.save();
      ctx.translate(rHand.headX, rHand.headY);
      ctx.rotate(rHand.worldAngleRad - rHand.bindAngleRad);
      drawHandPropAtSocket(ctx, rightProp, time, isPlaying, 1.05);
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  const imgSource: CanvasImageSource | null = layer.spriteSheetCrop
    ? getSlicedSheetCanvas(layer.src, layer.spriteSheetCrop, onImageLoad)
    : getCachedImage(layer.src, onImageLoad);

  if (imgSource) {
    if (rig?.enabled) {
      const j = rig.joints;
      const worldBones = solveSkeletalPose(rig, time, isPlaying, bh, {
        clipId: clip,
        handProps: layer.handProps,
      });

      const neckX = j.neck.x * bw;
      const neckY = j.neck.y * bh;
      const lShX = j.leftShoulder.x * bw;
      const rShX = j.rightShoulder.x * bw;
      const lHipY = j.leftHip.y * bh;
      const rHipY = j.rightHip.y * bh;
      const hipSplitX = ((j.leftHip.x + j.rightHip.x) / 2) * bw;
      const hipMaxY = Math.max(lHipY, rHipY);

      const getDeltaRad = (id: SkeletalBoneId) => {
        const b = worldBones.get(id);
        return b ? b.worldAngleRad - b.bindAngleRad : 0;
      };
      const shakeX = rig.pose === 'scared' && isPlaying ? Math.sin(time * 36) * 4 : 0;
      const rootBone = worldBones.get('root');
      const rootBobY = rootBone ? rootBone.headY : 0;

      ctx.translate(shakeX, rootBobY);
      const drawHierarchicalZone = (
        rx: number,
        ry: number,
        rw: number,
        rh: number,
        boneId: SkeletalBoneId,
        fallbackPx: number,
        fallbackPy: number,
      ) => {
        if (rw <= 1 || rh <= 1) return;
        const wb = worldBones.get(boneId);
        const px = wb ? wb.headX : fallbackPx;
        const py = wb ? wb.headY : fallbackPy;
        const ang = wb ? wb.worldAngleRad - wb.bindAngleRad : 0;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ang);
        ctx.translate(-px, -py);
        ctx.beginPath();
        ctx.rect(rx, ry, rw, rh);
        ctx.clip();
        ctx.drawImage(imgSource, -bw / 2, -bh / 2, bw, bh);
        ctx.restore();
      };

      const lKneeY = j.leftKnee.y * bh;
      const rKneeY = j.rightKnee.y * bh;
      const lElbY = j.leftElbow.y * bh;
      const rElbY = j.rightElbow.y * bh;

      // Right Leg (Thigh + Calf), Left Leg (Thigh + Calf)
      drawHierarchicalZone(-bw / 2, lHipY, hipSplitX - -bw / 2, lKneeY - lHipY + 6, 'leftThigh', j.leftHip.x * bw, lHipY);
      drawHierarchicalZone(-bw / 2, lKneeY, hipSplitX - -bw / 2, bh / 2 - lKneeY, 'leftCalf', j.leftKnee.x * bw, lKneeY);
      drawHierarchicalZone(hipSplitX, rHipY, bw / 2 - hipSplitX, rKneeY - rHipY + 6, 'rightThigh', j.rightHip.x * bw, rHipY);
      drawHierarchicalZone(hipSplitX, rKneeY, bw / 2 - hipSplitX, bh / 2 - rKneeY, 'rightCalf', j.rightKnee.x * bw, rKneeY);

      // Right Arm (UpperArm + Forearm), Torso, Left Arm (UpperArm + Forearm), Head
      drawHierarchicalZone(rShX, neckY, bw / 2 - rShX, lElbY - neckY + 6, 'rightUpperArm', rShX, j.rightShoulder.y * bh);
      drawHierarchicalZone(rShX, rElbY, bw / 2 - rShX, rHipY - rElbY + 12, 'rightForearm', j.rightElbow.x * bw, rElbY);
      drawHierarchicalZone(lShX, neckY, rShX - lShX, hipMaxY - neckY, 'torso', 0, neckY);
      drawHierarchicalZone(-bw / 2, neckY, lShX - -bw / 2, lElbY - neckY + 6, 'leftUpperArm', lShX, j.leftShoulder.y * bh);
      drawHierarchicalZone(-bw / 2, lElbY, lShX - -bw / 2, lHipY - lElbY + 12, 'leftForearm', j.leftElbow.x * bw, lElbY);
      drawHierarchicalZone(-bw / 2, -bh / 2, bw, neckY - -bh / 2, 'head', neckX, neckY);

      // Lip-Sync Mouth Overlay when talking with walk-with-talk or audio track
      if (activeViseme !== 'rest') {
        const headWb = worldBones.get('head');
        const hx = headWb ? headWb.headX : neckX;
        const hy = headWb ? headWb.headY : neckY;
        ctx.save();
        ctx.translate(hx, hy);
        ctx.rotate(getDeltaRad('head'));
        ctx.fillStyle = '#450a0a';
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        const openR = activeViseme === 'A' ? 7 : activeViseme === 'O' ? 5.5 : 3.5;
        ctx.ellipse(0, -bh * 0.09, 7, openR, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Hand Prop Sockets anchored dynamically to Left & Right Hand Bone Pivots
      const lHand = worldBones.get('leftHand');
      if (leftProp && leftProp !== 'none' && lHand) {
        ctx.save();
        ctx.translate(lHand.headX, lHand.headY);
        ctx.rotate(lHand.worldAngleRad - lHand.bindAngleRad);
        drawHandPropAtSocket(ctx, leftProp, time, isPlaying, 1.05);
        ctx.restore();
      }
      const rHand = worldBones.get('rightHand');
      if (rightProp && rightProp !== 'none' && rHand) {
        ctx.save();
        ctx.translate(rHand.headX, rHand.headY);
        ctx.rotate(rHand.worldAngleRad - rHand.bindAngleRad);
        drawHandPropAtSocket(ctx, rightProp, time, isPlaying, 1.05);
        ctx.restore();
      }
    } else {
      ctx.drawImage(imgSource, -bounds.width / 2, -bounds.height / 2, bounds.width, bounds.height);
    }
  } else {
    ctx.fillStyle = '#334155';
    drawRoundedRect(ctx, -bounds.width / 2, -bounds.height / 2, bounds.width, bounds.height, 12);
    ctx.fill();
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 18px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Loading image...', 0, 0);
  }
  ctx.restore();
}

function drawStudioEffects(
  ctx: CanvasRenderingContext2D,
  effects: SceneStudioEffects | undefined,
  width: number,
  height: number,
  time: number,
  isPlaying: boolean,
  duration: number,
) {
  if (!effects) return;
  const t = isPlaying ? time : 0;

  if (effects.looper && effects.looper !== 'none') {
    ctx.save();
    if (effects.looper === 'spinning-fan') {
      ctx.translate(width * 0.5, height * 0.12);
      ctx.rotate(t * 7);
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.ellipse(26, 0, 26, 7, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (effects.looper === 'flying-birds') {
      ctx.strokeStyle = '#1e293b';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const bx = ((t * (75 + i * 18) + i * 240) % (width + 120)) - 60;
        const by = height * (0.14 + i * 0.04) + Math.sin(t * 5 + i) * 6;
        const flap = Math.sin(t * 10 + i) * 7;
        ctx.beginPath();
        ctx.moveTo(bx - 16, by + flap);
        ctx.quadraticCurveTo(bx - 6, by - 8, bx, by);
        ctx.quadraticCurveTo(bx + 6, by - 8, bx + 16, by + flap);
        ctx.stroke();
      }
    } else if (effects.looper === 'swaying-trees') {
      const sway = Math.sin(t * 2.2) * 14;
      ctx.fillStyle = 'rgba(21, 128, 61, 0.25)';
      ctx.beginPath();
      ctx.ellipse(width * 0.08 + sway, height * 0.18, 90, 38, -0.2, 0, Math.PI * 2);
      ctx.ellipse(width * 0.92 - sway, height * 0.18, 90, 38, 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (effects.vfx && effects.vfx !== 'none') {
    ctx.save();
    if (effects.vfx === 'fire-flame') {
      for (let i = 0; i < 8; i++) {
        const fx = width * 0.15 + i * (width * 0.1) + Math.sin(t * 6 + i) * 10;
        const fy = height - ((t * 95 + i * 45) % (height * 0.28));
        ctx.fillStyle = i % 2 === 0 ? 'rgba(249,115,22,0.55)' : 'rgba(250,204,21,0.55)';
        ctx.beginPath();
        ctx.arc(fx, fy, 10 + Math.sin(t * 12 + i) * 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (effects.vfx === 'magic-glow') {
      for (let i = 0; i < 12; i++) {
        const mx = (width * ((i * 83) % 100)) / 100 + Math.sin(t * 3 + i) * 18;
        const my = (height * ((i * 47) % 100)) / 100 + Math.cos(t * 2 + i) * 14;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.45)';
        ctx.beginPath();
        ctx.arc(mx, my, 6 + Math.sin(t * 6 + i) * 3, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (effects.vfx === 'smoke-puff') {
      for (let i = 0; i < 6; i++) {
        const sx = ((t * 42 + i * 210) % (width + 160)) - 80;
        const sy = height * 0.78 - Math.abs(Math.sin(t * 1.4 + i)) * 60;
        ctx.fillStyle = 'rgba(226, 232, 240, 0.28)';
        ctx.beginPath();
        ctx.arc(sx, sy, 36 + i * 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  if (effects.overlay && effects.overlay !== 'none') {
    ctx.save();
    if (effects.overlay === 'horror-fog') {
      drawHorrorCameraFilters(ctx, { fogMist: true }, width, height, time);
    } else if (effects.overlay === 'dark-vignette') {
      drawHorrorCameraFilters(ctx, { darkVignette: true }, width, height, time);
    } else if (effects.overlay === 'rain-streaks') {
      drawWeatherEffect(ctx, 'rain', width, height, time);
    } else if (effects.overlay === 'lightning-flash') {
      const cycle = t % 2.8;
      if (cycle < 0.14) {
        ctx.fillStyle = 'rgba(254, 249, 195, 0.52)';
        ctx.fillRect(0, 0, width, height);
      }
    }
    ctx.restore();
  }

  if (effects.transition && effects.transition !== 'none' && duration > 0) {
    const fadeWindow = 0.55;
    const pIn = Math.min(1, time / fadeWindow);
    const pOut = Math.min(1, Math.max(0, (duration - time) / fadeWindow));
    const edgeStrength = 1 - Math.min(pIn, pOut);
    if (edgeStrength > 0.01) {
      ctx.save();
      if (effects.transition === 'fade') {
        ctx.fillStyle = `rgba(2, 6, 23, ${edgeStrength.toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      } else if (effects.transition === 'wipe') {
        ctx.fillStyle = '#020617';
        ctx.fillRect(0, 0, width * edgeStrength, height);
      } else if (effects.transition === 'zoom-blur') {
        ctx.fillStyle = `rgba(15, 23, 42, ${(edgeStrength * 0.72).toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);
      }
      ctx.restore();
    }
  }
}

function drawAutoRigGizmo(
  ctx: CanvasRenderingContext2D,
  rig: PuppetAutoRig,
  bw: number,
  bh: number,
  invS: number,
  flipX: boolean,
  time = 0,
  isPlaying = false,
  clipId?: ImageLayer['skeletalClipId'],
  handProps?: ImageLayer['handProps'],
) {
  const sx = flipX ? -1 : 1;
  ctx.save();

  // Draw True Hierarchical Spine/DragonBones Bone Diamonds + Active Bone Rotation Ring
  const worldBones = solveSkeletalPose(rig, time, isPlaying, bh, { clipId, handProps });
  const selectedId = rig.selectedBoneId ?? 'rightForearm';

  worldBones.forEach((wb, boneId) => {
    const x1 = wb.headX * sx;
    const y1 = wb.headY;
    const x2 = wb.tailX * sx;
    const y2 = wb.tailY;
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 2) return;
    const isSel = boneId === selectedId;
    const nx = (-dy / len) * 5 * invS;
    const ny = (dx / len) * 5 * invS;
    const mx = x1 + dx * 0.25;
    const my = y1 + dy * 0.25;

    ctx.fillStyle = isSel ? 'rgba(245, 158, 11, 0.35)' : 'rgba(34, 211, 238, 0.22)';
    ctx.strokeStyle = isSel ? '#f59e0b' : '#22d3ee';
    ctx.lineWidth = (isSel ? 2.6 : 1.8) * invS;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(mx + nx, my + ny);
    ctx.lineTo(x2, y2);
    ctx.lineTo(mx - nx, my - ny);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Joint dot at bone head
    ctx.fillStyle = isSel ? '#f59e0b' : '#f8fafc';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6 * invS;
    ctx.beginPath();
    ctx.arc(x1, y1, (isSel ? 6 : 4.2) * invS, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Active Bone Rotation Ring + Tip Drag Handle
    if (isSel) {
      ctx.save();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2 * invS;
      ctx.setLineDash([4 * invS, 4 * invS]);
      ctx.beginPath();
      ctx.arc(x1, y1, Math.max(22 * invS, len * 0.72), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#fbbf24';
      ctx.strokeStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(x2, y2, 6.5 * invS, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  });

  // Also keep subtle cyan calibration dots if no full bones array is overridden
  if (!rig.bones?.length) {
    for (const key of Object.keys(rig.joints) as PuppetJointKey[]) {
      const pt = rig.joints[key];
      ctx.fillStyle = key === 'neck' ? '#f8fafc' : '#22d3ee';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 2 * invS;
      ctx.beginPath();
      ctx.arc(pt.x * bw * sx, pt.y * bh, 7.5 * invS, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

export interface RenderOptions {
  time: number;
  isPlaying: boolean;
  selectedLayerId?: string | null;
  showSelection?: boolean;
  audioClips?: AudioClip[];
  sceneGlobalOffset?: number;
  onAssetLoad?: () => void;
}

export function renderSceneToCanvas(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  width: number,
  height: number,
  options: RenderOptions,
) {
  ctx.clearRect(0, 0, width, height);

  const cam = computeDynamicCameraTransform(scene, options.time, options.isPlaying);

  ctx.save();
  if (cam.zoom !== 1 || cam.panX !== 0 || cam.panY !== 0 || cam.tiltRad !== 0) {
    ctx.translate(width / 2 - cam.panX * width, height / 2 - cam.panY * height);
    if (cam.tiltRad !== 0) {
      ctx.rotate(cam.tiltRad);
    }
    ctx.scale(cam.zoom, cam.zoom);
    ctx.translate(-width / 2, -height / 2);
  }

  drawBackground(
    ctx,
    scene.background,
    width,
    height,
    options.time,
    options.isPlaying,
    options.onAssetLoad,
  );

  let selectedOverlay: {
    layer: StudioLayer;
    transform: LayerTransform;
    width: number;
    height: number;
  } | null = null;

  for (const layer of scene.layers) {
    if (!layer.visible) continue;
    const transform = interpolateLayerTransform(layer, options.time);
    const bounds = getLayerLocalBounds(ctx, layer);
    const parallax = computeParallaxOffset(
      cam.panX,
      cam.panY,
      width,
      height,
      layer.parallaxDepth ?? 0,
    );
    const angleScaleX =
      layer.kind === 'image' ? getAngleVisualParams(resolveAngleAtTime(layer, options.time)).scaleX : 1;

    ctx.save();
    ctx.translate(transform.x + parallax.dx, transform.y + parallax.dy);
    ctx.rotate((transform.rotation * Math.PI) / 180);
    ctx.scale(transform.scale * (layer.flipX ? -1 : 1) * angleScaleX, transform.scale);
    ctx.globalAlpha = transform.opacity;
    if (layer.mask && layer.mask.shape !== 'none') {
      applyLayerMaskClip(ctx, layer.mask, bounds.width, bounds.height);
    }

    switch (layer.kind) {
      case 'character': {
        const lipSample =
          layer.animateTalk && options.audioClips
            ? sampleMouthState(
                options.audioClips,
                scene.id,
                options.time,
                options.sceneGlobalOffset ?? 0,
                layer.linkedAudioClipId,
              )
            : null;
        drawCharacter(ctx, layer, options.time, options.isPlaying, lipSample);
        break;
      }
      case 'prop':
        drawProp(ctx, layer, options.time, options.isPlaying);
        break;
      case 'sticker':
        drawSticker(ctx, layer);
        break;
      case 'text':
        drawTextLayer(ctx, layer);
        break;
      case 'image': {
        const imgLip =
          layer.autoRig?.animateTalk && options.audioClips
            ? sampleMouthState(
                options.audioClips,
                scene.id,
                options.time,
                options.sceneGlobalOffset ?? 0,
                layer.autoRig.linkedAudioClipId ?? 'auto',
              )
            : null;
        drawImageLayer(
          ctx,
          layer,
          options.time,
          options.isPlaying,
          options.onAssetLoad,
          imgLip,
        );
        break;
      }
    }

    ctx.restore();

    if (options.showSelection && options.selectedLayerId === layer.id) {
      selectedOverlay = { layer, transform, width: bounds.width, height: bounds.height };
    }
  }

  drawWeatherEffect(ctx, scene.weather, width, height, options.time);

  if (selectedOverlay) {
    const { layer: selLayer, transform, width: bw, height: bh } = selectedOverlay;
    ctx.save();
    ctx.translate(transform.x, transform.y);
    ctx.rotate((transform.rotation * Math.PI) / 180);
    ctx.scale(transform.scale, transform.scale);

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3 / Math.max(0.3, transform.scale);
    ctx.setLineDash([8 / Math.max(0.3, transform.scale), 6 / Math.max(0.3, transform.scale)]);
    ctx.strokeRect(-bw / 2 - 8, -bh / 2 - 8, bw + 16, bh + 16);
    ctx.setLineDash([]);

    const invS = 1 / Math.max(0.3, transform.scale);
    ctx.beginPath();
    ctx.moveTo(0, -bh / 2 - 8);
    ctx.lineTo(0, -bh / 2 - 36 * invS);
    ctx.stroke();

    ctx.fillStyle = '#f59e0b';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2 * invS;
    ctx.beginPath();
    ctx.arc(0, -bh / 2 - 36 * invS, 10 * invS, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(bw / 2 + 8, bh / 2 + 8, 10 * invS, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (
      selLayer.kind === 'image' &&
      selLayer.autoRig?.enabled &&
      selLayer.autoRig.showGizmo !== false
    ) {
      drawAutoRigGizmo(
        ctx,
        selLayer.autoRig,
        bw,
        bh,
        invS,
        selLayer.flipX,
        options.time,
        options.isPlaying,
        selLayer.skeletalClipId,
        selLayer.handProps,
      );
    }

    ctx.restore();
  }

  ctx.restore();
  drawHorrorCameraFilters(ctx, scene.camera?.filters, width, height, options.time);
  drawStudioEffects(
    ctx,
    scene.studioEffects,
    width,
    height,
    options.time,
    options.isPlaying,
    scene.duration,
  );
}

export type CanvasHitResult =
  | { type: 'none' }
  | { type: 'rotate'; layerId: string }
  | { type: 'scale'; layerId: string }
  | { type: 'joint'; layerId: string; jointKey: PuppetJointKey; width: number; height: number }
  | {
      type: 'bone-rotate';
      layerId: string;
      boneId: SkeletalBoneId;
      headX: number;
      headY: number;
      bindDeltaDeg: number;
    }
  | { type: 'move'; layerId: string };

export function hitTestScene(
  ctx: CanvasRenderingContext2D | null,
  scene: Scene,
  pointX: number,
  pointY: number,
  time: number,
  selectedLayerId: string | null,
  width = 1280,
  height = 720,
): CanvasHitResult {
  const camZoom = scene.camera?.zoom ?? 1;
  const camPanX = scene.camera?.panX ?? 0;
  const camPanY = scene.camera?.panY ?? 0;
  const worldX = (pointX - width / 2 + camPanX * width) / camZoom + width / 2;
  const worldY = (pointY - height / 2 + camPanY * height) / camZoom + height / 2;

  if (selectedLayerId) {
    const sel = scene.layers.find((l) => l.id === selectedLayerId && l.visible);
    if (sel && !sel.locked) {
      const tr = interpolateLayerTransform(sel, time);
      const { width: bw, height: bh } = getLayerLocalBounds(ctx, sel);
      const rad = (-tr.rotation * Math.PI) / 180;
      const dx = worldX - tr.x;
      const dy = worldY - tr.y;
      const lx = (dx * Math.cos(rad) - dy * Math.sin(rad)) / tr.scale;
      const ly = (dx * Math.sin(rad) + dy * Math.cos(rad)) / tr.scale;

      const invS = 1 / Math.max(0.3, tr.scale);
      if (Math.hypot(lx - 0, ly - (-bh / 2 - 36 * invS)) <= 22 * invS) {
        return { type: 'rotate', layerId: sel.id };
      }
      if (Math.hypot(lx - (bw / 2 + 8), ly - (bh / 2 + 8)) <= 22 * invS) {
        return { type: 'scale', layerId: sel.id };
      }
      if (sel.kind === 'image' && sel.autoRig?.enabled && sel.autoRig.showGizmo !== false) {
        const sx = sel.flipX ? -1 : 1;
        if (sel.autoRig.bones && sel.autoRig.bones.length > 0) {
          const worldBones = solveSkeletalPose(sel.autoRig, time, false, bh, {
            clipId: sel.skeletalClipId,
            handProps: sel.handProps,
          });
          // Prioritize active bone tail handle first
          const activeId = sel.autoRig.selectedBoneId;
          if (activeId) {
            const ab = worldBones.get(activeId);
            if (ab && Math.hypot(lx - ab.tailX * sx, ly - ab.tailY) <= 20 * invS) {
              return {
                type: 'bone-rotate',
                layerId: sel.id,
                boneId: activeId,
                headX: ab.headX * sx,
                headY: ab.headY,
                bindDeltaDeg: sel.autoRig.boneOverrides?.[activeId] ?? 0,
              };
            }
          }
          // Otherwise check any limb bone tail / joint dot
          for (const [boneId, wb] of worldBones.entries()) {
            if (boneId === 'root') continue;
            if (Math.hypot(lx - wb.tailX * sx, ly - wb.tailY) <= 18 * invS) {
              return {
                type: 'bone-rotate',
                layerId: sel.id,
                boneId,
                headX: wb.headX * sx,
                headY: wb.headY,
                bindDeltaDeg: sel.autoRig.boneOverrides?.[boneId] ?? 0,
              };
            }
          }
        }
        for (const jointKey of Object.keys(sel.autoRig.joints) as PuppetJointKey[]) {
          const pt = sel.autoRig.joints[jointKey];
          if (Math.hypot(lx - pt.x * bw * sx, ly - pt.y * bh) <= 18 * invS) {
            return { type: 'joint', layerId: sel.id, jointKey, width: bw, height: bh };
          }
        }
      }
    }
  }

  for (let i = scene.layers.length - 1; i >= 0; i--) {
    const layer = scene.layers[i];
    if (!layer.visible || layer.locked) continue;
    const tr = interpolateLayerTransform(layer, time);
    const { width: bw, height: bh } = getLayerLocalBounds(ctx, layer);
    const rad = (-tr.rotation * Math.PI) / 180;
    const dx = worldX - tr.x;
    const dy = worldY - tr.y;
    const lx = (dx * Math.cos(rad) - dy * Math.sin(rad)) / tr.scale;
    const ly = (dx * Math.sin(rad) + dy * Math.cos(rad)) / tr.scale;

    if (Math.abs(lx) <= bw / 2 + 12 && Math.abs(ly) <= bh / 2 + 12) {
      return { type: 'move', layerId: layer.id };
    }
  }

  return { type: 'none' };
}
