import type {
  CharacterExpression,
  CharacterLayer,
  HandPropAttachment,
  PuppetAutoRig,
  SkeletalBoneId,
  SkeletalBoneKeyframe,
  SkeletalBoneNode,
  SkeletalClipId,
  SkeletalSlotTexture,
  VisemeShape,
} from '../types/studio';
import type { MouthSample } from './lipsync';
import type { MocapPoseSample } from './mocap';

export const BONE_DRAW_ORDER: SkeletalBoneId[] = [
  'rightUpperArm',
  'rightForearm',
  'rightHand',
  'rightThigh',
  'rightCalf',
  'rightFoot',
  'pelvis',
  'lowerTorso',
  'upperTorso',
  'torso',
  'leftThigh',
  'leftCalf',
  'leftFoot',
  'neck',
  'head',
  'leftUpperArm',
  'leftForearm',
  'leftHand',
];

export const BONE_DISPLAY_NAMES: Record<SkeletalBoneId, string> = {
  root: 'Root',
  pelvis: 'Pelvis / Hip',
  lowerTorso: 'Lower Torso (Lumbar)',
  upperTorso: 'Upper Torso (Chest)',
  torso: 'Torso / Spine',
  neck: 'Neck',
  head: 'Head',
  leftUpperArm: 'Left Upper Arm',
  leftForearm: 'Left Forearm',
  leftHand: 'Left Hand Socket',
  rightUpperArm: 'Right Upper Arm',
  rightForearm: 'Right Forearm',
  rightHand: 'Right Hand Socket',
  leftThigh: 'Left Thigh',
  leftCalf: 'Left Calf / Shin',
  leftFoot: 'Left Foot',
  rightThigh: 'Right Thigh',
  rightCalf: 'Right Calf / Shin',
  rightFoot: 'Right Foot',
};

export const TOONCRAFT_12_BONE_JOINTS = [
  'Pelvis',
  'LowerTorso',
  'UpperTorso',
  'Neck',
  'Head',
  'UpperArm',
  'Forearm',
  'Hand',
  'Thigh',
  'Calf',
  'Foot',
  'Root',
] as const;

/**
 * ToonCraft Studio 12-Bone Humanoid Skeletal Hierarchy (1:6.5 realistic human proportions)
 * in height-normalized space (1.0 = full 390px tall 3/4 character height).
 */
export function createToonCraft12BoneTree(): SkeletalBoneNode[] {
  return [
    { id: 'root', parentId: null, x: 0, y: 0.06, length: 0.03, rotation: 0 },
    { id: 'pelvis', parentId: 'root', x: 0, y: 0, length: 0.05, rotation: 0 },
    { id: 'lowerTorso', parentId: 'pelvis', x: 0, y: -0.035, length: 0.15, rotation: -90 },
    { id: 'upperTorso', parentId: 'lowerTorso', x: 0.15, y: 0, length: 0.175, rotation: 0 },
    { id: 'neck', parentId: 'upperTorso', x: 0.175, y: 0, length: 0.041, rotation: 2 },
    { id: 'head', parentId: 'neck', x: 0.041, y: 0, length: 0.154, rotation: -2 },

    { id: 'leftUpperArm', parentId: 'upperTorso', x: 0.155, y: 0.05, length: 0.165, rotation: 176 },
    { id: 'leftForearm', parentId: 'leftUpperArm', x: 0.165, y: 0, length: 0.145, rotation: -8 },
    { id: 'leftHand', parentId: 'leftForearm', x: 0.145, y: 0, length: 0.065, rotation: 0 },

    { id: 'rightUpperArm', parentId: 'upperTorso', x: 0.155, y: -0.055, length: 0.165, rotation: -174 },
    { id: 'rightForearm', parentId: 'rightUpperArm', x: 0.165, y: 0, length: 0.145, rotation: -10 },
    { id: 'rightHand', parentId: 'rightForearm', x: 0.145, y: 0, length: 0.065, rotation: 0 },

    { id: 'leftThigh', parentId: 'pelvis', x: 0.03, y: 0.01, length: 0.2, rotation: 88 },
    { id: 'leftCalf', parentId: 'leftThigh', x: 0.2, y: 0, length: 0.2, rotation: 2 },
    { id: 'leftFoot', parentId: 'leftCalf', x: 0.2, y: 0, length: 0.046, rotation: -90 },

    { id: 'rightThigh', parentId: 'pelvis', x: -0.03, y: 0.01, length: 0.2, rotation: 92 },
    { id: 'rightCalf', parentId: 'rightThigh', x: 0.2, y: 0, length: 0.2, rotation: 2 },
    { id: 'rightFoot', parentId: 'rightCalf', x: 0.2, y: 0, length: 0.046, rotation: -90 },
  ];
}

/**
 * Default hierarchical 17-bone DragonBones/Spine-compatible humanoid skeleton
 * in height-normalized space (1.0 = layer height).
 */
