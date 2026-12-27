import type { CameraKeyframePoint, WalkPathAB } from '../engine/cameraAndWalkPaths';
import type { CustomRigPart, RigJointSlot } from '../engine/customPartImporter';

export type AspectRatio = '16:9' | '9:16' | '1:1';

export type EasingMode = 'linear' | 'easeInOut' | 'cubicBezier';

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
  bezier?: [number, number, number, number];
}

export type CharacterExpression =
  | 'neutral'
  | 'happy'
  | 'talking'
  | 'surprised'
  | 'cool'
  | 'spooky'
  | 'scared'
  | 'angry'
  | 'sad';
export type CharacterPose =
  | 'idle'
  | 'talk'
  | 'wave'
  | 'walk'
  | 'run'
  | 'jump'
  | 'sit'
  | 'bending'
  | 'namaste'
  | 'scared-cower'
  | 'sleep'
  | 'haunt'
  | 'scared-shake'
  | 'plough'
  | 'dig'
  | 'drive-tractor'
  | 'tractor-plough'
  | 'drive-car'
  | 'harvest'
  | 'carry-pot';
export type InteractToolId =
  | 'none'
  | 'plough'
  | 'shovel'
  | 'pickaxe'
  | 'tractor'
  | 'tractor-plough'
  | 'car'
  | 'harvest'
  | 'carry-pot';
export type CharacterAngle = 'front' | 'three-quarter' | 'side' | 'back';
export type VisemeShape = 'rest' | 'A' | 'E' | 'I' | 'O' | 'U' | 'M';
export type CharacterHeadwear =
  | 'default'
  | 'pagdi-rajasthani'
  | 'pagdi-white'
  | 'gamcha'
  | 'constable-cap'
  | 'long-horror-hair'
  | 'bald'
  | 'spiky'
  | 'parted'
  | 'long-braid'
  | 'bun';
export type CharacterOutfit =
  | 'default'
  | 'kurta-dhoti'
  | 'sadri-kurta'
  | 'nehru-kurta'
  | 'villager-gamcha'
  | 'banyan-lungi'
  | 'constable-khaki'
  | 'chudail-horror'
  | 'kurta-pajama'
  | 'shirt-pant'
  | 'saree'
  | 'salwar-suit';
export type ActorEyeStyle = 'normal' | 'wide-scared' | 'angry-brows' | 'sad-droop' | 'glowing-ghost';
export type ActorFacialHair = 'none' | 'handlebar' | 'villager-stubble' | 'elder-beard';
export type EyeGazeDirection = 'auto' | 'left' | 'center' | 'right';
export type HandGesturePose =
  | 'auto'
  | 'explaining'
  | 'pointing'
  | 'namaste'
  | 'holding-prop'
  | 'relaxed';
export type HeadTurnDirection = 'left' | 'center' | 'right';
export type HeadNodMode = 'none' | 'yes' | 'no';
export type EyebrowRigStyle =
  | 'auto'
  | 'neutral'
  | 'angry-tilt'
  | 'scared-raise'
  | 'sad-curve'
  | 'happy-arch';
export type CharacterBodyBuild = 'slim' | 'average' | 'heavy' | 'child';

export interface HeadTurnKeyframe {
  id: string;
  time: number;
  turn: HeadTurnDirection;
  nod?: HeadNodMode;
}

export interface CharacterFacialFx {
  sweatDrop?: boolean;
  angryRedTint?: boolean;
  ghostMorph?: number; // 0 (Normal) .. 1 (Full Horror Chudail/Ghost)
}

export interface AngleKeyframe {
  id: string;
  time: number;
  angle: CharacterAngle;
}

export interface EmotionKeyframe {
  id: string;
  time: number;
  expression: CharacterExpression;
}

export interface ActionKeyframe {
  id: string;
  time: number;
  pose: CharacterPose;
}

export interface LayerMask {
  shape: 'none' | 'rect' | 'circle' | 'doorway';
  /** Normalized offset (-0.5..0.5) inside layer local bounds */
  x: number;
  y: number;
  /** Normalized mask size (0.1..2.0 relative to layer width/height) */
  width: number;
  height: number;
  invert?: boolean;
}

export type PerformanceProxyMode = 'fast-preview' | 'hd-1080p';

export interface CharacterRigOffsets {
  headAngle: number; // degrees (-45..45)
  leftArmAngle: number; // degrees (-140..140)
  rightArmAngle: number; // degrees (-140..140)
  pelvisY?: number; // vertical squat/crouch offset (-25..75) for IK foot-lock
  blink?: boolean;
  liveViseme?: VisemeShape;
}

