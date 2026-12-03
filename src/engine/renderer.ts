import type {
  CharacterLayer,
  ImageLayer,
  LayerTransform,
  PropLayer,
  Scene,
  SceneBackground,
  StickerLayer,
  StudioLayer,
  TextLayer,
} from '../types/studio';
import { interpolateLayerTransform } from './animation';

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
      return { width: 170, height: 240 };
    case 'prop':
      return { width: 170, height: 170 };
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

export function drawBackground(
  ctx: CanvasRenderingContext2D,
  bg: SceneBackground,
  width: number,
  height: number,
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

      // Stars
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let i = 0; i < 36; i++) {
        const sx = ((i * 197) % 100) * (width / 100);
        const sy = ((i * 83) % 55) * (height / 100);
        ctx.beginPath();
        ctx.arc(sx, sy, (i % 3) + 1, 0, Math.PI * 2);
        ctx.fill();
      }
      // Crescent moon
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(width * 0.82, height * 0.18, Math.min(width, height) * 0.06, 0, Math.PI * 2);
      ctx.fill();

      // City silhouette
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
      // Chalkboard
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

      // Rolling hills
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
  }
}

function drawCharacter(
  ctx: CanvasRenderingContext2D,
  layer: CharacterLayer,
  time: number,
  isPlaying: boolean,
) {
  const bob = isPlaying
    ? layer.pose === 'jump'
      ? -Math.abs(Math.sin(time * 5.5)) * 18
      : layer.pose === 'walk'
        ? Math.abs(Math.sin(time * 8)) * -8
        : Math.sin(time * 3) * 3
    : 0;
  const waveAngle =
    layer.pose === 'wave'
      ? -0.9 + (isPlaying ? Math.sin(time * 8) * 0.38 : 0.15)
      : layer.pose === 'walk' && isPlaying
        ? Math.sin(time * 8) * 0.45
        : 0.25;
  const legSwing = layer.pose === 'walk' && isPlaying ? Math.sin(time * 8) * 14 : 0;

  ctx.save();
  ctx.translate(0, bob);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4.5;

  // Ground shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.2)';
  ctx.beginPath();
  ctx.ellipse(0, 108 - bob * 0.5, 42, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(-16, 56);
  ctx.lineTo(-20 - legSwing, 98);
  ctx.moveTo(16, 56);
  ctx.lineTo(20 + legSwing, 98);
  ctx.stroke();

  // Shoes
  ctx.fillStyle = layer.secondaryColor;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(-20 - legSwing, 102, 14, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(20 + legSwing, 102, 14, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Left arm
  ctx.save();
  ctx.translate(-34, 4);
  ctx.rotate(-0.35 - (layer.pose === 'walk' && isPlaying ? Math.sin(time * 8) * 0.45 : 0));
  ctx.fillStyle = layer.primaryColor;
  drawRoundedRect(ctx, -9, 0, 18, 46, 9);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Torso
  ctx.fillStyle = layer.primaryColor;
  drawRoundedRect(ctx, -34, -8, 68, 68, 22);
  ctx.fill();
  ctx.stroke();

  // Chest badge
  ctx.fillStyle = layer.secondaryColor;
  ctx.beginPath();
  ctx.arc(0, 22, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Right arm (waving / animated)
  ctx.save();
  ctx.translate(34, 4);
  ctx.rotate(waveAngle);
  ctx.fillStyle = layer.primaryColor;
  drawRoundedRect(ctx, -9, 0, 18, 46, 9);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  ctx.arc(0, 48, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Head by preset
  if (layer.presetId === 'robo') {
    // Antenna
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
    // Visor
    ctx.fillStyle = '#0f172a';
    drawRoundedRect(ctx, -32, -68, 64, 34, 10);
    ctx.fill();
  } else {
    if (layer.presetId === 'cat') {
      // Cat ears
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

    ctx.fillStyle = layer.presetId === 'cat' ? layer.secondaryColor : '#fde68a';
    ctx.beginPath();
    ctx.arc(0, -48, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (layer.presetId === 'hero') {
      // Stylish hair tuft
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(-42, -56);
      ctx.quadraticCurveTo(-20, -102, 12, -92);
      ctx.quadraticCurveTo(38, -88, 42, -56);
      ctx.quadraticCurveTo(14, -74, -42, -56);
      ctx.fill();
      ctx.stroke();
    } else if (layer.presetId === 'sage') {
      // Turban / crown + beard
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

  // Eyes
  const eyeY = layer.presetId === 'robo' ? -52 : -54;
  if (layer.expression === 'cool') {
    ctx.fillStyle = '#0f172a';
    drawRoundedRect(ctx, -28, eyeY - 7, 24, 14, 4);
    ctx.fill();
    drawRoundedRect(ctx, 4, eyeY - 7, 24, 14, 4);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-4, eyeY);
    ctx.lineTo(4, eyeY);
    ctx.stroke();
  } else {
    const eyeFill = layer.presetId === 'robo' ? '#38bdf8' : '#0f172a';
    ctx.fillStyle = eyeFill;
    const eyeR = layer.expression === 'surprised' ? 7 : 5.5;
    ctx.beginPath();
    ctx.arc(-15, eyeY, eyeR, 0, Math.PI * 2);
    ctx.arc(15, eyeY, eyeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-13, eyeY - 2, 2, 0, Math.PI * 2);
    ctx.arc(17, eyeY - 2, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mouth (animated when talking)
  const mouthY = layer.presetId === 'robo' ? -24 : -30;
  const talkOpen =
    (layer.expression === 'talking' || (isPlaying && layer.animateTalk))
      ? 4 + Math.abs(Math.sin(time * 12)) * 8
      : 0;
  ctx.strokeStyle = layer.presetId === 'robo' ? '#38bdf8' : '#0f172a';
  ctx.lineWidth = 3.5;
  if (layer.expression === 'surprised') {
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.ellipse(0, mouthY + 2, 8, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (talkOpen > 5 && (layer.expression === 'talking' || isPlaying)) {
    ctx.fillStyle = '#991b1b';
    ctx.beginPath();
    ctx.ellipse(0, mouthY, 12, talkOpen * 0.7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(-14, mouthY);
    ctx.quadraticCurveTo(0, mouthY + 11, 14, mouthY);
    ctx.stroke();
  }

  ctx.restore();
}

function drawProp(ctx: CanvasRenderingContext2D, layer: PropLayer) {
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;

  switch (layer.presetId) {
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
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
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
    case 'car': {
      ctx.fillStyle = layer.tintColor;
      drawRoundedRect(ctx, -68, -6, 136, 42, 14);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#bae6fd';
      drawRoundedRect(ctx, -38, -36, 76, 32, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(-38, 38, 18, 0, Math.PI * 2);
      ctx.arc(38, 38, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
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

  // Starburst badge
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
  onImageLoad?: () => void,
) {
  const bounds = getLayerLocalBounds(ctx, layer);
  const img = getCachedImage(layer.src, onImageLoad);
  if (img) {
    ctx.drawImage(img, -bounds.width / 2, -bounds.height / 2, bounds.width, bounds.height);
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
}

export interface RenderOptions {
  time: number;
  isPlaying: boolean;
  selectedLayerId?: string | null;
  showSelection?: boolean;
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
  drawBackground(ctx, scene.background, width, height, options.onAssetLoad);

  let selectedOverlay: {
    transform: LayerTransform;
    width: number;
    height: number;
  } | null = null;

  for (const layer of scene.layers) {
    if (!layer.visible) continue;
    const transform = interpolateLayerTransform(layer, options.time);

    ctx.save();
    ctx.translate(transform.x, transform.y);
    ctx.rotate((transform.rotation * Math.PI) / 180);
    ctx.scale(transform.scale * (layer.flipX ? -1 : 1), transform.scale);
    ctx.globalAlpha = transform.opacity;

    switch (layer.kind) {
      case 'character':
        drawCharacter(ctx, layer, options.time, options.isPlaying);
        break;
      case 'prop':
        drawProp(ctx, layer);
        break;
      case 'sticker':
        drawSticker(ctx, layer);
        break;
      case 'text':
        drawTextLayer(ctx, layer);
        break;
      case 'image':
        drawImageLayer(ctx, layer, options.onAssetLoad);
        break;
    }

    ctx.restore();

    if (options.showSelection && options.selectedLayerId === layer.id) {
      const bounds = getLayerLocalBounds(ctx, layer);
      selectedOverlay = { transform, width: bounds.width, height: bounds.height };
    }
  }

  if (selectedOverlay) {
    const { transform, width: bw, height: bh } = selectedOverlay;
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
    // Rotation stem + handle at top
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

    // Scale handle at bottom-right
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(bw / 2 + 8, bh / 2 + 8, 10 * invS, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }
}

export type CanvasHitResult =
  | { type: 'none' }
  | { type: 'rotate'; layerId: string }
  | { type: 'scale'; layerId: string }
  | { type: 'move'; layerId: string };

export function hitTestScene(
  ctx: CanvasRenderingContext2D | null,
  scene: Scene,
  pointX: number,
  pointY: number,
  time: number,
  selectedLayerId: string | null,
): CanvasHitResult {
  if (selectedLayerId) {
    const sel = scene.layers.find((l) => l.id === selectedLayerId && l.visible);
    if (sel && !sel.locked) {
      const tr = interpolateLayerTransform(sel, time);
      const { width: bw, height: bh } = getLayerLocalBounds(ctx, sel);
      const rad = (-tr.rotation * Math.PI) / 180;
      const dx = pointX - tr.x;
      const dy = pointY - tr.y;
      const lx = (dx * Math.cos(rad) - dy * Math.sin(rad)) / tr.scale;
      const ly = (dx * Math.sin(rad) + dy * Math.cos(rad)) / tr.scale;

      const invS = 1 / Math.max(0.3, tr.scale);
      if (Math.hypot(lx - 0, ly - (-bh / 2 - 36 * invS)) <= 22 * invS) {
        return { type: 'rotate', layerId: sel.id };
      }
      if (Math.hypot(lx - (bw / 2 + 8), ly - (bh / 2 + 8)) <= 22 * invS) {
        return { type: 'scale', layerId: sel.id };
      }
    }
  }

  for (let i = scene.layers.length - 1; i >= 0; i--) {
    const layer = scene.layers[i];
    if (!layer.visible || layer.locked) continue;
    const tr = interpolateLayerTransform(layer, time);
    const { width: bw, height: bh } = getLayerLocalBounds(ctx, layer);
    const rad = (-tr.rotation * Math.PI) / 180;
    const dx = pointX - tr.x;
    const dy = pointY - tr.y;
    const lx = (dx * Math.cos(rad) - dy * Math.sin(rad)) / tr.scale;
    const ly = (dx * Math.sin(rad) + dy * Math.cos(rad)) / tr.scale;

    if (Math.abs(lx) <= bw / 2 + 12 && Math.abs(ly) <= bh / 2 + 12) {
      return { type: 'move', layerId: layer.id };
    }
  }

  return { type: 'none' };
}