export function createDefaultHumanoidBoneTree(): SkeletalBoneNode[] {
  return [
    { id: 'root', parentId: null, x: 0, y: 0.08, length: 0.04, rotation: 0 },
    { id: 'pelvis', parentId: 'root', x: 0, y: 0, length: 0.05, rotation: 0 },
    { id: 'torso', parentId: 'pelvis', x: 0, y: -0.02, length: 0.24, rotation: -90 },
    { id: 'neck', parentId: 'torso', x: 0.24, y: 0, length: 0.06, rotation: 0 },
    { id: 'head', parentId: 'neck', x: 0.06, y: 0, length: 0.21, rotation: 0 },

    { id: 'leftUpperArm', parentId: 'torso', x: 0.21, y: -0.14, length: 0.14, rotation: 172 },
    { id: 'leftForearm', parentId: 'leftUpperArm', x: 0.14, y: 0, length: 0.13, rotation: 6 },
    { id: 'leftHand', parentId: 'leftForearm', x: 0.13, y: 0, length: 0.07, rotation: 0 },

    { id: 'rightUpperArm', parentId: 'torso', x: 0.21, y: 0.14, length: 0.14, rotation: -172 },
    { id: 'rightForearm', parentId: 'rightUpperArm', x: 0.14, y: 0, length: 0.13, rotation: -6 },
    { id: 'rightHand', parentId: 'rightForearm', x: 0.13, y: 0, length: 0.07, rotation: 0 },

    { id: 'leftThigh', parentId: 'pelvis', x: -0.08, y: 0.02, length: 0.17, rotation: 92 },
    { id: 'leftCalf', parentId: 'leftThigh', x: 0.17, y: 0, length: 0.17, rotation: 0 },
    { id: 'leftFoot', parentId: 'leftCalf', x: 0.17, y: 0, length: 0.06, rotation: -85 },

    { id: 'rightThigh', parentId: 'pelvis', x: 0.08, y: 0.02, length: 0.17, rotation: 88 },
    { id: 'rightCalf', parentId: 'rightThigh', x: 0.17, y: 0, length: 0.17, rotation: 0 },
    { id: 'rightFoot', parentId: 'rightCalf', x: 0.17, y: 0, length: 0.06, rotation: -85 },
  ];
}

export function cubicBezierEase(
  t: number,
  x1 = 0.42,
  y1 = 0,
  x2 = 0.58,
  y2 = 1,
): number {
  const clamped = Math.max(0, Math.min(1, t));
  if (clamped === 0 || clamped === 1) return clamped;

  const sampleX = (u: number) => {
    const inv = 1 - u;
    return 3 * inv * inv * u * x1 + 3 * inv * u * u * x2 + u * u * u;
  };
  const sampleY = (u: number) => {
    const inv = 1 - u;
    return 3 * inv * inv * u * y1 + 3 * inv * u * u * y2 + u * u * u;
  };

  let lo = 0;
  let hi = 1;
  let u = clamped;
  for (let i = 0; i < 10; i++) {
    u = (lo + hi) * 0.5;
    const x = sampleX(u);
    if (Math.abs(x - clamped) < 1e-4) break;
    if (x < clamped) lo = u;
    else hi = u;
  }
  return sampleY(u);
}

function interpolateBoneKeyframes(
  keyframes: SkeletalBoneKeyframe[],
  time: number,
): Partial<Record<SkeletalBoneId, number>> {
  if (keyframes.length === 0) return {};
  const sorted = [...keyframes].sort((a, b) => a.time - b.time);
  if (time <= sorted[0].time) return { ...sorted[0].boneRotations };
  if (time >= sorted[sorted.length - 1].time) {
    return { ...sorted[sorted.length - 1].boneRotations };
  }

  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i];
    const b = sorted[i + 1];
    if (time >= a.time && time <= b.time) {
      const span = Math.max(1e-4, b.time - a.time);
      const [bx1, by1, bx2, by2] = b.bezier ?? [0.42, 0, 0.58, 1];
      const e = cubicBezierEase((time - a.time) / span, bx1, by1, bx2, by2);
      const merged: Partial<Record<SkeletalBoneId, number>> = {};
      const keys = new Set<SkeletalBoneId>([
        ...(Object.keys(a.boneRotations) as SkeletalBoneId[]),
        ...(Object.keys(b.boneRotations) as SkeletalBoneId[]),
      ]);
      keys.forEach((k) => {
        const va = a.boneRotations[k] ?? 0;
        const vb = b.boneRotations[k] ?? 0;
        merged[k] = va + (vb - va) * e;
      });
      return merged;
    }
  }
  return {};
}

export interface WorldBoneTransform {
  id: SkeletalBoneId;
  parentId: SkeletalBoneId | null;
  headX: number;
  headY: number;
  tailX: number;
  tailY: number;
  worldAngleRad: number;
  bindAngleRad: number;
  deltaDeg: number;
}