export interface MocapClip {
  id: string;
  name: string;
  category: string;
  fps: number;
  duration: number;
  /** Compact frame rows: [torsoDeg, headDeg, leftArmDeg, rightArmDeg, leftLegDeg, rightLegDeg, bobPx, swayPx] */
  frames: number[][];
}

export type CharacterCategory =
  | 'men'
  | 'women'
  | 'animals'
  | 'birds'
  | 'horror'
  | 'mythology'
  | 'story';

export type CharacterPresetId =
  | 'sarpanch-elder'
  | 'gaon-kisan'
  | 'village-youth'
  | 'gaon-mahila'
  | 'gaon-bahu'
  | 'masterji-teacher'
  | 'shopkeeper-seth'
  | 'gaon-villager'
  | 'gaon-laborer'
  | 'gaon-constable'
  | 'gaon-elder'
  | 'tantrik-baba'
  | 'horror-chudail'
  | 'village-dog'
  | 'village-cat'
  | 'brahma'
  | 'vishnu'
  | 'shiva'
  | 'indra'
  | 'ganesh'
  | 'hanuman'
  | 'ram'
  | 'durga'
  | 'lakshmi'
  | 'zeus'
  | 'anubis';
export type PropPresetId =
  | 'tree'
  | 'palm-tree'
  | 'house'
  | 'sun'
  | 'cloud'
  | 'car'
  | 'tractor'
  | 'bicycle'
  | 'auto'
  | 'plough'
  | 'shovel'
  | 'pickaxe'
  | 'bird'
  | 'sparrow'
  | 'crow'
  | 'campfire'
  | 'mic'
  | 'book'
  | 'star'
  | 'scooter'
  | 'wooden-bench'
  | 'village-well'
  | 'bus-stop'
  | 'owl'
  | 'parrot'
  | 'pigeon';

export type HandPropId =
  | 'none'
  | 'mashal'
  | 'clay-matka'
  | 'green-mug'
  | 'axe-pickaxe'
  | 'lantern';

export interface HandPropAttachment {
  left?: HandPropId;
  right?: HandPropId;
}

export type SkeletalClipId =
  | 'idle'
  | 'walk'
  | 'run'
  | 'walk-with-talk'
  | 'walk-left-prop'
  | 'walk-right-prop'
  | 'walk-both-prop';

export interface SpriteSheetCrop {
  x: number;
  y: number;
  w: number;
  h: number;
  keyCheckerboard?: boolean;
}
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
  mask?: LayerMask;
  parallaxDepth?: number; // -1 (Far BG) .. 0 (Stage) .. +1 (Foreground)
  angle?: CharacterAngle;
  angleKeyframes?: AngleKeyframe[];
  walkPath?: WalkPathAB;
  baseTransform: LayerTransform;
  keyframes: Keyframe[];
}

