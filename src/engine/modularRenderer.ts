import type { CharacterLayer, HorrorCameraFilters } from '../types/studio';
import { drawIndian34Character } from './indianCharacterRenderer';
import type { MouthSample } from './lipsync';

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

export function drawModularVillageDog(
  ctx: CanvasRenderingContext2D,
  layer: CharacterLayer,
  time: number,
  isPlaying: boolean,
): void {
  const isCat = layer.presetId === 'village-cat';
  const isRun = layer.pose === 'run' || layer.skeletalClipId === 'run';
  const isWalk =
    layer.pose === 'walk' ||
    isRun ||
    Boolean(layer.skeletalClipId && layer.skeletalClipId.startsWith('walk'));
  const isScared = layer.pose === 'scared-shake' || layer.expression === 'scared';
  const isHorror = layer.horrorReactive || layer.expression === 'spooky';
  const freq = isRun ? 15 : isWalk ? 9 : 0;
  const amp = isRun ? 0.65 : isWalk ? 0.42 : 0;
  const bob =
    isWalk && isPlaying
      ? -Math.abs(Math.sin(time * freq)) * (isRun ? 9 : 4)
      : isPlaying
        ? Math.sin(time * 3.2) * 1.5
        : 0;
  const shakeX = isScared && isPlaying ? Math.sin(time * 40) * 3 : 0;
  const legA = freq > 0 && isPlaying ? Math.sin(time * freq) * amp : 0;
  const legB = freq > 0 && isPlaying ? -Math.sin(time * freq) * amp : 0;
  const tailWag = isScared ? -0.4 : isPlaying ? Math.sin(time * 12) * 0.35 : 0.15;

  const coat = layer.primaryColor || (isCat ? '#f97316' : '#f8fafc');
  const shade = layer.secondaryColor || (isCat ? '#fef3c7' : '#cbd5e1');
  const animalScale = isCat ? 0.78 : 1;

  ctx.save();
  ctx.scale(animalScale, animalScale);
  ctx.translate(shakeX, bob + 26);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2.6;

  // Ground shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 74 - bob * 0.4, 58, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  const drawAnimalLeg = (px: number, py: number, upperAng: number, backShade: boolean) => {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(upperAng);
    ctx.fillStyle = backShade ? shade : coat;
    drawRounded(ctx, -6, 0, 12, 28, 5);
    ctx.fill();
    ctx.stroke();
    ctx.translate(0, 24);
    ctx.rotate(-upperAng * 0.35);
    drawRounded(ctx, -5, 0, 10, 24, 4);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(3, 25, 7.5, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  drawAnimalLeg(-30, 20, legB, true);
  drawAnimalLeg(24, 18, legA, true);

  // Tail
  ctx.save();
  ctx.translate(-42, 2);
  ctx.rotate((isCat ? -1.0 : -0.65) + tailWag);
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-22, -26, -34, -18);
  ctx.quadraticCurveTo(-18, -8, -4, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Torso
  const bodyGrad = ctx.createLinearGradient(-44, -14, 40, 32);
  bodyGrad.addColorStop(0, coat);
  bodyGrad.addColorStop(1, shade);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, 10, 44, isCat ? 19 : 22, 0.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  drawAnimalLeg(-22, 22, legA, false);
  drawAnimalLeg(30, 18, legB, false);

  // Neck + Collar
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(24, -4);
  ctx.lineTo(44, -28);
  ctx.lineTo(54, -16);
  ctx.lineTo(40, 14);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = isCat ? '#38bdf8' : '#dc2626';
  ctx.beginPath();
  ctx.ellipse(41, -12, 12, 4.5, -0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head + Snout
  ctx.save();
  ctx.translate(52, -32);
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.ellipse(0, 0, isCat ? 17 : 20, isCat ? 15 : 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (isCat) {
    // Pointed cat ears & whiskers
    [
      [-10, -10, -16, -28, -2, -14],
      [4, -12, 12, -29, 14, -10],
    ].forEach(([x1, y1, x2, y2, x3, y3]) => {
      ctx.fillStyle = coat;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x3, y3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.arc(14, 2, 3, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.ellipse(18, 4, 13, 8, 0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.ellipse(29, 1, 4.5, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();
    if (layer.expression === 'happy' || isWalk) {
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.ellipse(16, 12, 5, 6, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.moveTo(-8, -12);
    ctx.quadraticCurveTo(-24, -4, -18, 12);
    ctx.quadraticCurveTo(-6, 8, -4, -6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  if (isHorror) {
    ctx.fillStyle = '#ef4444';
    ctx.shadowColor = '#ef4444';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(8, -4, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  } else {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(8, -4, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(9, -5, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  ctx.restore();
}

/**
 * ToonCraft Studio Character Entry Point:
 * Routes quadrupeds to articulated 4-leg animal puppets and all human/horror/mythology
 * characters to the tall 1:6.5 3/4 humanoid skeletal engine.
 */
export function drawModularNineLayerCharacter(
  ctx: CanvasRenderingContext2D,
  layer: CharacterLayer,
  time: number,
  isPlaying: boolean,
  lipSample: MouthSample | null,
): void {
  if (layer.presetId === 'village-dog' || layer.presetId === 'village-cat') {
    drawModularVillageDog(ctx, layer, time, isPlaying);
    return;
  }
  drawIndian34Character(ctx, layer, time, isPlaying, lipSample);
}

/**
 * Applies Horror Scene Camera Filters (Dark Vignette, Fog/Mist, Spooky Night Tint)
 * cleanly in the ToonCraft Studio rendering pass.
 */
export function drawHorrorCameraFilters(
  ctx: CanvasRenderingContext2D,
  filters: HorrorCameraFilters | undefined,
  width: number,
  height: number,
  time: number,
): void {
  if (!filters) return;
  ctx.save();

  if (filters.spookyNightTint) {
    ctx.fillStyle = 'rgba(15, 23, 72, 0.34)';
    ctx.fillRect(0, 0, width, height);
  }

  if (filters.fogMist) {
    for (let i = 0; i < 6; i++) {
      const fx = ((i * 260 + time * (32 + i * 7)) % (width + 320)) - 160;
      const fy = height * (0.58 + (i % 3) * 0.13);
      ctx.fillStyle = 'rgba(203, 213, 225, 0.22)';
      ctx.beginPath();
      ctx.ellipse(fx, fy, 190, 48, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (filters.darkVignette) {
    const cx = width * 0.5;
    const cy = height * 0.5;
    const rad = Math.max(width, height) * 0.68;
    const grad = ctx.createRadialGradient(cx, cy, rad * 0.32, cx, cy, rad);
    grad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    grad.addColorStop(1, 'rgba(2, 6, 23, 0.82)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);
  }

  ctx.restore();
}