/**
 * Resolves full hierarchical FK skeletal pose (clip keyframes + Cubic Bezier timeline keyframes
 * + manual bone gizmo overrides) into world bone head/tail coordinates and angles.
 */
export function solveSkeletalPose(
  rig: PuppetAutoRig,
  time: number,
  isPlaying: boolean,
  unitScale: number,
  options?: {
    clipId?: SkeletalClipId;
    handProps?: HandPropAttachment;
  },
): Map<SkeletalBoneId, WorldBoneTransform> {
  const bones = rig.bones && rig.bones.length > 0 ? rig.bones : createDefaultHumanoidBoneTree();
  const clip = options?.clipId;
  const pose =
    clip === 'run'
      ? 'run'
      : clip && clip.startsWith('walk')
        ? 'walk'
        : clip === 'idle'
          ? 'idle'
          : rig.pose;

  const t = isPlaying ? time : 0;
  const clipOffsets: Partial<Record<SkeletalBoneId, number>> = {};
  let rootBobPx = isPlaying ? Math.sin(t * 2.6) * 2.5 : 0;

  const holdLeft =
    (options?.handProps?.left && options.handProps.left !== 'none') ||
    clip === 'walk-left-prop' ||
    clip === 'walk-both-prop';
  const holdRight =
    (options?.handProps?.right && options.handProps.right !== 'none') ||
    clip === 'walk-right-prop' ||
    clip === 'walk-both-prop';

  if (pose === 'walk' && isPlaying) {
    const phase = (t / 0.67) * Math.PI * 2;
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    rootBobPx = -Math.abs(s) * 5.5;
    clipOffsets.torso = 4 + Math.abs(c) * 2;
    clipOffsets.head = clip === 'walk-with-talk' ? Math.sin(t * 9) * 6 : -s * 2.5;
    clipOffsets.leftThigh = s * 28;
    clipOffsets.leftCalf = Math.max(0, -c) * 32;
    clipOffsets.leftFoot = -s * 12;
    clipOffsets.rightThigh = -s * 28;
    clipOffsets.rightCalf = Math.max(0, c) * 32;
    clipOffsets.rightFoot = s * 12;
    clipOffsets.leftUpperArm = holdLeft ? -32 + s * 6 : -s * 24;
    clipOffsets.leftForearm = holdLeft ? -28 : -Math.max(0, s) * 18;
    clipOffsets.rightUpperArm = holdRight ? 32 - s * 6 : s * 24;
    clipOffsets.rightForearm = holdRight ? 28 : Math.max(0, -s) * 18;
  } else if (pose === 'run' && isPlaying) {
    const phase = (t / 0.48) * Math.PI * 2;
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    rootBobPx = -Math.abs(s) * 10;
    clipOffsets.torso = 14;
    clipOffsets.head = -10 + Math.sin(phase) * 4;
    clipOffsets.leftThigh = s * 44;
    clipOffsets.leftCalf = Math.max(0, -c) * 52;
    clipOffsets.rightThigh = -s * 44;
    clipOffsets.rightCalf = Math.max(0, c) * 52;
    clipOffsets.leftUpperArm = holdLeft ? -36 : -s * 42;
    clipOffsets.leftForearm = -38;
    clipOffsets.rightUpperArm = holdRight ? 36 : s * 42;
    clipOffsets.rightForearm = 38;
  } else if (pose === 'wave') {
    clipOffsets.rightUpperArm = 72 + (isPlaying ? Math.sin(t * 8) * 14 : 0);
    clipOffsets.rightForearm = 42 + (isPlaying ? Math.sin(t * 8 - 0.6) * 26 : 0);
  } else if (pose === 'scared' && isPlaying) {
    clipOffsets.torso = Math.sin(t * 36) * 5;
    clipOffsets.head = Math.sin(t * 28) * 7;
    clipOffsets.leftUpperArm = -55 + Math.sin(t * 24) * 12;
    clipOffsets.rightUpperArm = 55 - Math.sin(t * 24) * 12;
  } else if (pose === 'talk' && isPlaying) {
    clipOffsets.head = Math.sin(t * 8.5) * 6;
    clipOffsets.rightUpperArm = 18 + Math.sin(t * 6) * 10;
    clipOffsets.rightForearm = 24 + Math.cos(t * 6) * 14;
  } else {
    if (holdLeft) {
      clipOffsets.leftUpperArm = -30;
      clipOffsets.leftForearm = -24;
    }
    if (holdRight) {
      clipOffsets.rightUpperArm = 30;
      clipOffsets.rightForearm = 24;
    }
  }

  const keyframeDelta = rig.boneKeyframes?.length
    ? interpolateBoneKeyframes(rig.boneKeyframes, time)
    : {};
  const manualDelta = rig.boneOverrides ?? {};

  const resolved = new Map<SkeletalBoneId, WorldBoneTransform>();
  const bindResolved = new Map<SkeletalBoneId, number>();

  for (const node of bones) {
    const deltaDeg =
      (manualDelta[node.id] ?? 0) + (keyframeDelta[node.id] ?? 0) + (clipOffsets[node.id] ?? 0);
    const parentWorld = node.parentId ? resolved.get(node.parentId) : undefined;
    const parentBind = node.parentId ? (bindResolved.get(node.parentId) ?? 0) : 0;

    const pAngle = parentWorld ? parentWorld.worldAngleRad : 0;
    const pHeadX = parentWorld ? parentWorld.headX : 0;
    const pHeadY = parentWorld ? parentWorld.headY : rootBobPx;

    const cosP = Math.cos(pAngle);
    const sinP = Math.sin(pAngle);
    const lx = node.x * unitScale;
    const ly = node.y * unitScale;

    const headX = pHeadX + lx * cosP - ly * sinP;
    const headY = pHeadY + lx * sinP + ly * cosP;

    const bindAngleRad = parentBind + (node.rotation * Math.PI) / 180;
    const worldAngleRad = pAngle + ((node.rotation + deltaDeg) * Math.PI) / 180;

    const lenPx = node.length * unitScale;
    const tailX = headX + Math.cos(worldAngleRad) * lenPx;
    const tailY = headY + Math.sin(worldAngleRad) * lenPx;

    bindResolved.set(node.id, bindAngleRad);
    resolved.set(node.id, {
      id: node.id,
      parentId: node.parentId,
      headX,
      headY,
      tailX,
      tailY,
      worldAngleRad,
      bindAngleRad,
      deltaDeg,
    });
  }

  return resolved;
}