export interface CharacterLayer extends BaseLayer {
  kind: 'character';
  presetId: CharacterPresetId;
  primaryColor: string;
  secondaryColor: string;
  skinColor?: string;
  eyeStyle?: ActorEyeStyle;
  eyeGaze?: EyeGazeDirection;
  eyebrowStyle?: EyebrowRigStyle;
  eyebrowLift?: number;
  facialFx?: CharacterFacialFx;
  headTurn?: HeadTurnDirection;
  headNodMode?: HeadNodMode;
  headTurnKeyframes?: HeadTurnKeyframe[];
  bodyBuild?: CharacterBodyBuild;
  elderly?: boolean;
  facialHair?: ActorFacialHair;
  glasses?: boolean;
  expression: CharacterExpression;
  emotionKeyframes?: EmotionKeyframe[];
  pose: CharacterPose;
  actionKeyframes?: ActionKeyframe[];
  handPose?: HandGesturePose;
  leftHandPose?: HandGesturePose;
  ikFootLock?: boolean;
  showRigGizmo?: boolean;
  selectedBoneId?: SkeletalBoneId | null;
  headwear?: CharacterHeadwear;
  outfit?: CharacterOutfit;
  interactTool?: InteractToolId;
  interactTint?: string;
  mocapClipId?: string | null;
  customMocapClip?: MocapClip | null;
  autoSyncMotion?: boolean;
  modularRig?: boolean;
  animateTalk: boolean;
  horrorReactive?: boolean;
  linkedAudioClipId?: string | null;
  rigOffsets?: CharacterRigOffsets;
  boneOverrides?: Partial<Record<SkeletalBoneId, number>>;
  handProps?: HandPropAttachment;
  skeletalClipId?: SkeletalClipId;
  customParts?: Partial<Record<RigJointSlot, CustomRigPart>>;
  customMouthPath?: string;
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

export type SpriteMotion = 'none' | 'bounce' | 'float';

export type PuppetJointKey =
  | 'neck'
  | 'leftShoulder'
  | 'rightShoulder'
  | 'leftElbow'
  | 'rightElbow'
  | 'leftHip'
  | 'rightHip'
  | 'leftKnee'
  | 'rightKnee';

export interface PuppetJointPoint {
  x: number; // normalized relative to layer width (-0.5..0.5)
  y: number; // normalized relative to layer height (-0.5..0.5)
}

export type SkeletalBoneId =
  | 'root'
  | 'pelvis'
  | 'lowerTorso'
  | 'upperTorso'
  | 'torso'
  | 'neck'
  | 'head'
  | 'leftUpperArm'
  | 'leftForearm'
  | 'leftHand'
  | 'rightUpperArm'
  | 'rightForearm'
  | 'rightHand'
  | 'leftThigh'
  | 'leftCalf'
  | 'leftFoot'
  | 'rightThigh'
  | 'rightCalf'
  | 'rightFoot';

export interface SkeletalBoneNode {
  id: SkeletalBoneId;
  parentId: SkeletalBoneId | null;
  /** Local offset from parent bone tail/joint in normalized layer coords */
  x: number;
  y: number;
  length: number;
  /** Default bind angle in degrees */
  rotation: number;
}

export interface SkeletalSlotTexture {
  boneId: SkeletalBoneId;
  src: string;
  /** Optional crop rect inside `src` if pulling parts from an HD cut-out atlas */
  crop?: SpriteSheetCrop;
  /** Texture draw rect relative to bone origin (pixels at reference scale 1) */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Lip-sync mouth sprite replacement URLs mapped per VisemeShape */
  mouthSprites?: Partial<Record<VisemeShape, string>>;
}

export interface SkeletalBoneKeyframe {
  id: string;
  time: number;
  bezier?: [number, number, number, number];
  boneRotations: Partial<Record<SkeletalBoneId, number>>;
}

export interface PuppetAutoRig {
  enabled: boolean;
  showGizmo: boolean;
  pose: 'idle' | 'walk' | 'wave' | 'scared' | 'talk';
  joints: Record<PuppetJointKey, PuppetJointPoint>;
  bones?: SkeletalBoneNode[];
  slots?: SkeletalSlotTexture[];
  boneOverrides?: Partial<Record<SkeletalBoneId, number>>;
  boneKeyframes?: SkeletalBoneKeyframe[];
  selectedBoneId?: SkeletalBoneId | null;
  animateTalk?: boolean;
  linkedAudioClipId?: string | null;
}

export interface ImageLayer extends BaseLayer {
  kind: 'image';
  src: string;
  naturalWidth: number;
  naturalHeight: number;
  spriteMotion?: SpriteMotion;
  categoryHint?: CharacterCategory | 'prop';
  autoRig?: PuppetAutoRig;
  spriteSheetCrop?: SpriteSheetCrop;
  handProps?: HandPropAttachment;
  skeletalClipId?: SkeletalClipId;
  customParts?: Partial<Record<RigJointSlot, CustomRigPart>>;
  customMouthPath?: string;
}

export type StudioLayer =
  | CharacterLayer
  | PropLayer
  | StickerLayer
  | TextLayer
  | ImageLayer;

export type BackgroundPresetId =
  | 'village-banyan-ref'
  | 'mud-houses-ref'
  | 'night-haveli'
  | 'gaon-chabutra-day'
  | 'gaon-chabutra-night'
  | 'village-huts'
  | 'village-courtyard'
  | 'village-well'
  | 'village-chaupal'
  | 'village-farming'
  | 'village-harvest'
  | 'village-market'
  | 'car-interior'
  | 'tractor-interior'
  | 'bus-interior'
  | 'haunted-mansion'
  | 'spooky-forest'
  | 'graveyard-fog'
  | 'kailash-peaks'
  | 'vaikuntha-lotus'
  | 'swarga-palace'
  | 'ram-ayodhya'
  | 'city-street'
  | 'jungle-river'
  | 'sunny-park'
  | 'night-city'
  | 'classroom'
  | 'sunset-desert'
  | 'studio-stage'
  | 'solid';

export type WeatherEffectId =
  | 'none'
  | 'rain'
  | 'snow'
  | 'petals'
  | 'fireflies'
  | 'haunted-fog'
  | 'divine-aura';

export type CameraMotionId =
  | 'static'
  | 'auto-context'
  | 'auto-dialog-focus'
  | 'vehicle-shake'
  | 'cinematic-pan'
  | 'slow-push'
  | 'handheld';

export type SceneLightingPreset = 'warm-day' | 'golden-sunset' | 'haunted-night';

export interface HorrorCameraFilters {
  darkVignette?: boolean;
  fogMist?: boolean;
  spookyNightTint?: boolean;
  fearShake?: boolean;
}

export interface SceneCamera {
  zoom: number; // 1 = fit, up to 2.5
  panX: number; // -0.5 .. 0.5 normalized
  panY: number; // -0.5 .. 0.5 normalized
  motion?: CameraMotionId;
  filters?: HorrorCameraFilters;
  cameraKeyframes?: CameraKeyframePoint[];
  shakeIntensity?: number; // 0 .. 1
  dofBlur?: number; // 0 .. 1
}

export interface SceneBackground {
  presetId: BackgroundPresetId;
  solidColor: string;
  customImageSrc?: string;
  parallaxStrength?: number; // 0 .. 2 (1 = normal)
}

export type LooperEffectId = 'none' | 'swaying-trees' | 'spinning-fan' | 'flying-birds';
export type VfxEffectId = 'none' | 'fire-flame' | 'magic-glow' | 'smoke-puff';
export type OverlayEffectId =
  | 'none'
  | 'horror-fog'
  | 'rain-streaks'
  | 'lightning-flash'
  | 'dark-vignette';
export type TransitionEffectId =
  | 'none'
  | 'fade'
  | 'wipe'
  | 'zoom-blur'
  | 'css-blur'
  | 'css-dissolve'
  | 'css-scale'
  | 'css-light';

export interface SceneStudioEffects {
  looper?: LooperEffectId;
  vfx?: VfxEffectId;
  overlay?: OverlayEffectId;
  transition?: TransitionEffectId;
}

export interface Scene {
  id: string;
  name: string;
  duration: number; // seconds
  background: SceneBackground;
  lighting?: SceneLightingPreset;
  weather?: WeatherEffectId;
  weatherStack?: WeatherEffectId[];
  vfxStack?: VfxEffectId[];
  camera?: SceneCamera;
  studioEffects?: SceneStudioEffects;
  layers: StudioLayer[];
}

export type AudioSourceKind = 'upload' | 'recording' | 'sfx';
export type AudioTrackRole = 'voice' | 'bgm' | 'sfx';

export interface AudioMixerState {
  voiceVol: number; // 0..1
  bgmVol: number; // 0..1
  sfxVol: number; // 0..1
  voiceMuted?: boolean;
  bgmMuted?: boolean;
  sfxMuted?: boolean;
  soloTrack?: AudioTrackRole | null;
}

export type ExportPresetId = '720p-fast' | '1080p-hd' | '4k-uhd';
export type ExportFormatId = 'mp4' | 'webm';
export type SfxPresetId =
  | 'pop'
  | 'whoosh'
  | 'chime'
  | 'boing'
  | 'evil-laugh'
  | 'creak'
  | 'thunder'
  | 'temple-bell'
  | 'shankh';

export interface AudioClip {
  id: string;
  name: string;
  sourceKind: AudioSourceKind;
  trackRole?: AudioTrackRole;
  sceneId: string | null; // null = global movie track
  startTime: number; // seconds from start of scene (or movie)
  duration: number;
  volume: number; // 0..1
  muted: boolean;
  dataUrl?: string;
  sfxPreset?: SfxPresetId;
  mouthEnvelope?: number[]; // 30fps normalized 0..1 amplitude envelope for auto lip-sync
  visemeEnvelope?: VisemeShape[]; // 30fps spectral viseme shapes (rest, A, E, I, O, U, M)
}

export interface StudioProject {
  id: string;
  title: string;
  aspectRatio: AspectRatio;
  fps: number;
  updatedAt: string;
  scenes: Scene[];
  audioClips: AudioClip[];
  audioMixer?: AudioMixerState;
}
