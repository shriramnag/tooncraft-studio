import type {
  HandPropAttachment,
  PuppetAutoRig,
  SkeletalBoneId,
  SkeletalBoneKeyframe,
  SkeletalBoneNode,
  SkeletalClipId,
  SkeletalSlotTexture,
  VisemeShape,
} from '../types/studio';

export const BONE_DRAW_ORDER: SkeletalBoneId[] = [
  'rightUpperArm',
  'rightForearm',
  'rightHand',
  'rightThigh',
  'rightCalf',
  'rightFoot',
  'pelvis',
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
  [/torso|spine|chest|body/i, 'torso'],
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
 * Parses a DragonBones / CineCode-AI Cut-Out Rig JSON pack together with named
 * high-resolution PNG/SVG part textures into a normalized 17-bone rigged puppet.
 * Strips all external tooling labels cleanly under CineCode-AI / Gaon Story.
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