const BONE_NAME_ALIASES: Array<[RegExp, SkeletalBoneId]> = [
  [/^(root)$/i, 'root'],
  [/pelvis|hip/i, 'pelvis'],
  [/lower.*torso|lumbar|waist|abdomen/i, 'lowerTorso'],
  [/upper.*torso|chest|thorax/i, 'upperTorso'],
  [/torso|spine|body/i, 'torso'],
  [/neck/i, 'neck'],
  [/head|face/i, 'head'],
  [/upper.*arm.*l|l.*upper.*arm|arm_?l|left.*arm/i, 'leftUpperArm'],
  [/forearm.*l|lower.*arm.*l|elbow.*l/i, 'leftForearm'],
  [/hand.*l|palm.*l|left.*hand/i, 'leftHand'],
  [/upper.*arm.*r|r.*upper.*arm|arm_?r|right.*arm/i, 'rightUpperArm'],
  [/forearm.*r|lower.*arm.*r|elbow.*r/i, 'rightForearm'],
  [/hand.*r|palm.*r|right.*hand/i, 'rightHand'],
  [/thigh.*l|upper.*leg.*l|left.*leg/i, 'leftThigh'],
  [/calf.*l|shin.*l|lower.*leg.*l|knee.*l/i, 'leftCalf'],
  [/foot.*l|shoe.*l|left.*foot/i, 'leftFoot'],
  [/thigh.*r|upper.*leg.*r|right.*leg/i, 'rightThigh'],
  [/calf.*r|shin.*r|lower.*leg.*r|knee.*r/i, 'rightCalf'],
  [/foot.*r|shoe.*r|right.*foot/i, 'rightFoot'],
];

export function mapExternalBoneName(rawName: string): SkeletalBoneId {
  for (const [rx, boneId] of BONE_NAME_ALIASES) {
    if (rx.test(rawName)) return boneId;
  }
  return 'torso';
}

export interface ImportedSkeletalPack {
  name: string;
  bones: SkeletalBoneNode[];
  slots: SkeletalSlotTexture[];
  previewSrc: string;
  width: number;
  height: number;
}

/**
 * Parses a DragonBones / ToonCraft Studio Cut-Out Rig JSON pack together with named
 * high-resolution PNG/SVG part textures into a normalized rigged puppet.
 * Strips all external tooling labels cleanly under ToonCraft Studio.
 */
