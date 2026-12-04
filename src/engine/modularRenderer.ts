import type {
  CharacterLayer,
  HandPropId,
  HorrorCameraFilters,
  VisemeShape,
} from '../types/studio';
import type { MouthSample } from './lipsync';
import { computeAutoSyncMotion } from './mocap';
import { drawHandPropAtSocket } from './studioAssets';
import {
  getAngleVisualParams,
  resolveAngleAtTime,
  resolveEmotionAtTime,
} from './studioPro';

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

function drawModularVillageDog(
  ctx: CanvasRenderingContext2D,
  layer: CharacterLayer,
  time: number,
  isPlaying: boolean,
): void {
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

  const coat = layer.primaryColor || '#f8fafc';
  const shade = layer.secondaryColor || '#cbd5e1';

  ctx.save();
  ctx.translate(shakeX, bob + 26);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3.2;

  // Ground shadow
  ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, 74 - bob * 0.4, 58, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  const drawDogLeg = (px: number, py: number, upperAng: number, backShade: boolean) => {
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(upperAng);
    ctx.fillStyle = backShade ? shade : coat;
    drawRounded(ctx, -7, 0, 14, 28, 6);
    ctx.fill();
    ctx.stroke();
    // Lower joint + paw
    ctx.translate(0, 24);
    ctx.rotate(-upperAng * 0.35);
    drawRounded(ctx, -6, 0, 11, 24, 5);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(3, 25, 8, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  };

  // Back-side legs
  drawDogLeg(-30, 20, legB, true);
  drawDogLeg(24, 18, legA, true);

  // Tail
  ctx.save();
  ctx.translate(-42, 2);
  ctx.rotate(-0.65 + tailWag);
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-22, -26, -34, -18);
  ctx.quadraticCurveTo(-18, -8, -4, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Torso (shaded chest + slim waist)
  const bodyGrad = ctx.createLinearGradient(-44, -14, 40, 32);
  bodyGrad.addColorStop(0, coat);
  bodyGrad.addColorStop(1, shade);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, 10, 44, 22, 0.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Front-side legs
  drawDogLeg(-22, 22, legA, false);
  drawDogLeg(30, 18, legB, false);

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

  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.ellipse(41, -12, 13, 5, -0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Head + Snout
  ctx.save();
  ctx.translate(52, -32);
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.ellipse(0, 0, 20, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Snout
  ctx.beginPath();
  ctx.ellipse(18, 4, 13, 8, 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Nose + Tongue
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

  // Droopy Ear (shaded cream/grey)
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(-8, -12);
  ctx.quadraticCurveTo(-24, -4, -18, 12);
  ctx.quadraticCurveTo(-6, 8, -4, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Expressive Eye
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

  ctx.restore(); // head
  ctx.restore(); // dog root
}

/**
 * CineCode-AI 9-Layer Modular Character Renderer:
 * 1. Back Leg (Upper/Lower) -> 2. Back Arm (Upper/Lower) -> 3. Torso/Clothes -> 4. Head ->
 * 5. Eyes & Eyebrows -> 6. Dynamic Mouth Lip-Sync -> 7. Hair/Headgear ->
 * 8. Front Leg (Upper/Lower) -> 9. Front Arm (Upper/Lower)
 */
export function drawModularNineLayerCharacter(
  ctx: CanvasRenderingContext2D,
  layer: CharacterLayer,
  time: number,
  isPlaying: boolean,
  lipSample: MouthSample | null,
): void {
  const id = layer.presetId;
  if (id === 'village-dog') {
    drawModularVillageDog(ctx, layer, time, isPlaying);
    return;
  }

  const activeExpression = resolveEmotionAtTime(layer, time);
  const activeAngle = resolveAngleAtTime(layer, time);
  const angleParams = getAngleVisualParams(activeAngle);

  const isConstable = id === 'gaon-constable' || layer.outfit === 'constable-khaki';
  const isWoman = id === 'gaon-woman' || layer.outfit === 'saree';
  const isWomanHorror =
    layer.outfit === 'chudail-horror' ||
    (isWoman &&
      (activeExpression === 'spooky' || layer.pose === 'haunt' || layer.horrorReactive));
  const isGhost = id === 'chudail-ghost' || isWomanHorror;
  const isShadow = id === 'shadow-entity';
  const isKid = id === 'gaon-kid';
  const isElder = id === 'gaon-elder';
  const isBaba = id === 'tantrik-baba';
  const isVillager = id === 'gaon-villager' || layer.outfit === 'kurta-dhoti';
  const isScaredPose = layer.pose === 'scared-shake' || activeExpression === 'scared';

  const rig = layer.rigOffsets;
  const leftRigRad = ((rig?.leftArmAngle ?? 0) * Math.PI) / 180;
  const rightRigRad = ((rig?.rightArmAngle ?? 0) * Math.PI) / 180;
  const headRigRad = ((rig?.headAngle ?? 0) * Math.PI) / 180;

  const mocap = computeAutoSyncMotion(time, isPlaying, lipSample?.openness ?? 0, layer);
  const mocapActive = mocap.hasActiveMotion;

  const clip = layer.skeletalClipId;
  const isRun = layer.pose === 'run' || clip === 'run';
  const isWalk =
    layer.pose === 'walk' ||
    clip === 'walk' ||
    clip === 'walk-with-talk' ||
    clip === 'walk-left-prop' ||
    clip === 'walk-right-prop' ||
    clip === 'walk-both-prop';
  const isHaunt = layer.pose === 'haunt';
  const leftHandProp = layer.handProps?.left;
  const rightHandProp = layer.handProps?.right;
  const holdLeftProp =
    (leftHandProp && leftHandProp !== 'none') ||
    clip === 'walk-left-prop' ||
    clip === 'walk-both-prop';
  const holdRightProp =
    (rightHandProp && rightHandProp !== 'none') ||
    clip === 'walk-right-prop' ||
    clip === 'walk-both-prop';
  const strideFreq = isRun ? 13 : isWalk ? 9.4 : 0; // 0.67s walk cycle ~9.4 rad/s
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
    (holdRightProp
      ? -0.62 + (isWalk && isPlaying ? Math.sin(time * strideFreq) * 0.14 : 0)
      : isHaunt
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
    (holdLeftProp
      ? -0.58 + (isWalk && isPlaying ? -Math.sin(time * strideFreq) * 0.14 : 0)
      : isHaunt
        ? 1.05
        : isScaredPose
          ? 2.2
          : strideFreq > 0 && isPlaying
            ? -Math.sin(time * strideFreq) * strideAmp
            : -0.25) -
    horrorArmJitter +
    leftRigRad +
    (mocapActive ? (mocap.leftArmDeg * Math.PI) / 180 : 0);

  const defaultSkinTone = isShadow
    ? '#090d16'
    : isGhost
      ? '#dce6f2'
      : isConstable || isVillager
        ? '#cf8d63'
        : isWoman
          ? '#eab08a'
          : '#f1c29b';
  const skinTone = layer.skinColor || defaultSkinTone;
  const skinShade = isShadow ? '#020617' : isGhost ? '#94a3b8' : '#b26e48';
  const charScale = isKid ? 0.84 : 1;
  const torsoTilt =
    runLean + shakeRot + (mocapActive ? (mocap.torsoDeg * Math.PI) / 180 : 0);

  ctx.save();
  ctx.translate(shakeX + (mocapActive ? mocap.swayPx : 0), bob + (mocapActive ? mocap.bobPx : 0));
  ctx.scale(charScale * angleParams.scaleX, charScale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = isShadow ? '#334155' : '#0f172a';
  ctx.lineWidth = 3.4;

  // Ground shadow
  ctx.fillStyle = isShadow ? 'rgba(0,0,0,0.4)' : 'rgba(15, 23, 42, 0.24)';
  ctx.beginPath();
  ctx.ellipse(0, 112 - bob * 0.4, 44, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  const drawLimb = (
    px: number,
    py: number,
    ang: number,
    upperFill: string,
    lowerFill: string,
    w: number,
    len: number,
    isLeg: boolean,
    attachedProp?: HandPropId,
  ) => {
    const upperLen = len * 0.52;
    const lowerLen = len * 0.5;
    const bend = isLeg ? -ang * 0.45 : ang * 0.28 - 0.12;

    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(ang);

    // Upper limb segment with subtle cel shading
    ctx.fillStyle = upperFill;
    drawRounded(ctx, -w / 2, 0, w, upperLen, w / 2);
    ctx.fill();
    const uGrad = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
    uGrad.addColorStop(0, 'rgba(255,255,255,0.12)');
    uGrad.addColorStop(1, 'rgba(15,23,42,0.18)');
    ctx.fillStyle = uGrad;
    ctx.fill();
    ctx.stroke();

    // Lower limb (knee / elbow joint)
    ctx.translate(0, upperLen - 3);
    ctx.rotate(bend);
    ctx.fillStyle = lowerFill;
    drawRounded(ctx, -w * 0.46, 0, w * 0.92, lowerLen, w * 0.44);
    ctx.fill();
    ctx.stroke();

    // Foot / Boot / Hand
    if (isLeg) {
      ctx.fillStyle = isConstable ? '#111827' : layer.secondaryColor || '#334155';
      drawRounded(ctx, -w * 0.65, lowerLen - 4, w * 1.55, 11, 5);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle = skinTone;
      ctx.beginPath();
      ctx.arc(0, lowerLen + 2, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (attachedProp && attachedProp !== 'none') {
        ctx.save();
        ctx.translate(0, lowerLen + 2);
        ctx.rotate(-ang * 0.55);
        drawHandPropAtSocket(ctx, attachedProp, time, isPlaying, 1.05);
        ctx.restore();
      }
    }
    ctx.restore();
  };

  const legUpperColor = isConstable
    ? '#b58d52'
    : isElder || isVillager
      ? '#f1f5f9'
      : isWoman
        ? layer.primaryColor
        : '#1e293b';
  const armSleeveColor = isVillager ? skinTone : layer.primaryColor;
  const forearmColor = isConstable ? layer.primaryColor : skinTone;

  // LAYER 1: Back Leg (articulated Upper + Lower)
  if (!isGhost && !isWoman) {
    drawLimb(11, 52, backLegRad, legUpperColor, legUpperColor, 15, 50, true);
  } else if (isWoman && !isGhost) {
    // Feet beneath saree border
    drawLimb(10, 74, backLegRad * 0.45, skinShade, skinTone, 12, 26, true);
  }

  // LAYER 2: Back Arm (articulated Upper + Forearm + Right Hand Socket Prop)
  drawLimb(24, 4, backArmRad, armSleeveColor, forearmColor, 14, 46, false, rightHandProp);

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
    ctx.fillStyle = 'rgba(226, 232, 240, 0.9)';
    ctx.beginPath();
    ctx.moveTo(-30, 44);
    ctx.quadraticCurveTo(-18, 98, 0, 86);
    ctx.quadraticCurveTo(18, 102, 30, 44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (isConstable) {
    // Khaki Police Uniform: Collar, epaulets, breast pockets, buttons, leather belt & brass buckle
    ctx.fillStyle = '#9e7840';
    drawRounded(ctx, -29, -10, 14, 8, 3);
    drawRounded(ctx, 15, -10, 14, 8, 3);
    ctx.fill();
    ctx.stroke();
    // Pockets
    drawRounded(ctx, -22, 6, 15, 14, 2);
    drawRounded(ctx, 7, 6, 15, 14, 2);
    ctx.fill();
    ctx.stroke();
    // Center placket & brass buttons
    ctx.strokeStyle = '#78552b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(0, 44);
    ctx.stroke();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3.4;
    // Leather belt + brass buckle
    ctx.fillStyle = '#452815';
    drawRounded(ctx, -31, 42, 62, 12, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    drawRounded(ctx, -7, 42, 14, 12, 2);
    ctx.fill();
    ctx.stroke();
  } else if (isWoman) {
    // Draped Shaded Saree Skirt & Diagonal Pallu + Gold Border
    const sareeGrad = ctx.createLinearGradient(-34, -8, 34, 92);
    sareeGrad.addColorStop(0, layer.primaryColor);
    sareeGrad.addColorStop(1, '#7f1d1d');
    ctx.fillStyle = sareeGrad;
    ctx.beginPath();
    ctx.moveTo(-26, 44);
    ctx.lineTo(-34, 92);
    ctx.lineTo(34, 92);
    ctx.lineTo(26, 44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Gold saree hem & pleats
    ctx.fillStyle = layer.secondaryColor || '#facc15';
    ctx.fillRect(-33, 84, 66, 7);
    ctx.strokeRect(-33, 84, 66, 7);
    ctx.fillStyle = layer.primaryColor;
    ctx.beginPath();
    ctx.moveTo(-28, -8);
    ctx.lineTo(28, 46);
    ctx.lineTo(10, 50);
    ctx.lineTo(-30, 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (isVillager) {
    // Shaded brown sleeveless vest + red waist sash + pleated dhoti flap
    ctx.fillStyle = '#5c2d16';
    drawRounded(ctx, -29, -8, 58, 52, 16);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    drawRounded(ctx, -31, 38, 62, 12, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.moveTo(-28, 48);
    ctx.lineTo(28, 48);
    ctx.lineTo(22, 68);
    ctx.lineTo(-22, 68);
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

  // LAYER 4: Head Base (with soft 2D cel skin gradient)
  const headGrad = ctx.createRadialGradient(-10, -58, 6, 0, -48, 42);
  headGrad.addColorStop(0, skinTone);
  headGrad.addColorStop(1, isShadow ? '#020617' : skinShade);
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.arc(0, -48, 41, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const faceShiftX = angleParams.isSide ? 11 : angleParams.isThreeQuarter ? 5.5 : 0;

  // Actor Facial Hair (Mustache / Beard Customizer)
  const fh = layer.facialHair;
  const drawHandlebar = fh === 'handlebar' || (!fh && isConstable) || fh === 'villager-stubble';
  const drawBeard = fh === 'elder-beard' || (!fh && (isElder || isBaba));

  if (!angleParams.isBack) {
    if (drawHandlebar) {
      ctx.fillStyle = fh === 'villager-stubble' ? '#475569' : '#1e293b';
      ctx.beginPath();
      ctx.moveTo(faceShiftX, -34);
      ctx.quadraticCurveTo(faceShiftX - 14, -40, faceShiftX - 24, -27);
      ctx.quadraticCurveTo(faceShiftX - 12, -26, faceShiftX, -30);
      ctx.quadraticCurveTo(faceShiftX + 12, -26, faceShiftX + 24, -27);
      ctx.quadraticCurveTo(faceShiftX + 14, -40, faceShiftX, -34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (isWoman && !isGhost) {
      // Traditional bindi
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(faceShiftX, -64, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    if (drawBeard) {
      ctx.fillStyle = isElder ? '#e2e8f0' : '#0f172a';
      ctx.beginPath();
      ctx.moveTo(faceShiftX - 24, -24);
      ctx.quadraticCurveTo(faceShiftX, 10, faceShiftX + 24, -24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // LAYER 5: Eyes & Eyebrows
    const eyeY = -54;
    const blink = Boolean(rig?.blink) || (isPlaying && Math.sin(time * 2.1) > 0.96);
    const glowingHorrorEyes =
      layer.eyeStyle === 'glowing-ghost' ||
      isGhost ||
      isShadow ||
      activeExpression === 'spooky';
    const scaredEyes = isScaredPose || layer.eyeStyle === 'wide-scared';

    if (glowingHorrorEyes) {
      ctx.save();
      ctx.fillStyle = isShadow ? '#ef4444' : '#ffffff';
      ctx.shadowColor = isShadow ? '#ef4444' : '#38bdf8';
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(faceShiftX - 14, eyeY, 6.5, 0, Math.PI * 2);
      ctx.arc(faceShiftX + 14, eyeY, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (blink) {
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(faceShiftX - 20, eyeY);
      ctx.lineTo(faceShiftX - 8, eyeY);
      ctx.moveTo(faceShiftX + 8, eyeY);
      ctx.lineTo(faceShiftX + 20, eyeY);
      ctx.stroke();
    } else {
      const r = scaredEyes ? 8 : 5.5;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(faceShiftX - 14, eyeY, r + 2, 0, Math.PI * 2);
      ctx.arc(faceShiftX + 14, eyeY, r + 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(
        faceShiftX - 14 + (scaredEyes ? Math.sin(time * 25) * 1.5 : 0),
        eyeY,
        scaredEyes ? 3.2 : 4,
        0,
        Math.PI * 2,
      );
      ctx.arc(
        faceShiftX + 14 + (scaredEyes ? Math.sin(time * 25) * 1.5 : 0),
        eyeY,
        scaredEyes ? 3.2 : 4,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    // Eyebrows & Tilak
    ctx.strokeStyle = isShadow ? '#ef4444' : isElder ? '#94a3b8' : '#0f172a';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    if (activeExpression === 'angry' || layer.eyeStyle === 'angry-brows' || isBaba) {
      ctx.moveTo(faceShiftX - 22, eyeY - 14);
      ctx.lineTo(faceShiftX - 6, eyeY - 9);
      ctx.moveTo(faceShiftX + 22, eyeY - 14);
      ctx.lineTo(faceShiftX + 6, eyeY - 9);
    } else if (scaredEyes) {
      ctx.moveTo(faceShiftX - 22, eyeY - 12);
      ctx.quadraticCurveTo(faceShiftX - 14, eyeY - 20, faceShiftX - 6, eyeY - 12);
      ctx.moveTo(faceShiftX + 6, eyeY - 12);
      ctx.quadraticCurveTo(faceShiftX + 14, eyeY - 20, faceShiftX + 22, eyeY - 12);
    } else {
      ctx.moveTo(faceShiftX - 21, eyeY - 11);
      ctx.lineTo(faceShiftX - 7, eyeY - 11);
      ctx.moveTo(faceShiftX + 7, eyeY - 11);
      ctx.lineTo(faceShiftX + 21, eyeY - 11);
    }
    ctx.stroke();

    if (isBaba) {
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(faceShiftX - 10, -70);
      ctx.lineTo(faceShiftX + 10, -70);
      ctx.moveTo(faceShiftX - 8, -65);
      ctx.lineTo(faceShiftX + 8, -65);
      ctx.stroke();
    }

    // LAYER 6: Dynamic Mouth Shapes (A, E, I, O, U, Neutral, Scared, Angry)
    const activeViseme: VisemeShape | null =
      rig?.liveViseme && rig.liveViseme !== 'rest'
        ? rig.liveViseme
        : lipSample
          ? lipSample.viseme
          : activeExpression === 'talking' ||
              clip === 'walk-with-talk' ||
              (isPlaying && layer.animateTalk)
            ? (['A', 'E', 'O', 'I', 'U'][Math.floor(time * 10) % 5] as VisemeShape)
            : null;
    const mouthShape = resolveModularMouth(
      { ...layer, expression: activeExpression },
      activeViseme,
    );
    getSvgPartImage(`/assets/cinecode_characters/mouths/mouth_${mouthShape}.svg`);
    drawModularMouth(ctx, mouthShape, lipSample?.openness ?? 0.65, faceShiftX, -28, isShadow);
  } else {
    // Full Back-of-Head Silhouette when character turns to Back View
    ctx.fillStyle = isElder ? '#cbd5e1' : isGhost ? '#090d16' : '#1e293b';
    ctx.beginPath();
    ctx.arc(0, -48, 41, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // LAYER 7: Hair & Headgear (supports Actor Customizer Constable Cap & Long Horror Hair)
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
  } else if (hw === 'constable-cap' || (isConstable && hw === 'default')) {
    // Khaki Constable peaked cap with red band, visor & brass badge
    ctx.fillStyle = '#c29b61';
    ctx.beginPath();
    ctx.ellipse(0, -82, 44, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-35, -73, 70, 7);
    ctx.strokeRect(-35, -73, 70, 7);
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.ellipse(0, -65, 39, 9, 0, 0, Math.PI);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(0, -82, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (hw === 'long-horror-hair' || (isGhost && hw === 'default')) {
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
  } else if (hw === 'gamcha' || (isVillager && hw === 'default')) {
    // Farmer Gamcha Headband
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.arc(0, -56, 42, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#f8fafc';
    drawRounded(ctx, -41, -74, 82, 11, 5);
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
    } else if (isWoman) {
      // Hair bun behind head
      ctx.beginPath();
      ctx.arc(-32, -46, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (isKid && hairSvg) {
      ctx.drawImage(hairSvg, -48, -112, 96, 84);
    }
  }

  ctx.restore(); // end head group
  ctx.restore(); // end torso tilt

  // LAYER 8: Front Leg (articulated Upper + Lower)
  if (!isGhost && !isWoman) {
    drawLimb(-11, 52, frontLegRad, legUpperColor, legUpperColor, 15, 50, true);
  } else if (isWoman && !isGhost) {
    drawLimb(-10, 74, frontLegRad * 0.45, skinTone, skinTone, 12, 26, true);
  }

  // LAYER 9: Front Arm (articulated Upper + Forearm + Left Hand Socket Prop)
  drawLimb(-26, 4, frontArmRad, armSleeveColor, forearmColor, 14, 46, false, leftHandProp);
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
