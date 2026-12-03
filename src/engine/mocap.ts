import type { CharacterLayer, MocapClip } from '../types/studio';
import { clamp, lerp } from './animation';
import mocapClipsData from './mocapClips.json';

export interface MocapPoseSample {
  torsoDeg: number;
  headDeg: number;
  leftArmDeg: number;
  rightArmDeg: number;
  leftLegDeg: number;
  rightLegDeg: number;
  bobPx: number;
  swayPx: number;
}

export const NEUTRAL_MOCAP_POSE: MocapPoseSample = {
  torsoDeg: 0,
  headDeg: 0,
  leftArmDeg: 0,
  rightArmDeg: 0,
  leftLegDeg: 0,
  rightLegDeg: 0,
  bobPx: 0,
  swayPx: 0,
};

export const MOCAP_CATALOG: MocapClip[] = mocapClipsData as MocapClip[];

type Mat3 = [number, number, number, number, number, number, number, number, number];
type Vec3 = [number, number, number];

function matMul(a: Mat3, b: Mat3): Mat3 {
  return [
    a[0] * b[0] + a[1] * b[3] + a[2] * b[6],
    a[0] * b[1] + a[1] * b[4] + a[2] * b[7],
    a[0] * b[2] + a[1] * b[5] + a[2] * b[8],
    a[3] * b[0] + a[4] * b[3] + a[5] * b[6],
    a[3] * b[1] + a[4] * b[4] + a[5] * b[7],
    a[3] * b[2] + a[4] * b[5] + a[5] * b[8],
    a[6] * b[0] + a[7] * b[3] + a[8] * b[6],
    a[6] * b[1] + a[7] * b[4] + a[8] * b[7],
    a[6] * b[2] + a[7] * b[5] + a[8] * b[8],
  ];
}

function matVec(m: Mat3, v: Vec3): Vec3 {
  return [
    m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
    m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
    m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
  ];
}

function rotAxis(channel: string, deg: number): Mat3 {
  const rad = (deg * Math.PI) / 180;
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  if (channel === 'Xrotation') return [1, 0, 0, 0, c, -s, 0, s, c];
  if (channel === 'Yrotation') return [c, 0, s, 0, 1, 0, -s, 0, c];
  return [c, -s, 0, s, c, 0, 0, 0, 1];
}

interface ParsedJoint {
  name: string;
  parent: string | null;
  offset: Vec3;
  channels: string[];
  col: number;
}

/**
 * Parses a standard/Mocopi BVH motion-capture file and retargets its 3D FK skeleton
 * onto ToonCraft Studio's 2D character rig channels at a compact 12 FPS keyframe grid.
 */
