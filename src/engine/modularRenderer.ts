import type { CharacterLayer, HorrorCameraFilters, VisemeShape } from '../types/studio';
import type { MouthSample } from './lipsync';
import { computeAutoSyncMotion } from './mocap';

export type ModularMouthShape = 'A' | 'E' | 'I' | 'O' | 'U' | 'Neutral' | 'Scared' | 'Angry';

const svgImageCache = new Map<string, HTMLImageElement>();

function getSvgPartImage(src: string): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  const cached = svgImageCache.get(src);
  if (cached) {
    return cached.complete && cached.naturalWidth > 0 ? cached : null;
  }
  const img = new Image();
  img.src = src;
  svgImageCache.set(src, img);
  return null;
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

function resolveModularMouth(
  layer: CharacterLayer,
  activeViseme: VisemeShape | null,
): ModularMouthShape {
  if (activeViseme && activeViseme !== 'rest') {
    if (activeViseme === 'M') return 'Neutral';
    return activeViseme;
  }
  if (layer.expression === 'scared' || layer.pose === 'scared-shake') return 'Scared';
  if (layer.expression === 'angry' || layer.expression === 'spooky') return 'Angry';
  return 'Neutral';
}

function drawModularMouth(
  ctx: CanvasRenderingContext2D,
  shape: ModularMouthShape,
  openVal: number,
  x: number,
  y: number,
  isDarkEntity: boolean,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = isDarkEntity ? '#e2e8f0' : '#0f172a';
  ctx.lineWidth = 3.2;

  switch (shape) {
    case 'A': {
      const ry = 7 + openVal * 8;
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.ellipse(0, 1, 14, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.ellipse(0, ry * 0.45, 7, ry * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'E':
    case 'I': {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(0, 1, 14, shape === 'E' ? 7 : 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'O':
    case 'U': {
      ctx.fillStyle = '#7f1d1d';
      ctx.beginPath();
      ctx.arc(0, 1, shape === 'O' ? 9 : 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'Scared': {
      ctx.fillStyle = '#450a0a';
      ctx.beginPath();
      ctx.ellipse(0, 2, 10, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(-6, -4);
      ctx.lineTo(6, -4);
      ctx.stroke();
      break;
    }
    case 'Angry': {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(-14, 4);
      ctx.lineTo(-6, -3);
      ctx.lineTo(6, -3);
      ctx.lineTo(14, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'Neutral':
    default: {
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.quadraticCurveTo(0, 8, 12, 0);
      ctx.stroke();
      break;
    }
  }
  ctx.restore();
}

/**
 * CineCode-AI 9-Layer Modular Character Renderer:
 * 1. Back Leg -> 2. Back Arm -> 3. Torso/Clothes -> 4. Head ->
 * 5. Eyes & Eyebrows -> 6. Dynamic Mouth Lip-Sync -> 7. Hair/Headgear ->
 * 8. Front Leg -> 9. Front Arm
 */
export function drawModularNineLayerCharacter(
  ctx: CanvasRenderingContext2D,
  layer: CharacterLayer,
  time: number,
  isPlaying: boolean,
  lipSample: MouthSample | null,
): void {
  const id = layer.presetId;
  const isGhost = id === 'chudail-ghost';
  const isShadow = id === 'shadow-entity';
  const isKid = id === 'gaon-kid';
  const isElder = id === 'gaon-elder';
  const isBaba = id === 'tantrik-baba';
  const isScaredPose = layer.pose === 'scared-shake' || layer.expression === 'scared';

  const rig = layer.rigOffsets;
  const leftRigRad = ((rig?.leftArmAngle ?? 0) * Math.PI) / 180;
  const rightRigRad = ((rig?.rightArmAngle ?? 0) * Math.PI) / 180;
  const headRigRad = ((rig?.headAngle ?? 0) * Math.PI) / 180;

  const mocap = computeAutoSyncMotion(time, isPlaying, lipSample?.openness ?? 0, layer);
  const mocapActive = mocap.hasActiveMotion;

  const isRun = layer.pose === 'run';
  const isWalk = layer.pose === 'walk';
  const isHaunt = layer.pose === 'haunt';
  const strideFreq = isRun ? 14 : isWalk ? 8 : 0;
  const strideAmp = isRun ? 0.85 : isWalk ? 0.5 : 0;

  const shakeX = isScaredPose && isPlaying ? Math.sin(time * 42) * 3.5 : 0;
  const shakeRot = isScaredPose && isPlaying ? Math.sin(time * 36) * 0.06 : 0;
  const runLean = isRun ? 0.16 : 0;
  const bob =
    layer.pose === 'jump' && isPlaying
      ? -Math.abs(Math.sin(time * 6)) * 20
      : isGhost
        ? (isPlaying ? Math.sin(time * 3.2) * 14 - 8 : -6)
        : strideFreq > 0 && isPlaying
          ? -Math.abs(Math.sin(time * strideFreq)) * (isRun ? 12 : 6)
          : isPlaying
            ? Math.sin(time * 3) * 2.5
            : 0;

  const frontLegRad =
    (strideFreq > 0 && isPlaying ? Math.sin(time * strideFreq) * strideAmp : 0) +
    (mocapActive ? (mocap.leftLegDeg * Math.PI) / 180 : 0);
  const backLegRad =
    (strideFreq > 0 && isPlaying ? -Math.sin(time * strideFreq) * strideAmp : 0) +
    (mocapActive ? (mocap.rightLegDeg * Math.PI) / 180 : 0);

  const horrorArmJitter =
    (layer.horrorReactive || isHaunt || isScaredPose) && isPlaying
      ? Math.sin(time * 28) * 0.25
      : 0;

  const backArmRad =
    (isHaunt
      ? -1.1
      : isScaredPose
        ? -2.2
        : layer.pose === 'wave'
          ? -1.1 + (isPlaying ? Math.sin(time * 9) * 0.4 : 0)
          : strideFreq > 0 && isPlaying
            ? Math.sin(time * strideFreq) * strideAmp
            : 0.22) +
    horrorArmJitter +
    rightRigRad +
    (mocapActive ? (mocap.rightArmDeg * Math.PI) / 180 : 0);

  const frontArmRad =
    (isHaunt
      ? 1.05
      : isScaredPose
        ? 2.2
        : strideFreq > 0 && isPlaying
          ? -Math.sin(time * strideFreq) * strideAmp
          : -0.25) -
    horrorArmJitter +
    leftRigRad +
    (mocapActive ? (mocap.leftArmDeg * Math.PI) / 180 : 0);

  const skinTone = isShadow ? '#090d16' : isGhost ? '#e2e8f0' : '#f1c29b';
  const charScale = isKid ? 0.84 : 1;
  const torsoTilt =
    runLean + shakeRot + (mocapActive ? (mocap.torsoDeg * Math.PI) / 180 : 0);

  ctx.save();
  ctx.translate(shakeX + (mocapActive ? mocap.swayPx : 0), bob + (mocapActive ? mocap.bobPx : 0));
  ctx.scale(charScale, charScale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = isShadow ? '#334155' : '#0f172a';
  ctx.lineWidth = 4;

  // Ground shadow
  ctx.fillStyle = isShadow ? 'rgba(0,0,0,0.4)' : 'rgba(15, 23, 42, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 108 - bob * 0.4, 42, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  const drawLimb = (
    px: number,
    py: number,
    ang: number,
    fill: string,
    w: number,
    len: number,
    isLeg: boolean,
  ) => {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(ang);
    ctx.fillStyle = fill;
    drawRounded(ctx, -w / 2, 0, w, len, w / 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = isLeg ? layer.secondaryColor : skinTone;
    if (isLeg) {
      drawRounded(ctx, -w * 0.65, len - 4, w * 1.5, 11, 5);
    } else {
      ctx.beginPath();
      ctx.arc(0, len + 2, 7.5, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  // LAYER 1: Back Leg
  if (!isGhost) {
    drawLimb(11, 52, backLegRad, isElder ? '#f8fafc' : '#1e293b', 14, 48, true);
  }

  // LAYER 2: Back Arm
  drawLimb(24, 4, backArmRad, layer.primaryColor, 14, 44, false);

  // Upper torso hierarchy tilt
  ctx.save();
  ctx.rotate(torsoTilt);

  // LAYER 3: Torso & Clothes (or Ghost Shroud / Shadow Aura)
  if (isShadow) {
    // Swirling dark shadow tendrils behind entity
    for (let i = 0; i < 5; i++) {
      const ang = (i - 2) * 0.4 + (isPlaying ? Math.sin(time * 4 + i) * 0.14 : 0);
      ctx.fillStyle = 'rgba(9, 13, 22, 0.85)';
      ctx.beginPath();
      ctx.ellipse(Math.sin(ang) * 44, 18 + i * 8, 22, 12, ang, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = layer.primaryColor;
  drawRounded(ctx, -30, -8, 60, 66, 20);
  ctx.fill();
  ctx.stroke();

  if (isGhost) {
    ctx.fillStyle = 'rgba(226, 232, 240, 0.88)';
    ctx.beginPath();
    ctx.moveTo(-30, 44);
    ctx.quadraticCurveTo(-18, 96, 0, 84);
    ctx.quadraticCurveTo(18, 100, 30, 44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (isBaba) {
    // Sacred Rudraksha mala & crescent charm
    ctx.fillStyle = '#92400e';
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath();
      ctx.arc(i * 7, 10 + Math.abs(i) * -1.2, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (isElder) {
    // Traditional village shawl
    ctx.fillStyle = layer.secondaryColor;
    ctx.beginPath();
    ctx.moveTo(-28, -6);
    ctx.lineTo(26, 54);
    ctx.lineTo(8, 56);
    ctx.lineTo(-30, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (!isShadow) {
    // Village kurta waist band
    ctx.fillStyle = layer.secondaryColor;
    drawRounded(ctx, -31, 42, 62, 12, 4);
    ctx.fill();
    ctx.stroke();
  }

  // Head + Facial Layer Group (Layers 4, 5, 6, 7)
  ctx.save();
  ctx.translate(0, -14);
  ctx.rotate(headRigRad + (mocapActive ? (mocap.headDeg * Math.PI) / 180 : 0) + shakeRot * 1.5);
  ctx.translate(0, 14);

  // LAYER 4: Head Base
  ctx.fillStyle = skinTone;
  ctx.beginPath();
  ctx.arc(0, -48, 41, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Optional extracted Open-Peeps facial beard SVG / custom beard
  if (isElder || isBaba) {
    ctx.fillStyle = isElder ? '#e2e8f0' : '#0f172a';
    ctx.beginPath();
    ctx.moveTo(-24, -24);
    ctx.quadraticCurveTo(0, 10, 24, -24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // LAYER 5: Eyes & Eyebrows
  const eyeY = -54;
  const blink = Boolean(rig?.blink) || (isPlaying && Math.sin(time * 2.1) > 0.96);
  const glowingHorrorEyes = isGhost || isShadow || layer.expression === 'spooky';

  if (glowingHorrorEyes) {
    ctx.save();
    ctx.fillStyle = isGhost ? '#ffffff' : '#ef4444';
    ctx.shadowColor = isGhost ? '#38bdf8' : '#ef4444';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(-14, eyeY, 6.5, 0, Math.PI * 2);
    ctx.arc(14, eyeY, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (blink) {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-20, eyeY);
    ctx.lineTo(-8, eyeY);
    ctx.moveTo(8, eyeY);
    ctx.lineTo(20, eyeY);
    ctx.stroke();
  } else {
    const r = isScaredPose ? 8 : 5.5;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-14, eyeY, r + 2, 0, Math.PI * 2);
    ctx.arc(14, eyeY, r + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(-14 + (isScaredPose ? Math.sin(time * 25) * 1.5 : 0), eyeY, isScaredPose ? 3.2 : 4, 0, Math.PI * 2);
    ctx.arc(14 + (isScaredPose ? Math.sin(time * 25) * 1.5 : 0), eyeY, isScaredPose ? 3.2 : 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyebrows & Tilak
  ctx.strokeStyle = isShadow ? '#ef4444' : isElder ? '#94a3b8' : '#0f172a';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  if (layer.expression === 'angry' || isBaba) {
    ctx.moveTo(-22, eyeY - 14);
    ctx.lineTo(-6, eyeY - 9);
    ctx.moveTo(22, eyeY - 14);
    ctx.lineTo(6, eyeY - 9);
  } else if (isScaredPose) {
    ctx.moveTo(-22, eyeY - 12);
    ctx.quadraticCurveTo(-14, eyeY - 20, -6, eyeY - 12);
    ctx.moveTo(6, eyeY - 12);
    ctx.quadraticCurveTo(14, eyeY - 20, 22, eyeY - 12);
  } else {
    ctx.moveTo(-21, eyeY - 11);
    ctx.lineTo(-7, eyeY - 11);
    ctx.moveTo(7, eyeY - 11);
    ctx.lineTo(21, eyeY - 11);
  }
  ctx.stroke();

  if (isBaba) {
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-10, -70);
    ctx.lineTo(10, -70);
    ctx.moveTo(-8, -65);
    ctx.lineTo(8, -65);
    ctx.stroke();
  }

  // LAYER 6: Dynamic Mouth Shapes (A, E, I, O, U, Neutral, Scared, Angry)
  const activeViseme: VisemeShape | null =
    rig?.liveViseme && rig.liveViseme !== 'rest'
      ? rig.liveViseme
      : lipSample
        ? lipSample.viseme
        : layer.expression === 'talking' || (isPlaying && layer.animateTalk)
          ? (['A', 'E', 'O', 'I', 'U'][Math.floor(time * 10) % 5] as VisemeShape)
          : null;
  const mouthShape = resolveModularMouth(layer, activeViseme);
  // Preload extracted SVG mouth cache gently for offline sprite asset verification
  getSvgPartImage(`/assets/cinecode_characters/mouths/mouth_${mouthShape}.svg`);
  drawModularMouth(ctx, mouthShape, lipSample?.openness ?? 0.65, 0, -28, isShadow);

  // LAYER 7: Hair & Headgear (with CineCode-AI SVG hair preload & horror flowing locks)
  const hw = layer.headwear ?? 'default';
  if (hw === 'bald') {
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.ellipse(-12, -72, 9, 4, -0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (hw === 'pagdi-rajasthani' || hw === 'pagdi-white') {
    ctx.fillStyle = hw === 'pagdi-white' ? '#f8fafc' : '#f59e0b';
    ctx.beginPath();
    ctx.ellipse(0, -76, 46, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = hw === 'pagdi-white' ? '#cbd5e1' : '#dc2626';
    ctx.beginPath();
    ctx.ellipse(0, -86, 34, 14, -0.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (isGhost) {
    // Wild floating Chudail hair strands + extracted hair sprite hint
    getSvgPartImage('/assets/cinecode_characters/hair/hair_long_horror.svg');
    const wind = isPlaying ? Math.sin(time * 6) * 8 : 0;
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.arc(0, -56, 43, Math.PI, Math.PI * 2);
    ctx.lineTo(48 + wind, 12);
    ctx.lineTo(30, -20);
    ctx.lineTo(-30, -20);
    ctx.lineTo(-48 + wind, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (isShadow) {
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.moveTo(-36, -68);
    ctx.lineTo(-22, -104);
    ctx.lineTo(0, -86);
    ctx.lineTo(20, -108);
    ctx.lineTo(36, -68);
    ctx.closePath();
    ctx.fill();
  } else {
    const hairSvg = getSvgPartImage(
      isElder
        ? '/assets/cinecode_characters/hair/hair_elder_short.svg'
        : '/assets/cinecode_characters/hair/hair_short.svg',
    );
    ctx.fillStyle = isElder ? '#cbd5e1' : '#1e293b';
    ctx.beginPath();
    ctx.arc(0, -56, 42, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (isElder || isBaba) {
      ctx.beginPath();
      ctx.arc(0, -94, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (isKid && hairSvg) {
      ctx.drawImage(hairSvg, -48, -112, 96, 84);
    }
  }

  ctx.restore(); // end head group
  ctx.restore(); // end torso tilt

  // LAYER 8: Front Leg
  if (!isGhost) {
    drawLimb(-11, 52, frontLegRad, isElder ? '#f8fafc' : '#334155', 14, 48, true);
  }

  // LAYER 9: Front Arm (plus Tantrik mystical staff prop when idle/haunt)
  drawLimb(-26, 4, frontArmRad, layer.primaryColor, 14, 44, false);
  if (isBaba) {
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-40, -12);
    ctx.lineTo(-46, 98);
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.arc(-40, -16, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Applies Horror Scene Camera Filters (Dark Vignette, Fog/Mist, Spooky Night Tint)
 * cleanly in the CineCode-AI rendering pass.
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
