export type AspectRatio = '16:9' | '9:16' | '1:1';

export type EasingMode = 'linear' | 'easeInOut';

export interface LayerTransform {
  x: number;
  y: number;
  scale: number;
  rotation: number;
  opacity: number;
}

export interface Keyframe extends LayerTransform {
  id: string;
  time: number; // seconds relative to scene start
  easing: EasingMode;
}

export type CharacterExpression = 'happy' | 'talking' | 'surprised' | 'cool';
export type CharacterPose = 'idle' | 'wave' | 'walk' | 'jump';

export type CharacterPresetId = 'robo' | 'hero' | 'cat' | 'sage';
export type PropPresetId = 'tree' | 'house' | 'sun' | 'cloud' | 'car' | 'mic' | 'book' | 'star';
export type StickerPresetId = 'wow' | 'boom' | 'heart' | 'sparkle' | 'music' | 'bolt';
export type BubbleStyle = 'none' | 'speech' | 'thought' | 'shout';
export type TailDirection = 'bottom-left' | 'bottom-right' | 'top-left' | 'none';

export type LayerKind = 'character' | 'prop' | 'text' | 'sticker' | 'image';

interface BaseLayer {
  id: string;
  name: string;
  kind: LayerKind;
  visible: boolean;
  locked: boolean;
  flipX: boolean;
  baseTransform: LayerTransform;
  keyframes: Keyframe[];
}

export interface CharacterLayer extends BaseLayer {
  kind: 'character';
  presetId: CharacterPresetId;
  primaryColor: string;
  secondaryColor: string;
  expression: CharacterExpression;
  pose: CharacterPose;
  animateTalk: boolean;
}

export interface PropLayer extends BaseLayer {
  kind: 'prop';
  presetId: PropPresetId;
  tintColor: string;
}

export interface StickerLayer extends BaseLayer {
  kind: 'sticker';
  presetId: StickerPresetId;
  label: string;
  accentColor: string;
}

export interface TextLayer extends BaseLayer {
  kind: 'text';
  text: string;
  fontSize: number;
  fontFamily: string;
  textColor: string;
  bubbleStyle: BubbleStyle;
  bubbleColor: string;
  borderColor: string;
  tailDirection: TailDirection;
}

export interface ImageLayer extends BaseLayer {
  kind: 'image';
  src: string;
  naturalWidth: number;
  naturalHeight: number;
}

export type StudioLayer =
  | CharacterLayer
  | PropLayer
  | StickerLayer
  | TextLayer
  | ImageLayer;

export type BackgroundPresetId =
  | 'sunny-park'
  | 'night-city'
  | 'classroom'
  | 'sunset-desert'
  | 'studio-stage'
  | 'solid';

export interface SceneBackground {
  presetId: BackgroundPresetId;
  solidColor: string;
  customImageSrc?: string;
}

export interface Scene {
  id: string;
  name: string;
  duration: number; // seconds
  background: SceneBackground;
  layers: StudioLayer[];
}

export type AudioSourceKind = 'upload' | 'recording' | 'sfx';
export type SfxPresetId = 'pop' | 'whoosh' | 'chime' | 'boing';

export interface AudioClip {
  id: string;
  name: string;
  sourceKind: AudioSourceKind;
  sceneId: string | null; // null = global movie track
  startTime: number; // seconds from start of scene (or movie)
  duration: number;
  volume: number; // 0..1
  muted: boolean;
  dataUrl?: string;
  sfxPreset?: SfxPresetId;
}

export interface StudioProject {
  id: string;
  title: string;
  aspectRatio: AspectRatio;
  fps: number;
  updatedAt: string;
  scenes: Scene[];
  audioClips: AudioClip[];
}