export function parseExternalCutOutPack(
  jsonText: string | null,
  partFiles: Array<{ name: string; src: string; width: number; height: number }>,
): ImportedSkeletalPack {
  const defaultBones = createDefaultHumanoidBoneTree();
  let packName = 'HD Cut-Out Puppet';
  const slots: SkeletalSlotTexture[] = [];
  const mouthSprites: Partial<Record<VisemeShape, string>> = {};

  for (const f of partFiles) {
    const base = f.name.replace(/\.[^.]+$/, '');
    const mouthMatch = base.match(/mouth[_-]?(rest|A|E|I|O|U|M)/i);
    if (mouthMatch) {
      const shape = (mouthMatch[1].toLowerCase() === 'rest'
        ? 'rest'
        : mouthMatch[1].toUpperCase()) as VisemeShape;
      mouthSprites[shape] = f.src;
      continue;
    }
    const boneId = mapExternalBoneName(base);
    slots.push({
      boneId,
      src: f.src,
      x: -f.width * 0.25,
      y: -f.height * 0.25,
      width: Math.min(180, Math.max(48, f.width * 0.5)),
      height: Math.min(180, Math.max(48, f.height * 0.5)),
    });
  }

  if (Object.keys(mouthSprites).length > 0) {
    const headSlot = slots.find((s) => s.boneId === 'head');
    if (headSlot) {
      headSlot.mouthSprites = mouthSprites;
    } else {
      const fallback = Object.values(mouthSprites)[0] ?? '';
      slots.push({
        boneId: 'head',
        src: fallback,
        x: -32,
        y: -32,
        width: 64,
        height: 64,
        mouthSprites,
      });
    }
  }

  if (jsonText) {
    const parsed = JSON.parse(jsonText) as Record<string, unknown>;
    if (typeof parsed.name === 'string' && parsed.name.trim()) {
      packName = parsed.name.trim();
    } else if (Array.isArray(parsed.armature) && parsed.armature[0]) {
      const arm = parsed.armature[0] as Record<string, unknown>;
      if (typeof arm.name === 'string' && arm.name.trim()) {
        packName = arm.name.trim();
      }
      const rawBones = Array.isArray(arm.bone) ? (arm.bone as Array<Record<string, unknown>>) : [];
      if (rawBones.length > 0) {
        const boneMap = new Map(defaultBones.map((b) => [b.id, { ...b }]));
        for (const rb of rawBones) {
          const bid = mapExternalBoneName(String(rb.name ?? 'torso'));
          const target = boneMap.get(bid);
          if (target) {
            if (typeof rb.length === 'number' && rb.length > 0 && rb.length < 400) {
              target.length = Math.max(0.05, Math.min(0.45, rb.length / 500));
            }
            const tr = (rb.transform ?? {}) as Record<string, number>;
            if (typeof tr.skX === 'number') {
              target.rotation = tr.skX;
            }
          }
        }
        return {
          name: packName,
          bones: Array.from(boneMap.values()),
          slots,
          previewSrc: slots.find((s) => s.boneId === 'head')?.src ?? partFiles[0]?.src ?? '',
          width: 320,
          height: 420,
        };
      }
    }

    if (Array.isArray(parsed.slots)) {
      const fileByName = new Map(partFiles.map((f) => [f.name.toLowerCase(), f]));
      for (const s of parsed.slots as Array<Record<string, unknown>>) {
        const boneId = mapExternalBoneName(String(s.boneId ?? s.name ?? 'torso'));
        const refFile =
          typeof s.src === 'string' ? fileByName.get(s.src.split('/').pop()?.toLowerCase() ?? '') : undefined;
        const texSrc = refFile?.src ?? (typeof s.src === 'string' ? s.src : '');
        if (!texSrc) continue;
        slots.push({
          boneId,
          src: texSrc,
          x: typeof s.x === 'number' ? s.x : -40,
          y: typeof s.y === 'number' ? s.y : -40,
          width: typeof s.width === 'number' ? s.width : 80,
          height: typeof s.height === 'number' ? s.height : 80,
        });
      }
    }
  }

  return {
    name: packName,
    bones: defaultBones,
    slots,
    previewSrc: slots.find((s) => s.boneId === 'torso' || s.boneId === 'head')?.src ?? partFiles[0]?.src ?? '',
    width: 320,
    height: 420,
  };
}

export interface Character12BonePose {
  pelvisBobY: number;
  pelvisSwayX: number;
  pelvisDeg: number;
  lowerTorsoDeg: number;
  upperTorsoDeg: number;
  neckDeg: number;
  headDeg: number;
  leftUpperArmDeg: number;
  leftForearmDeg: number;
  leftHandDeg: number;
  rightUpperArmDeg: number;
  rightForearmDeg: number;
  rightHandDeg: number;
  leftThighDeg: number;
  leftCalfDeg: number;
  leftFootDeg: number;
  rightThighDeg: number;
  rightCalfDeg: number;
  rightFootDeg: number;
  breathScaleY: number;
  isTalkingGesture: boolean;
  hasHandPropLeft: boolean;
  hasHandPropRight: boolean;
  activeTool: string;
}

/**
 * Solves ToonCraft Studio's articulated 12-bone anatomical humanoid pose in 3/4 view (facing right +X).
 * Note Canvas 2D rotation conventions:
 * - Upward spine/neck/head segments (0, -L): +deg leans forward (+X), -deg leans back (-X).
 * - Downward arm/leg segments (0, +L): -deg swings forward (+X), +deg swings backward (-X).
 *   Therefore natural human elbows bend forward (forearmDeg <= 0) and knees bend backward (calfDeg >= 0).
 */