export function parseBvhToMocapClip(bvhText: string, name = 'Custom BVH'): MocapClip {
  const lines = bvhText.split(/\r?\n/);
  const stack: string[] = [];
  const joints: ParsedJoint[] = [];
  const jointMap = new Map<string, ParsedJoint>();
  let colOffset = 0;
  let frameTime = 1 / 60;
  let motionStart = -1;

  for (let i = 0; i < lines.length; i++) {
    const s = lines[i].trim();
    if (!s) continue;
    if (s.startsWith('ROOT ') || s.startsWith('JOINT ')) {
      const jName = s.split(/\s+/)[1];
      const parent = stack.length > 0 ? stack[stack.length - 1] : null;
      const joint: ParsedJoint = {
        name: jName,
        parent: parent === '__END__' ? null : parent,
        offset: [0, 0, 0],
        channels: [],
        col: colOffset,
      };
      joints.push(joint);
      jointMap.set(jName, joint);
      stack.push(jName);
    } else if (s.startsWith('End Site')) {
      stack.push('__END__');
    } else if (s.startsWith('}')) {
      stack.pop();
    } else if (s.startsWith('OFFSET ') && stack.length > 0) {
      const cur = stack[stack.length - 1];
      const j = jointMap.get(cur);
      if (j) {
        const parts = s.split(/\s+/).slice(1, 4).map(Number);
        j.offset = [parts[0] || 0, parts[1] || 0, parts[2] || 0];
      }
    } else if (s.startsWith('CHANNELS ') && stack.length > 0) {
      const cur = stack[stack.length - 1];
      const j = jointMap.get(cur);
      if (j) {
        const parts = s.split(/\s+/);
        const count = parseInt(parts[1] ?? '0', 10);
        j.channels = parts.slice(2, 2 + count);
        j.col = colOffset;
        colOffset += count;
      }
    } else if (s.startsWith('Frame Time:')) {
      frameTime = parseFloat(s.split(':')[1]?.trim() || '0.016667') || 1 / 60;
      motionStart = i + 1;
      break;
    }
  }

  if (joints.length === 0 || motionStart < 0) {
    throw new Error('Invalid BVH file: missing HIERARCHY or MOTION frame data.');
  }

  const rawFrames: number[][] = [];
  for (let i = motionStart; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    const nums = line.split(/\s+/).map(Number);
    if (nums.length >= 6 && nums.every((n) => Number.isFinite(n))) {
      rawFrames.push(nums);
    }
  }
  if (rawFrames.length === 0) {
    throw new Error('Invalid BVH file: no motion frames found.');
  }

  const startIdx = rawFrames.length > 2 ? 1 : 0;
  const srcFps = 1 / Math.max(1e-4, frameTime);
  const step = Math.max(1, Math.round(srcFps / 12));
  const baked: number[][] = [];
  const baseY = rawFrames[0]?.[1] ?? 90;
  const baseX = rawFrames[startIdx]?.[0] ?? 0;

  const findJointVec = (mats: Map<string, Mat3>, candidates: string[]): Vec3 => {
    let sx = 0;
    let sy = 0;
    let sz = 0;
    for (const cName of candidates) {
      const j = jointMap.get(cName);
      if (!j) continue;
      const pMat = (j.parent && mats.get(j.parent)) || mats.get(j.name);
      if (!pMat) continue;
      const rv = matVec(pMat, j.offset);
      sx += rv[0];
      sy += rv[1];
      sz += rv[2];
    }
    return [sx, sy, sz];
  };

  for (let f = startIdx; f < rawFrames.length; f += step) {
    const vals = rawFrames[f];
    const mats = new Map<string, Mat3>();
    for (const j of joints) {
      let m: Mat3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
      for (let k = 0; k < j.channels.length; k++) {
        const ch = j.channels[k];
        if (ch === 'Xrotation' || ch === 'Yrotation' || ch === 'Zrotation') {
          m = matMul(m, rotAxis(ch, vals[j.col + k] ?? 0));
        }
      }
      const pMat = j.parent ? mats.get(j.parent) : undefined;
      mats.set(j.name, pMat ? matMul(pMat, m) : m);
    }

    const lArm = findJointVec(mats, ['l_low_arm', 'l_hand', 'LeftForeArm', 'LeftHand']);
    const rArm = findJointVec(mats, ['r_low_arm', 'r_hand', 'RightForeArm', 'RightHand']);
    const lLeg = findJointVec(mats, ['l_low_leg', 'l_foot', 'LeftLeg', 'LeftFoot']);
    const rLeg = findJointVec(mats, ['r_low_leg', 'r_foot', 'RightLeg', 'RightFoot']);
    const headV = findJointVec(mats, ['head', 'Head']);
    const torsoV = findJointVec(mats, ['torso_4', 'torso_6', 'torso_7', 'Spine1', 'Spine2']);

    const toDownDeg = (v: Vec3, limit: number) =>
      Math.abs(v[0]) + Math.abs(v[1]) > 1e-3
        ? Math.round(clamp((Math.atan2(v[0], -v[1]) * 180) / Math.PI, -limit, limit) * 10) / 10
        : 0;
    const toUpDeg = (v: Vec3, limit: number) =>
      Math.abs(v[0]) + Math.abs(v[1]) > 1e-3
        ? Math.round(
            clamp((Math.atan2(v[0], Math.max(1e-3, v[1])) * 180) / Math.PI, -limit, limit) * 10,
          ) / 10
        : 0;

    const bobPx = Math.round(clamp((baseY - (vals[1] ?? baseY)) * 0.9, -24, 24) * 10) / 10;
    const swayPx = Math.round(clamp(((vals[0] ?? baseX) - baseX) * 0.8, -28, 28) * 10) / 10;

    baked.push([
      toUpDeg(torsoV, 25),
      toUpDeg(headV, 35),
      toDownDeg(lArm, 165),
      toDownDeg(rArm, 165),
      toDownDeg(lLeg, 75),
      toDownDeg(rLeg, 75),
      bobPx,
      swayPx,
    ]);
  }

  const outFps = Math.round((srcFps / step) * 100) / 100;
  const duration = Math.round(Math.max(0.5, (baked.length - 1) / Math.max(1, outFps)) * 100) / 100;

  return {
    id: 'custom',
    name,
    category: 'custom',
    fps: outFps,
    duration,
    frames: baked,
  };
}

