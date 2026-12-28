/**
 * Unified Lightweight 2D Character Runtime (Zero external bloat, 4GB RAM Android safe).
 * Combines the best concepts from:
 *  - iki (MIT): procedural idle blink, breathing & gentle head/hair sway
 *  - Bone-2D / rigby2d (MIT): damped spring physics & smooth rounded limb bend factors
 *  - CharaKit (MIT): deterministic multi-layer slot stacking order
 *  - avatar-builder (MIT): instant skin/hair/outfit tint palette tokens
 */
export type UnifiedCharacterSlot =
  | 'backHair'
  | 'leftLeg'
  | 'rightLeg'
  | 'shoes'
  | 'leftArm'
  | 'torso'
  | 'bottomCloth'
  | 'fullCloth'
  | 'head'
  | 'eyes'
  | 'mouth'
  | 'glasses'
  | 'hair'
  | 'pagdi'
  | 'rightArm'
  | 'watch'
  | 'prop';

/** Deterministic draw order (CharaKit-style slot stacking) */
export const UNIFIED_SLOT_DRAW_ORDER: UnifiedCharacterSlot[] = [
  'backHair',
  'leftLeg',
  'rightLeg',
  'shoes',
  'leftArm',
  'torso',
  'bottomCloth',
  'fullCloth',
  'head',
  'eyes',
  'mouth',
  'glasses',
  'hair',
  'pagdi',
  'rightArm',
  'watch',
  'prop',
];

export interface ProceduralLifeState {
  blinkAmount: number;     // 0 (open) .. 1 (closed)
  breathScaleY: number;    // ~0.99 .. 1.02
  headSwayDeg: number;     // gentle micro sway
  hairSpringDeg: number;   // damped follow-through lag
  torsoSpringY: number;    // subtle walk/run bounce
}

export function evaluateProceduralLife(
  timeSec: number,
  energy: 'idle' | 'walk' | 'run' | 'talk' | 'scared' = 'idle',
  seed = 0,
): ProceduralLifeState {
  const t = Math.max(0, timeSec) + seed * 1.37;

  // Periodic natural eye blink (~every 3.4s)
  const blinkCycle = t % 3.4;
  const blinkAmount =
    blinkCycle > 3.22 && blinkCycle < 3.38
      ? Math.sin(((blinkCycle - 3.22) / 0.16) * Math.PI)
      : 0;

  const breathRate = energy === 'run' ? 4.8 : energy === 'scared' ? 5.6 : energy === 'walk' ? 2.8 : 1.7;
  const breathAmp = energy === 'run' ? 0.028 : energy === 'scared' ? 0.024 : 0.015;
  const breathScaleY = 1 + Math.sin(t * breathRate) * breathAmp;

  const swayAmp = energy === 'talk' ? 3.2 : energy === 'scared' ? 4.5 : 1.4;
  const headSwayDeg = Math.sin(t * (energy === 'scared' ? 9.5 : 2.1)) * swayAmp;

  // Damped spring follow-through for hair / saree pallu / shawl
  const hairSpringDeg = Math.sin(t * (energy === 'run' ? 8.2 : 3.2) - 0.55) * (energy === 'run' ? 7.5 : 2.6);
  const torsoSpringY =
    energy === 'run'
      ? Math.abs(Math.sin(t * 9.0)) * -7
      : energy === 'walk'
        ? Math.abs(Math.sin(t * 5.2)) * -3.5
        : Math.sin(t * breathRate) * -1.2;

  return {
    blinkAmount: Math.max(0, Math.min(1, blinkAmount)),
    breathScaleY,
    headSwayDeg,
    hairSpringDeg,
    torsoSpringY,
  };
}

export interface UnifiedTintPalette {
  skin: string;
  hair: string;
  top: string;
  bottom: string;
  accent: string;
}

export const QUICK_TINT_PRESETS: Record<string, UnifiedTintPalette> = {
  villageFarmer: { skin: '#c68642', hair: '#1e293b', top: '#f8fafc', bottom: '#e2e8f0', accent: '#ea580c' },
  villageWoman: { skin: '#d1925c', hair: '#0f172a', top: '#eab308', bottom: '#dc2626', accent: '#facc15' },
  cityYouth: { skin: '#d99b66', hair: '#1e293b', top: '#0284c7', bottom: '#334155', accent: '#22d3ee' },
  horrorGhost: { skin: '#cbd5e1', hair: '#020617', top: '#334155', bottom: '#0f172a', accent: '#ef4444' },
};