export function solveToonCraft12BoneCharacterPose(
  layer: CharacterLayer,
  time: number,
  isPlaying: boolean,
  lipSample: MouthSample | null,
  mocap: MocapPoseSample & { hasActiveMotion: boolean },
  activeExpression: CharacterExpression,
  options?: { isGhost?: boolean },
): Character12BonePose {
  const t = isPlaying ? time : 0;
  const clip = layer.skeletalClipId;
  const isGhost = Boolean(options?.isGhost);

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
  const isRun = layer.pose === 'run' || clip === 'run';
  const isWalk =
    !isRun &&
    !isSit &&
    !isSleep &&
    (layer.pose === 'walk' ||
      isPloughing ||
      isCarryPot ||
      clip === 'walk' ||
      clip === 'walk-with-talk' ||
      clip === 'walk-left-prop' ||
      clip === 'walk-right-prop' ||
      clip === 'walk-both-prop');
  const isScared = layer.pose === 'scared-shake' || activeExpression === 'scared';
  const isHaunt = layer.pose === 'haunt' || (isGhost && layer.pose === 'idle' && isPlaying);
  const isWave = layer.pose === 'wave';
  const isJump = layer.pose === 'jump';

  const openness = lipSample?.openness ?? 0;
  const isTalkingGesture =
    !isSleep &&
    !isDriving &&
    (layer.pose === 'talk' ||
      activeExpression === 'talking' ||
      clip === 'walk-with-talk' ||
      (isPlaying && layer.animateTalk && openness > 0.08));

  const hasHandPropLeft =
    Boolean(layer.handProps?.left && layer.handProps.left !== 'none') ||
    clip === 'walk-left-prop' ||
    clip === 'walk-both-prop';
  const hasHandPropRight =
    Boolean(layer.handProps?.right && layer.handProps.right !== 'none') ||
    clip === 'walk-right-prop' ||
    clip === 'walk-both-prop';

  let pelvisBobY = isPlaying ? Math.sin(t * 2.4) * 1.6 : 0;
  let pelvisSwayX = isPlaying ? Math.sin(t * 1.2) * 1.2 : 0;
  let pelvisDeg = 0;
  let lowerTorsoDeg = 1.5;
  let upperTorsoDeg = 0;
  let neckDeg = 1.5;
  let headDeg = -1.5;

  // Natural relaxed 3/4 stance (default resting posture)
  let leftUpperArmDeg = -5;
  let leftForearmDeg = -10;
  let leftHandDeg = 2;
  let rightUpperArmDeg = 6;
  let rightForearmDeg = -12;
  let rightHandDeg = -2;

  let leftThighDeg = -4;
  let leftCalfDeg = 4;
  let leftFootDeg = 0;
  let rightThighDeg = 3;
  let rightCalfDeg = 3;
  let rightFootDeg = 0;
  let breathScaleY = isPlaying ? 1 + Math.sin(t * 2.4) * 0.012 : 1;

  if (isSleep) {
    pelvisBobY = 92;
    pelvisDeg = -84;
    leftUpperArmDeg = -6;
    leftForearmDeg = -18;
    rightUpperArmDeg = 8;
    rightForearmDeg = -24;
    leftThighDeg = -6;
    leftCalfDeg = 8;
    rightThighDeg = 4;
    rightCalfDeg = 10;
  } else if (isSit) {
    pelvisBobY = isDriving ? (isPlaying ? Math.sin(t * 24) * 2.2 : 0) : 54;
    lowerTorsoDeg = isDriving ? 5 : 2;
    upperTorsoDeg = 2;
    leftThighDeg = -82;
    leftCalfDeg = 82;
    rightThighDeg = -78;
    rightCalfDeg = 80;
    if (isDriving) {
      const steer = isPlaying ? Math.sin(t * 5.2) * 7 : 0;
      leftUpperArmDeg = -42 + steer;
      leftForearmDeg = -46;
      rightUpperArmDeg = -38 - steer;
      rightForearmDeg = -48;
    } else {
      leftUpperArmDeg = -8;
      leftForearmDeg = -42;
      rightUpperArmDeg = 6;
      rightForearmDeg = -46;
    }
  } else if (isJump) {
    const jPhase = isPlaying ? Math.abs(Math.sin(t * 5.6)) : 0.4;
    pelvisBobY = -jPhase * 28;
    lowerTorsoDeg = 4;
    upperTorsoDeg = 5;
    leftUpperArmDeg = -95 - jPhase * 28;
    leftForearmDeg = -28;
    rightUpperArmDeg = -85 - jPhase * 28;
    rightForearmDeg = -32;
    leftThighDeg = -24 * jPhase;
    leftCalfDeg = 42 * jPhase;
    rightThighDeg = 14 * jPhase;
    rightCalfDeg = 36 * jPhase;
  } else if (isRun) {
    const omega = (Math.PI * 2) / 0.46;
    const s = isPlaying ? Math.sin(t * omega) : 0.7;
    const c = isPlaying ? Math.cos(t * omega) : 0.7;
    pelvisBobY = isPlaying ? -Math.abs(s) * 11 : -5;
    pelvisDeg = s * 5;
    lowerTorsoDeg = 8 + Math.abs(c) * 2;
    upperTorsoDeg = 8 - s * 4;
    neckDeg = -4;
    headDeg = -10 + s * 2.5;

    leftThighDeg = s * 42;
    leftCalfDeg = Math.max(4, (c > 0 ? c * 58 : -s * 24) + 12);
    leftFootDeg = -s * 18;

    rightThighDeg = -s * 42;
    rightCalfDeg = Math.max(4, (-c > 0 ? -c * 58 : s * 24) + 12);
    rightFootDeg = s * 18;

    leftUpperArmDeg = hasHandPropLeft ? -26 : -s * 44;
    leftForearmDeg = -68;
    rightUpperArmDeg = hasHandPropRight ? -24 : s * 44;
    rightForearmDeg = -68;
  } else if (isWalk) {
    const omega = (Math.PI * 2) / 0.72;
    const s = isPlaying ? Math.sin(t * omega) : 0.55;
    const c = isPlaying ? Math.cos(t * omega) : 0.8;
    pelvisBobY = isPlaying ? -Math.abs(s) * 6.5 : -2;
    pelvisDeg = s * 2.8;
    lowerTorsoDeg = 3 - s * 1.5;
    upperTorsoDeg = 1.5 - s * 2.5;
    neckDeg = 0;
    headDeg = -2 + s * 2;

    // Human gait: thigh swings ±28 deg; knee bends backward (+deg) during swing-through
    leftThighDeg = s * 28;
    leftCalfDeg = Math.max(2, (c > 0 ? c * 36 : 4) + (s > 0 ? 10 : 0));
    leftFootDeg = s < 0 ? Math.max(-14, s * 14) : Math.min(18, s * 16);

    rightThighDeg = -s * 28;
    rightCalfDeg = Math.max(2, (-c > 0 ? -c * 36 : 4) + (-s > 0 ? 10 : 0));
    rightFootDeg = -s < 0 ? Math.max(-14, -s * 14) : Math.min(18, -s * 16);

    leftUpperArmDeg = hasHandPropLeft ? -26 + s * 5 : -s * 22;
    leftForearmDeg = hasHandPropLeft ? -38 : -16 - Math.max(0, -s) * 18;
    rightUpperArmDeg = hasHandPropRight ? -26 - s * 5 : s * 22;
    rightForearmDeg = hasHandPropRight ? -42 : -16 - Math.max(0, s) * 18;
  }

  // Talk (Hand Gestures) blends cleanly onto idle or walk!
  if (isTalkingGesture) {
    const beat = isPlaying ? t : 0.4;
    const amp = 0.65 + openness * 0.65;
    upperTorsoDeg += 2 + Math.sin(beat * 2.8) * 2.5;
    headDeg += Math.sin(beat * 5.8) * (2.5 + openness * 4);
    if (!hasHandPropRight) {
      rightUpperArmDeg = -16 + Math.sin(beat * 3.4) * 9 * amp;
      rightForearmDeg = -52 + Math.cos(beat * 5.2) * 16 * amp;
      rightHandDeg = -10 + Math.sin(beat * 7.2) * 14 * amp;
    }
    if (!hasHandPropLeft && !isWalk) {
      leftUpperArmDeg = -10 + Math.cos(beat * 2.9) * 6 * amp;
      leftForearmDeg = -38 + Math.sin(beat * 4.4) * 12 * amp;
      leftHandDeg = 6 + Math.cos(beat * 6.4) * 10 * amp;
    }
  }

  if (isWave) {
    rightUpperArmDeg = -126 + (isPlaying ? Math.sin(t * 8) * 14 : 0);
    rightForearmDeg = -28 + (isPlaying ? Math.sin(t * 8 - 0.5) * 24 : 0);
    rightHandDeg = isPlaying ? Math.sin(t * 8) * 12 : 0;
  }

  if (isPloughing) {
    lowerTorsoDeg = 14;
    upperTorsoDeg = 8;
    leftUpperArmDeg = -46;
    leftForearmDeg = -34;
    rightUpperArmDeg = -42;
    rightForearmDeg = -38;
  } else if (isDigging) {
    const dig = isPlaying ? Math.sin(t * 6.5) * 28 : 12;
    lowerTorsoDeg = 14 + dig * 0.25;
    upperTorsoDeg = 10 + dig * 0.2;
    leftUpperArmDeg = -48 + dig;
    leftForearmDeg = -36;
    rightUpperArmDeg = -40 + dig;
    rightForearmDeg = -42;
  } else if (isCarryPot) {
    leftUpperArmDeg = -112;
    leftForearmDeg = -64;
    leftHandDeg = -15;
  }

  if (isScared) {
    const tremble = isPlaying ? Math.sin(t * 38) * 4.5 : 0;
    pelvisSwayX += isPlaying ? Math.sin(t * 42) * 3 : 0;
    upperTorsoDeg -= 4 + tremble * 0.4;
    headDeg += tremble;
    leftUpperArmDeg = -64 + tremble * 1.4;
    leftForearmDeg = -68;
    rightUpperArmDeg = -58 - tremble * 1.4;
    rightForearmDeg = -72;
  } else if (activeExpression === 'sad' && !isWalk && !isRun) {
    lowerTorsoDeg += 4;
    upperTorsoDeg += 6;
    headDeg += 10;
    leftUpperArmDeg = 4;
    leftForearmDeg = -8;
    rightUpperArmDeg = 6;
    rightForearmDeg = -8;
  } else if (activeExpression === 'angry' && !isWalk && !isRun && !isTalkingGesture) {
    upperTorsoDeg += 4;
    headDeg += 4;
    leftUpperArmDeg = -14;
    leftForearmDeg = -42;
    rightUpperArmDeg = -10;
    rightForearmDeg = -36;
  }

  if (isGhost) {
    pelvisBobY = (isPlaying ? Math.sin(t * 3.1) * 11 : 0) - 10;
    if (isHaunt) {
      const jitter = isPlaying ? Math.sin(t * 22) * 7 : 0;
      upperTorsoDeg += 10;
      headDeg += isPlaying ? Math.sin(t * 17) * 6 : 0;
      leftUpperArmDeg = -72 + jitter;
      leftForearmDeg = -24;
      rightUpperArmDeg = -68 - jitter;
      rightForearmDeg = -28;
    }
  }

  if (hasHandPropLeft && !isWalk && !isRun && !isCarryPot) {
    leftUpperArmDeg = -28;
    leftForearmDeg = -44;
  }
  if (hasHandPropRight && !isWalk && !isRun && !isWave) {
    rightUpperArmDeg = -28;
    rightForearmDeg = -46;
  }

  // Apply Mocap / Audio-Sync + Manual Rig Offsets + Bone Overrides cleanly
  const rig = layer.rigOffsets;
  const bo = layer.boneOverrides ?? {};
  const mocapOn = mocap.hasActiveMotion;

  return {
    pelvisBobY: pelvisBobY + (mocapOn ? mocap.bobPx : 0),
    pelvisSwayX: pelvisSwayX + (mocapOn ? mocap.swayPx : 0),
    pelvisDeg: pelvisDeg + (bo.pelvis ?? 0),
    lowerTorsoDeg: lowerTorsoDeg + (mocapOn ? mocap.torsoDeg * 0.45 : 0) + (bo.lowerTorso ?? 0),
    upperTorsoDeg:
      upperTorsoDeg + (mocapOn ? mocap.torsoDeg * 0.55 : 0) + (bo.upperTorso ?? bo.torso ?? 0),
    neckDeg: neckDeg + (bo.neck ?? 0),
    headDeg: headDeg + (rig?.headAngle ?? 0) + (mocapOn ? mocap.headDeg : 0) + (bo.head ?? 0),
    leftUpperArmDeg:
      leftUpperArmDeg +
      (rig?.leftArmAngle ?? 0) +
      (mocapOn ? mocap.leftArmDeg * 0.7 : 0) +
      (bo.leftUpperArm ?? 0),
    leftForearmDeg:
      leftForearmDeg + (mocapOn ? mocap.leftArmDeg * 0.3 : 0) + (bo.leftForearm ?? 0),
    leftHandDeg: leftHandDeg + (bo.leftHand ?? 0),
    rightUpperArmDeg:
      rightUpperArmDeg +
      (rig?.rightArmAngle ?? 0) +
      (mocapOn ? mocap.rightArmDeg * 0.7 : 0) +
      (bo.rightUpperArm ?? 0),
    rightForearmDeg:
      rightForearmDeg + (mocapOn ? mocap.rightArmDeg * 0.3 : 0) + (bo.rightForearm ?? 0),
    rightHandDeg: rightHandDeg + (bo.rightHand ?? 0),
    leftThighDeg: leftThighDeg + (mocapOn ? mocap.leftLegDeg : 0) + (bo.leftThigh ?? 0),
    leftCalfDeg: leftCalfDeg + (bo.leftCalf ?? 0),
    leftFootDeg: leftFootDeg + (bo.leftFoot ?? 0),
    rightThighDeg: rightThighDeg + (mocapOn ? mocap.rightLegDeg : 0) + (bo.rightThigh ?? 0),
    rightCalfDeg: rightCalfDeg + (bo.rightCalf ?? 0),
    rightFootDeg: rightFootDeg + (bo.rightFoot ?? 0),
    breathScaleY,
    isTalkingGesture,
    hasHandPropLeft,
    hasHandPropRight,
    activeTool,
  };
}
