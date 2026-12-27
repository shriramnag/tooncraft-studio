import type { CharacterExpression, CharacterPose, HandGesturePose } from '../types/studio';

export interface OneTapActionPreset {
  id: 'idle' | 'walk' | 'run' | 'talk' | 'point' | 'namaste' | 'sit' | 'scared';
  label: string;
  hindiLabel: string;
  pose: CharacterPose;
  expression: CharacterExpression;
  handPose: HandGesturePose;
  animateTalk: boolean;
}

/**
 * 8 STPro-style one-tap animation presets mapped to ToonCraft's 12-bone rig.
 */
export const ONE_TAP_ACTION_PRESETS: OneTapActionPreset[] = [
  { id: 'idle', label: 'Idle', hindiLabel: 'खड़ा', pose: 'idle', expression: 'neutral', handPose: 'relaxed', animateTalk: false },
  { id: 'walk', label: 'Walk', hindiLabel: 'चलना', pose: 'walk', expression: 'happy', handPose: 'auto', animateTalk: false },
  { id: 'run', label: 'Run', hindiLabel: 'दौड़ना', pose: 'run', expression: 'surprised', handPose: 'auto', animateTalk: false },
  { id: 'talk', label: 'Talk', hindiLabel: 'बोलना', pose: 'talk', expression: 'talking', handPose: 'explaining', animateTalk: true },
  { id: 'point', label: 'Point', hindiLabel: 'इशारा', pose: 'talk', expression: 'talking', handPose: 'pointing', animateTalk: true },
  { id: 'namaste', label: 'Namaste', hindiLabel: 'नमस्ते', pose: 'namaste', expression: 'happy', handPose: 'namaste', animateTalk: false },
  { id: 'sit', label: 'Sit', hindiLabel: 'बैठना', pose: 'sit', expression: 'neutral', handPose: 'relaxed', animateTalk: false },
  { id: 'scared', label: 'Scared', hindiLabel: 'डर', pose: 'scared-shake', expression: 'scared', handPose: 'auto', animateTalk: false },
];