export function resolveCharacterMocapClip(layer: Pick<CharacterLayer, 'mocapClipId' | 'customMocapClip'>): MocapClip | null {
  if (!layer.mocapClipId || layer.mocapClipId === 'none') return null;
  if (layer.mocapClipId === 'custom' && layer.customMocapClip) {
    return layer.customMocapClip;
  }
  return MOCAP_CATALOG.find((c) => c.id === layer.mocapClipId) ?? null;
}

/**
 * Samples interpolated skeletal angles from a retargeted MocapClip at the given timestamp.
 * When `autoSyncAudio` is active, audio intensity boosts gesture cadence & expression cleanly.
 */
export function sampleMocapClip(
  clip: MocapClip,
  time: number,
  options?: { autoSyncAudio?: boolean; audioOpenness?: number },
): MocapPoseSample {
  if (!clip.frames || clip.frames.length === 0) return { ...NEUTRAL_MOCAP_POSE };
  const autoAudio = options?.autoSyncAudio ?? true;
  const amp = autoAudio ? clamp(options?.audioOpenness ?? 0, 0, 1) : 0;

  // Audio slightly boosts gesture liveliness while staying synced cleanly to playback time
  const effectiveDuration = Math.max(0.5, clip.duration || clip.frames.length / Math.max(1, clip.fps));
  const localT = ((time % effectiveDuration) + effectiveDuration) % effectiveDuration;
  const fPos = (localT / effectiveDuration) * Math.max(0, clip.frames.length - 1);
  const idx0 = Math.floor(fPos);
  const idx1 = Math.min(clip.frames.length - 1, idx0 + 1);
  const frac = fPos - idx0;

  const a = clip.frames[idx0];
  const b = clip.frames[idx1];
  const gestureBoost = 1 + amp * 0.22;

  return {
    torsoDeg: lerp(a[0] ?? 0, b[0] ?? 0, frac) * gestureBoost,
    headDeg: lerp(a[1] ?? 0, b[1] ?? 0, frac) * gestureBoost,
    leftArmDeg: clamp(lerp(a[2] ?? 0, b[2] ?? 0, frac) * gestureBoost, -165, 165),
    rightArmDeg: clamp(lerp(a[3] ?? 0, b[3] ?? 0, frac) * gestureBoost, -165, 165),
    leftLegDeg: lerp(a[4] ?? 0, b[4] ?? 0, frac),
    rightLegDeg: lerp(a[5] ?? 0, b[5] ?? 0, frac),
    bobPx: lerp(a[6] ?? 0, b[6] ?? 0, frac),
    swayPx: lerp(a[7] ?? 0, b[7] ?? 0, frac),
  };
}

/**
 * Computes final synchronized movement offsets combining active Mesh2Motion BVH clip
 * with automatic speech/audio-driven gesture & posture synchronization.
 */
export function computeAutoSyncMotion(
  time: number,
  isPlaying: boolean,
  audioOpenness: number,
  layer: Pick<CharacterLayer, 'mocapClipId' | 'customMocapClip' | 'autoSyncMotion'>,
): MocapPoseSample & { hasActiveMotion: boolean } {
  const autoSync = layer.autoSyncMotion ?? true;
  const clip = resolveCharacterMocapClip(layer);
  const amp = autoSync ? clamp(audioOpenness, 0, 1) : 0;

  if (clip) {
    const sample = sampleMocapClip(clip, isPlaying ? time : 0, {
      autoSyncAudio: autoSync,
      audioOpenness: amp,
    });
    return { ...sample, hasActiveMotion: true };
  }

  // Standalone Audio-Synced Dialogue Gestures when autoSyncMotion is active during speech playback
  if (isPlaying && autoSync && amp > 0.06) {
    const nod = Math.sin(time * 9.5) * (3 + amp * 9);
    const bodySway = Math.sin(time * 4.2) * (1.5 + amp * 4.5);
    const armBeatL = Math.sin(time * 7.5) * (8 + amp * 26) + amp * 12;
    const armBeatR = -Math.cos(time * 6.8) * (8 + amp * 28) - amp * 14;
    return {
      torsoDeg: bodySway,
      headDeg: nod,
      leftArmDeg: armBeatL,
      rightArmDeg: armBeatR,
      leftLegDeg: 0,
      rightLegDeg: 0,
      bobPx: -amp * 4 * Math.abs(Math.sin(time * 8)),
      swayPx: Math.sin(time * 3.1) * amp * 4,
      hasActiveMotion: true,
    };
  }

  return { ...NEUTRAL_MOCAP_POSE, hasActiveMotion: false };
}
