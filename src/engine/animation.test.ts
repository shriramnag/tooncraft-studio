import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluateWalkPath, interpolateCameraKeyframes } from './cameraAndWalkPaths';
import { EXTRA_STUDIO_ASSETS, OPEN_MONTAGE_TRANSITIONS } from './extraStudioUpgrades';
import { getMouthSvgPath } from './offlineLipSyncAnalyser';
import { resolveClipTrackRole, resolveEffectiveClipGain } from './audio';
import {
  computeDynamicCameraTransform,
  getCanvasDimensions,
  getProjectTotalDuration,
  interpolateLayerTransform,
  removeKeyframeAt,
  resolvePoseAtTime,
  resolveSceneAtGlobalTime,
  upsertKeyframe,
} from './animation';
import {
  analyzeSamplesForLipSync,
  computeEnvelopeFromSamples,
  LIPSYNC_FPS,
  sampleMouthOpenness,
  sampleMouthState,
} from './lipsync';
import { CHARACTER_ANIMATION_PRESETS } from '../components/AnimationsPanel';
import {
  computeAutoSyncMotion,
  MOCAP_CATALOG,
  parseBvhToMocapClip,
  sampleMocapClip,
} from './mocap';
import { evaluateReleaseUpdate, parseReleaseVersionCode } from './updater';
import {
  buildAudioWaveformBars,
  HAND_GESTURE_OPTIONS,
  resolveMouthPartKey,
} from './characterAssembler';
import {
  BACKGROUND_CATALOG,
  CAMERA_MOTION_OPTIONS,
  CC0_SPRITE_CATALOG,
  CHARACTER_CATALOG,
  CHARACTER_HEADWEAR_OPTIONS,
  CHARACTER_OUTFIT_OPTIONS,
  createCharacterLayer,
  createDefaultPuppetAutoRig,
  createEmptyScene,
  createImageLayer,
  createStarterProject,
  getPoseForProp,
  MODULAR_STORY_IDS,
  PROP_CATALOG,
  SCENE_LIGHTING_OPTIONS,
  SFX_CATALOG,
  toggleDayNightBackgroundPreset,
  TOONCRAFT_MODULAR_ASSET_BASE,
} from './library';
import { buildMasterHfPrompt, HF_PIPELINE_MODELS, runHuggingFacePipeline } from './hfPipeline';
import { getLayerLocalBounds, hitTestScene, renderSceneToCanvas } from './renderer';
import {
  computeToonCraftCharacterJoints,
  createDefaultHumanoidBoneTree,
  createToonCraft12BoneTree,
  cubicBezierEase,
  parseExternalCutOutPack,
  solveSkeletalPose,
  solveToonCraft12BoneCharacterPose,
  solveTwoBoneIK,
  TOONCRAFT_12_BONE_JOINTS,
} from './skeletalRig';
import { NEUTRAL_MOCAP_POSE } from './mocap';
import {
  HAND_PROP_OPTIONS,
  SKELETAL_ANIMATION_CLIPS,
  STUDIO_FOLDER_ITEMS,
  STUDIO_SUBFOLDERS,
} from './studioAssets';
import {
  applyLayerMaskClip,
  BODY_BUILD_OPTIONS,
  CHARACTER_ANGLE_OPTIONS,
  computeParallaxOffset,
  EYE_STYLE_OPTIONS,
  EYEBROW_RIG_OPTIONS,
  FACIAL_HAIR_OPTIONS,
  getAngleVisualParams,
  getExportDimensions1080p,
  getExportDimensionsForPreset,
  getProxyScaleForMode,
  HEAD_NOD_OPTIONS,
  HEAD_TURN_OPTIONS,
  MASK_SHAPE_OPTIONS,
  resolveAngleAtTime,
  resolveEmotionAtTime,
  resolveHeadTurnAtTime,
  SKIN_TONE_SWATCHES,
} from './studioPro';
import { parseProjectJson } from './storage';

describe('animation engine', () => {
  it('returns baseTransform when no keyframes exist', () => {
    const base = { x: 100, y: 200, scale: 1.5, rotation: 15, opacity: 0.8 };
    const result = interpolateLayerTransform({ baseTransform: base, keyframes: [] }, 2);
    expect(result).toEqual(base);
  });

  it('interpolates linearly between two keyframes', () => {
    const result = interpolateLayerTransform(
      {
        baseTransform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 },
        keyframes: [
          { id: 'k1', time: 0, x: 100, y: 200, scale: 1, rotation: 0, opacity: 0, easing: 'linear' },
          { id: 'k2', time: 2, x: 300, y: 400, scale: 2, rotation: 90, opacity: 1, easing: 'linear' },
        ],
      },
      1,
    );
    expect(result).toEqual({
      x: 200,
      y: 300,
      scale: 1.5,
      rotation: 45,
      opacity: 0.5,
    });
  });

  it('upserts nearby keyframe and removes by id', () => {
    const initial = [
      { id: 'k1', time: 1.0, x: 10, y: 20, scale: 1, rotation: 0, opacity: 1, easing: 'linear' as const },
    ];
    const updated = upsertKeyframe(initial, {
      id: 'k-new',
      time: 1.02,
      x: 50,
      y: 60,
      scale: 1.2,
      rotation: 10,
      opacity: 0.9,
      easing: 'easeInOut',
    });
    expect(updated).toHaveLength(1);
    expect(updated[0].id).toBe('k1');
    expect(updated[0].x).toBe(50);

    const added = upsertKeyframe(updated, {
      id: 'k2',
      time: 2.5,
      x: 80,
      y: 90,
      scale: 1,
      rotation: 0,
      opacity: 1,
      easing: 'linear',
    });
    expect(added).toHaveLength(2);
    expect(removeKeyframeAt(added, 'k1')).toHaveLength(1);
  });

  it('resolves global time across multiple scenes', () => {
    const s1 = { ...createEmptyScene(1), duration: 3 };
    const s2 = { ...createEmptyScene(2), duration: 5 };
    expect(getProjectTotalDuration([s1, s2])).toBe(8);

    const atStart = resolveSceneAtGlobalTime([s1, s2], 1.5);
    expect(atStart?.sceneIndex).toBe(0);
    expect(atStart?.localTime).toBe(1.5);

    const atSecond = resolveSceneAtGlobalTime([s1, s2], 4.25);
    expect(atSecond?.sceneIndex).toBe(1);
    expect(atSecond?.localTime).toBeCloseTo(1.25);
  });

  it('returns standard dimensions for aspect ratios', () => {
    expect(getCanvasDimensions('16:9')).toEqual({ width: 1280, height: 720 });
    expect(getCanvasDimensions('9:16')).toEqual({ width: 720, height: 1280 });
    expect(getCanvasDimensions('1:1')).toEqual({ width: 1080, height: 1080 });
  });

  it('validates exported project JSON roundtrip', () => {
    const starter = createStarterProject();
    const roundtripped = parseProjectJson(JSON.stringify(starter));
    expect(roundtripped.title).toBe(starter.title);
    expect(roundtripped.scenes.length).toBeGreaterThan(0);

    expect(() => parseProjectJson('{"title":"bad"}')).toThrow();
  });

  it('extracts audio lip-sync amplitude envelope and samples openness at scene timestamps', () => {
    const sampleRate = 3000;
    const totalSamples = sampleRate * 1; // 1 second -> 30 frames at 30fps
    const pcm = new Float32Array(totalSamples);
    // Silence in first 0.5s, loud speech sine wave in second 0.5s
    for (let i = totalSamples / 2; i < totalSamples; i++) {
      pcm[i] = Math.sin((i / sampleRate) * 2 * Math.PI * 220) * 0.8;
    }

    const analysis = analyzeSamplesForLipSync(pcm, sampleRate, LIPSYNC_FPS);
    const envelope = computeEnvelopeFromSamples(pcm, sampleRate, LIPSYNC_FPS);
    expect(envelope).toHaveLength(LIPSYNC_FPS);
    expect(analysis.visemeEnvelope).toHaveLength(LIPSYNC_FPS);
    expect(analysis.visemeEnvelope[2]).toBe('rest');
    expect(analysis.visemeEnvelope[20]).not.toBe('rest');
    expect(envelope[2]).toBe(0);
    expect(envelope[20]).toBeGreaterThan(0.5);

    const clips = [
      {
        id: 'vo-1',
        name: 'Voiceover 1',
        sourceKind: 'recording' as const,
        sceneId: 'scene-1',
        startTime: 0,
        duration: 1,
        volume: 1,
        muted: false,
        mouthEnvelope: envelope,
        visemeEnvelope: analysis.visemeEnvelope,
      },
    ];

    expect(sampleMouthOpenness(clips, 'scene-1', 0.1, 0, 'auto')).toBe(0);
    expect(sampleMouthOpenness(clips, 'scene-1', 0.7, 0, 'auto')).toBeGreaterThan(0.5);
    expect(sampleMouthState(clips, 'scene-1', 0.7, 0, 'auto')?.viseme).not.toBe('rest');
    expect(sampleMouthOpenness(clips, 'scene-1', 0.7, 0, 'none')).toBeNull();
  });

  it('includes tall 3/4 Indian characters, animals, birds, and village backgrounds while removing old doodle presets', () => {
    expect(CHARACTER_CATALOG.some((c) => c.category === 'men' && c.id === 'sarpanch-elder')).toBe(true);
    expect(CHARACTER_CATALOG.some((c) => c.category === 'men' && c.id === 'gaon-kisan')).toBe(true);
    expect(CHARACTER_CATALOG.some((c) => c.category === 'men' && c.id === 'village-youth')).toBe(true);
    expect(CHARACTER_CATALOG.some((c) => c.category === 'women' && c.id === 'gaon-mahila')).toBe(true);
    expect(CHARACTER_CATALOG.some((c) => c.category === 'men' && c.id === 'masterji-teacher')).toBe(true);
    expect(CHARACTER_CATALOG.some((c) => c.category === 'men' && c.id === 'shopkeeper-seth')).toBe(true);
    expect(CHARACTER_CATALOG.some((c) => c.category === 'horror' && c.id === 'horror-chudail')).toBe(true);
    expect(CHARACTER_CATALOG.some((c) => c.category === 'animals' && c.id === 'village-dog')).toBe(true);

    // Ensure old big-head doodle presets are completely removed
    ['youth', 'kisan', 'hero', 'sage', 'robo', 'meera', 'sita', 'dadi', 'ghost', 'zombie', 'witch', 'skeleton'].forEach(
      (legacyId) => {
        expect(CHARACTER_CATALOG.some((c) => (c.id as string) === legacyId)).toBe(false);
      },
    );
    expect(CC0_SPRITE_CATALOG.some((s) => s.id.includes('male-person') || s.id.includes('zombie'))).toBe(false);

    expect(PROP_CATALOG.some((p) => p.category === 'birds' && p.id === 'sparrow')).toBe(true);
    expect(PROP_CATALOG.some((p) => p.category === 'birds' && p.id === 'crow')).toBe(true);
    expect(CC0_SPRITE_CATALOG.some((s) => s.category === 'animals')).toBe(true);
    expect(CC0_SPRITE_CATALOG.some((s) => s.category === 'birds')).toBe(true);
    expect(BACKGROUND_CATALOG.some((b) => b.id === 'village-huts')).toBe(true);
    expect(BACKGROUND_CATALOG.some((b) => b.id === 'village-courtyard')).toBe(true);
    expect(BACKGROUND_CATALOG.some((b) => b.id === 'village-well')).toBe(true);
  });

  it('provides 1-click animation presets including walking, running, talk gestures, idle, and horror haunt', () => {
    const ids = CHARACTER_ANIMATION_PRESETS.map((p) => p.id);
    expect(ids).toEqual(
      expect.arrayContaining(['walk', 'run', 'talk', 'wave', 'jump', 'sleep', 'sit', 'haunt', 'idle']),
    );
    const talk = CHARACTER_ANIMATION_PRESETS.find((p) => p.id === 'talk');
    expect(talk?.pose).toBe('talk');
    expect(talk?.animateTalk).toBe(true);
    const sleep = CHARACTER_ANIMATION_PRESETS.find((p) => p.id === 'sleep');
    expect(sleep?.pose).toBe('sleep');
    expect(sleep?.animateTalk).toBe(false);
    const haunt = CHARACTER_ANIMATION_PRESETS.find((p) => p.id === 'haunt');
    expect(haunt?.pose).toBe('haunt');
    expect(haunt?.expression).toBe('spooky');
    expect(haunt?.horrorReactive).toBe(true);
  });

  it('includes tall 1:6.5 Horror Chudail character and Horror backgrounds', () => {
    expect(CHARACTER_CATALOG.some((c) => c.category === 'horror' && c.id === 'horror-chudail')).toBe(true);
    expect(BACKGROUND_CATALOG.some((b) => b.category === 'horror' && b.id === 'haunted-mansion')).toBe(true);
  });

  it('includes dedicated Mythology characters (Indian & diverse) compatible with lip-sync and hand tracking', () => {
    const requiredIds = [
      'brahma',
      'vishnu',
      'shiva',
      'indra',
      'ganesh',
      'hanuman',
      'ram',
      'durga',
      'lakshmi',
      'zeus',
      'anubis',
    ];
    for (const id of requiredIds) {
      const item = CHARACTER_CATALOG.find((c) => c.category === 'mythology' && c.id === id);
      expect(item).toBeDefined();
      const layer = createCharacterLayer(item!);
      expect(layer.animateTalk).toBe(true);
      expect(layer.linkedAudioClipId).toBe('auto');
      layer.rigOffsets = { leftArmAngle: -45, rightArmAngle: 60, headAngle: 12, liveViseme: 'A' };
      expect(layer.rigOffsets.leftArmAngle).toBe(-45);
      expect(layer.rigOffsets.liveViseme).toBe('A');
    }

    expect(BACKGROUND_CATALOG.some((b) => b.category === 'mythology' && b.id === 'kailash-peaks')).toBe(true);
    expect(BACKGROUND_CATALOG.some((b) => b.category === 'mythology' && b.id === 'vaikuntha-lotus')).toBe(true);
    expect(BACKGROUND_CATALOG.some((b) => b.category === 'mythology' && b.id === 'swarga-palace')).toBe(true);
    expect(BACKGROUND_CATALOG.some((b) => b.category === 'mythology' && b.id === 'ram-ayodhya')).toBe(true);
    expect(SFX_CATALOG.some((s) => s.id === 'temple-bell')).toBe(true);
    expect(SFX_CATALOG.some((s) => s.id === 'shankh')).toBe(true);
  });

  it('includes village farming vehicles/tools, character customization (pagdi/hair/bald/clothing), and farming scenes', () => {
    ['tractor', 'plough', 'shovel', 'pickaxe', 'car'].forEach((propId) => {
      expect(PROP_CATALOG.some((p) => p.category === 'props' && p.id === propId)).toBe(true);
    });

    ['village-farming', 'village-harvest', 'village-market'].forEach((bgId) => {
      expect(BACKGROUND_CATALOG.some((b) => b.category === 'village' && b.id === bgId)).toBe(true);
    });

    const hwIds = CHARACTER_HEADWEAR_OPTIONS.map((o) => o.id);
    expect(hwIds).toEqual(expect.arrayContaining(['pagdi-rajasthani', 'pagdi-white', 'gamcha', 'bald', 'spiky']));
    const outfitIds = CHARACTER_OUTFIT_OPTIONS.map((o) => o.id);
    expect(outfitIds).toEqual(expect.arrayContaining(['kurta-dhoti', 'kurta-pajama', 'shirt-pant', 'saree', 'salwar-suit']));

    const layer = createCharacterLayer(CHARACTER_CATALOG[0]);
    expect(layer.headwear).toBe('default');
    expect(layer.outfit).toBe('default');
    expect(layer.interactTool).toBe('none');
    layer.headwear = 'pagdi-rajasthani';
    layer.outfit = 'kurta-dhoti';
    expect(layer.headwear).toBe('pagdi-rajasthani');
    expect(layer.outfit).toBe('kurta-dhoti');
  });

  it('supports village animations interacting with plough, tractor, car, shovel, and pickaxe', () => {
    const presetIds = CHARACTER_ANIMATION_PRESETS.map((p) => p.id);
    expect(presetIds).toEqual(
      expect.arrayContaining([
        'plough',
        'dig',
        'drive-tractor',
        'tractor-plough',
        'drive-car',
        'harvest',
        'carry-pot',
      ]),
    );
    expect(getPoseForProp('plough')).toEqual({ pose: 'plough', tool: 'plough' });
    expect(getPoseForProp('shovel')).toEqual({ pose: 'dig', tool: 'shovel' });
    expect(getPoseForProp('pickaxe')).toEqual({ pose: 'dig', tool: 'pickaxe' });
    expect(getPoseForProp('tractor')).toEqual({ pose: 'drive-tractor', tool: 'tractor' });
    expect(getPoseForProp('car')).toEqual({ pose: 'drive-car', tool: 'car' });
    expect(getPoseForProp('tree')).toBeNull();
  });

  it('provides vehicle interior scenes and contextual dynamic camera movements', () => {
    ['car-interior', 'tractor-interior', 'bus-interior'].forEach((bgId) => {
      expect(BACKGROUND_CATALOG.some((b) => b.category === 'interior' && b.id === bgId)).toBe(true);
    });
    expect(CAMERA_MOTION_OPTIONS.some((m) => m.id === 'vehicle-shake')).toBe(true);

    const interiorScene = createEmptyScene(2);
    interiorScene.background.presetId = 'car-interior';

    const pausedCam = computeDynamicCameraTransform(interiorScene, 1.2, false);
    expect(pausedCam.resolvedMotion).toBe('vehicle-shake');
    expect(pausedCam.panX).toBe(0);

    const playingCam = computeDynamicCameraTransform(interiorScene, 1.2, true);
    expect(playingCam.resolvedMotion).toBe('vehicle-shake');
    expect(playingCam.zoom).toBeGreaterThan(1);
    expect(playingCam.panX).not.toBe(0);
    expect(playingCam.tiltRad).not.toBe(0);
  });

  it('integrates BVH mocap retargeting clips and auto-syncs character movement', () => {
    expect(MOCAP_CATALOG.length).toBe(15);
    const cheer = MOCAP_CATALOG.find((c) => c.id === 'cheering');
    expect(cheer).toBeDefined();
    expect(cheer!.frames.length).toBeGreaterThan(20);

    const calm = sampleMocapClip(cheer!, 5.0, { autoSyncAudio: true, audioOpenness: 0 });
    const loud = sampleMocapClip(cheer!, 5.0, { autoSyncAudio: true, audioOpenness: 0.9 });
    expect(Math.abs(loud.leftArmDeg)).toBeGreaterThanOrEqual(Math.abs(calm.leftArmDeg));

    // Runtime BVH parser retargets skeleton FK frames onto 2D character joints
    const sampleBvh = [
      'HIERARCHY',
      'ROOT root',
      '{',
      '  OFFSET 0 90 0',
      '  CHANNELS 6 Xposition Yposition Zposition Zrotation Xrotation Yrotation',
      '  JOINT l_up_arm',
      '  {',
      '    OFFSET 15 0 0',
      '    CHANNELS 3 Zrotation Xrotation Yrotation',
      '    JOINT l_low_arm',
      '    {',
      '      OFFSET 25 0 0',
      '      CHANNELS 3 Zrotation Xrotation Yrotation',
      '      End Site',
      '      {',
      '        OFFSET 1 0 0',
      '      }',
      '    }',
      '  }',
      '}',
      'MOTION',
      'Frames: 3',
      'Frame Time: 0.083333',
      '0 90 0 0 0 0 0 0 0 0 0 0',
      '1 91 0 0 0 0 45 0 0 0 0 0',
      '2 92 0 0 0 0 70 0 0 0 0 0',
    ].join('\n');
    const customClip = parseBvhToMocapClip(sampleBvh, 'Test Wave');
    expect(customClip.frames.length).toBeGreaterThanOrEqual(2);
    expect(customClip.name).toBe('Test Wave');

    const charLayer = createCharacterLayer(CHARACTER_CATALOG[0]);
    expect(charLayer.autoSyncMotion).toBe(true);
    const synced = computeAutoSyncMotion(1.0, true, 0.85, charLayer);
    expect(synced.hasActiveMotion).toBe(true);
    expect(Math.abs(synced.headDeg) + Math.abs(synced.leftArmDeg)).toBeGreaterThan(0);
  });

  it('provides ToonCraft Studio 1:6.5 3/4 Indian Character Library, 12-bone rig, and Horror Camera Filters', () => {
    expect(TOONCRAFT_MODULAR_ASSET_BASE).toBe('/assets/tooncraft_studio/characters');
    const requiredCoreIds = [
      'sarpanch-elder',
      'gaon-kisan',
      'village-youth',
      'gaon-mahila',
      'masterji-teacher',
      'shopkeeper-seth',
      'horror-chudail',
    ];
    requiredCoreIds.forEach((id) => {
      expect(MODULAR_STORY_IDS.has(id)).toBe(true);
      const item = CHARACTER_CATALOG.find((c) => c.id === id);
      expect(item).toBeDefined();
      const layer = createCharacterLayer(item!);
      expect(layer.modularRig).toBe(true);
      const bounds = getLayerLocalBounds(null, layer);
      expect(bounds).toEqual({ width: 150, height: 390 });
    });

    expect(TOONCRAFT_12_BONE_JOINTS).toEqual([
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
    ]);
    const tree12 = createToonCraft12BoneTree();
    expect(tree12.some((b) => b.id === 'lowerTorso')).toBe(true);
    expect(tree12.some((b) => b.id === 'upperTorso')).toBe(true);

    const sarpanch = createCharacterLayer(
      CHARACTER_CATALOG.find((c) => c.id === 'sarpanch-elder')!,
    );
    sarpanch.pose = 'walk';
    const walkPose = solveToonCraft12BoneCharacterPose(
      sarpanch,
      0.22,
      true,
      null,
      { ...NEUTRAL_MOCAP_POSE, hasActiveMotion: false },
      'neutral',
    );
    expect(Math.abs(walkPose.leftThighDeg - walkPose.rightThighDeg)).toBeGreaterThan(5);
    expect(walkPose.leftCalfDeg).toBeGreaterThanOrEqual(0);
    expect(walkPose.rightCalfDeg).toBeGreaterThanOrEqual(0);

    sarpanch.pose = 'talk';
    const talkPose = solveToonCraft12BoneCharacterPose(
      sarpanch,
      0.5,
      true,
      { openness: 0.7, viseme: 'A' },
      { ...NEUTRAL_MOCAP_POSE, hasActiveMotion: false },
      'talking',
    );
    expect(talkPose.isTalkingGesture).toBe(true);
    expect(talkPose.rightForearmDeg).toBeLessThan(-20);

    const catalogPath = join(
      process.cwd(),
      'public/assets/tooncraft_studio/characters/characters_catalog.json',
    );
    expect(existsSync(catalogPath)).toBe(true);
    const catalog = JSON.parse(readFileSync(catalogPath, 'utf-8'));
    expect(catalog.brand).toBe('ToonCraft Studio');
    expect(catalog.proportionRatio).toBe('1:6.5');
    const mouthIds = catalog.mouths.map((m: { id: string }) => m.id);
    expect(mouthIds).toEqual(
      expect.arrayContaining(['A', 'E', 'I', 'O', 'U', 'Neutral', 'Scared', 'Angry', 'Sad']),
    );

    const horrorScene = createEmptyScene(3);
    horrorScene.camera = {
      zoom: 1,
      panX: 0,
      panY: 0,
      motion: 'static',
      filters: { darkVignette: true, fogMist: true, spookyNightTint: true, fearShake: true },
    };
    const camFrame = computeDynamicCameraTransform(horrorScene, 0.45, true);
    expect(camFrame.zoom).toBeGreaterThan(1);
    expect(camFrame.tiltRad).not.toBe(0);
  });

  it('detects newer GitHub APK releases for 1-click auto-update', () => {
    expect(parseReleaseVersionCode('v1.0.14', 'Version Code: 14')).toBe(14);
    expect(parseReleaseVersionCode('v1.0.9', '')).toBe(9);

    const check = evaluateReleaseUpdate(
      {
        tag_name: 'v1.0.14',
        name: 'ToonCraft Studio v1.0.14',
        body: 'Version Code: 14',
        html_url: 'https://github.com/shriramnag/tooncraft-studio/releases/tag/v1.0.14',
        assets: [
          {
            name: 'ToonCraftStudio-v1.0.14.apk',
            browser_download_url: 'https://github.com/shriramnag/tooncraft-studio/releases/download/v1.0.14/ToonCraftStudio-v1.0.14.apk',
            size: 6700000,
          },
        ],
      },
      { versionCode: 10, versionName: '1.0.10', isNativeAndroid: true },
    );

    expect(check.hasUpdate).toBe(true);
    expect(check.remoteVersionCode).toBe(14);
    expect(check.apkUrl).toContain('ToonCraftStudio-v1.0.14.apk');
  });

  it('includes high-detail 1:6.5 3/4 Indian SVG templates, Day/Haunted Night scenes, and Image Auto-Rig joints', () => {
    ['sarpanch-elder', 'gaon-kisan', 'village-youth', 'gaon-mahila', 'masterji-teacher', 'shopkeeper-seth', 'horror-chudail', 'gaon-constable', 'village-dog'].forEach((id) => {
      expect(MODULAR_STORY_IDS.has(id)).toBe(true);
      expect(CHARACTER_CATALOG.some((c) => c.id === id)).toBe(true);
    });

    [
      'public/assets/tooncraft_studio/characters/humans/sarpanch_elder.svg',
      'public/assets/tooncraft_studio/characters/humans/gaon_kisan.svg',
      'public/assets/tooncraft_studio/characters/humans/village_youth.svg',
      'public/assets/tooncraft_studio/characters/humans/gaon_mahila.svg',
      'public/assets/tooncraft_studio/characters/humans/masterji_teacher.svg',
      'public/assets/tooncraft_studio/characters/humans/shopkeeper_seth.svg',
      'public/assets/tooncraft_studio/characters/creatures/horror_chudail.svg',
      'public/assets/tooncraft_studio/characters/humans/gaon_constable.svg',
      'public/assets/tooncraft_studio/characters/animals/village_dog.svg',
      'public/assets/tooncraft_studio/scenes/gaon_chabutra_day.svg',
      'public/assets/tooncraft_studio/scenes/gaon_chabutra_night.svg',
      'public/assets/tooncraft_studio/scenes/scenes_catalog.json',
    ].forEach((rel) => {
      const full = join(process.cwd(), rel);
      expect(existsSync(full)).toBe(true);
      const raw = readFileSync(full, 'utf-8');
      expect(raw.length).toBeGreaterThan(200);
      expect(raw.toLowerCase()).not.toContain('cinecode');
      expect(raw.toLowerCase()).not.toContain('ubik23');
      expect(raw.toLowerCase()).not.toContain('pablostanley');
      expect(raw.toLowerCase()).not.toContain('jellypod');
    });

    // Verify modular bone groups exist inside 3/4 character SVGs
    const sarpanchSvg = readFileSync(
      join(process.cwd(), 'public/assets/tooncraft_studio/characters/humans/sarpanch_elder.svg'),
      'utf-8',
    );
    expect(sarpanchSvg).toContain('data-proportion="1:6.5"');
    ['pelvis', 'lower_torso', 'upper_torso', 'neck', 'head', 'left_upper_arm', 'right_forearm', 'left_thigh', 'right_calf'].forEach(
      (boneGroup) => {
        expect(sarpanchSvg).toContain(`id="${boneGroup}"`);
      },
    );

    expect(BACKGROUND_CATALOG.some((b) => b.id === 'gaon-chabutra-day')).toBe(true);
    expect(BACKGROUND_CATALOG.some((b) => b.id === 'gaon-chabutra-night')).toBe(true);
    expect(toggleDayNightBackgroundPreset('gaon-chabutra-day')).toBe('gaon-chabutra-night');
    expect(toggleDayNightBackgroundPreset('gaon-chabutra-night')).toBe('gaon-chabutra-day');

    const rig = createDefaultPuppetAutoRig();
    expect(Object.keys(rig.joints)).toEqual([
      'neck',
      'leftShoulder',
      'rightShoulder',
      'leftElbow',
      'rightElbow',
      'leftHip',
      'rightHip',
      'leftKnee',
      'rightKnee',
    ]);

    const imgLayer = createImageLayer(
      'Custom Kisan (Auto-Rig)',
      'data:image/png;base64,iVBORw0KGgo=',
      260,
      360,
      640,
      360,
      'none',
      'story',
      rig,
    );
    const scene = createEmptyScene(4);
    scene.layers = [imgLayer];
    // Bounds for 260x360 image fit 280 -> torso(-0.18) + neck(-0.24) tail matches (640, 360 - 0.24*280)
    const hit = hitTestScene(null, scene, 640, 360 - 0.24 * 280, 0, imgLayer.id, 1280, 720);
    expect(hit.type).toBe('bone-rotate');
    if (hit.type === 'bone-rotate') {
      expect(hit.boneId).toBe('neck');
    }
  });

  it('supports hierarchical 17-bone FK solver, Cubic Bezier keyframes, and external DragonBones cut-out packs', () => {
    const bones = createDefaultHumanoidBoneTree();
    expect(bones).toHaveLength(17);
    expect(cubicBezierEase(0)).toBe(0);
    expect(cubicBezierEase(1)).toBe(1);
    expect(cubicBezierEase(0.5)).toBeCloseTo(0.5, 2);

    const rig = createDefaultPuppetAutoRig();
    rig.boneKeyframes = [
      { id: 'k1', time: 0, bezier: [0.42, 0, 0.58, 1], boneRotations: { rightForearm: 0 } },
      { id: 'k2', time: 1, bezier: [0.42, 0, 0.58, 1], boneRotations: { rightForearm: 90 } },
    ];
    const midPose = solveSkeletalPose(rig, 0.5, false, 280);
    const forearm = midPose.get('rightForearm');
    expect(forearm).toBeDefined();
    expect(forearm!.deltaDeg).toBeCloseTo(45, 0);

    // Rotating parent torso propagates world angle to child head
    const baseHead = solveSkeletalPose(createDefaultPuppetAutoRig(), 0, false, 280).get('head')!;
    const tiltedRig = createDefaultPuppetAutoRig();
    tiltedRig.boneOverrides = { torso: 30 };
    const tiltedHead = solveSkeletalPose(tiltedRig, 0, false, 280).get('head')!;
    expect(tiltedHead.worldAngleRad - baseHead.worldAngleRad).toBeCloseTo((30 * Math.PI) / 180, 4);

    // DragonBones JSON + multi-part PNG mouth sprite importer
    const dbJson = JSON.stringify({
      armature: [
        {
          name: 'Inspector HD CutOut',
          bone: [
            { name: 'root' },
            { name: 'torso', parent: 'root', length: 120, transform: { skX: -90 } },
            { name: 'head', parent: 'torso', length: 90 },
          ],
        },
      ],
    });
    const pack = parseExternalCutOutPack(dbJson, [
      { name: 'head.png', src: 'data:image/png;base64,AAA', width: 200, height: 200 },
      { name: 'torso.png', src: 'data:image/png;base64,BBB', width: 200, height: 260 },
      { name: 'mouth_A.png', src: 'data:image/png;base64,CCC', width: 64, height: 48 },
      { name: 'mouth_O.png', src: 'data:image/png;base64,DDD', width: 64, height: 48 },
    ]);
    expect(pack.name).toBe('Inspector HD CutOut');
    expect(pack.slots.some((s) => s.boneId === 'torso')).toBe(true);
    const headSlot = pack.slots.find((s) => s.boneId === 'head');
    expect(headSlot?.mouthSprites?.A).toBe('data:image/png;base64,CCC');
    expect(headSlot?.mouthSprites?.O).toBe('data:image/png;base64,DDD');
  });

  it('builds ToonCraft Studio folder architecture, 1:6.5 Indian characters, and 12-bone rig JSON', () => {
    expect(STUDIO_SUBFOLDERS.Characters).toEqual(['Humans', 'Animals', 'Birds', 'Creatures', 'Vehicles']);
    expect(STUDIO_SUBFOLDERS.Library).toEqual([
      'Backgrounds',
      'Objects',
      'Loopers',
      'VFX',
      'Overlays',
      'Transitions',
    ]);
    expect(STUDIO_SUBFOLDERS.Props).toEqual(['Hand Props']);

    const studioCatalogPath = join(process.cwd(), 'public/assets/tooncraft_studio/studio_catalog.json');
    expect(existsSync(studioCatalogPath)).toBe(true);
    const catalog = JSON.parse(readFileSync(studioCatalogPath, 'utf-8'));
    expect(catalog.brand).toBe('ToonCraft Studio');
    expect(catalog.root).toBe('/assets/tooncraft_studio');
    expect(existsSync(join(process.cwd(), 'public/assets/tooncraft_studio/characters/tooncraft_12bone_rig.json'))).toBe(true);
    expect(existsSync(join(process.cwd(), 'public/assets/tooncraft_studio/library/backgrounds/village_banyan_chabutra.jpg'))).toBe(true);

    // Check key 3/4 Indian characters and hand props exist cleanly in studio catalog
    expect(STUDIO_FOLDER_ITEMS.some((i) => i.id === 'tc-sarpanch-elder')).toBe(true);
    expect(STUDIO_FOLDER_ITEMS.some((i) => i.id === 'tc-gaon-kisan')).toBe(true);
    expect(STUDIO_FOLDER_ITEMS.some((i) => i.id === 'tc-village-youth')).toBe(true);
    expect(STUDIO_FOLDER_ITEMS.some((i) => i.id === 'tc-gaon-mahila')).toBe(true);
    expect(STUDIO_FOLDER_ITEMS.some((i) => i.id === 'tc-masterji-teacher')).toBe(true);
    expect(STUDIO_FOLDER_ITEMS.some((i) => i.id === 'tc-shopkeeper-seth')).toBe(true);
    expect(STUDIO_FOLDER_ITEMS.some((i) => i.id === 'tc-horror-chudail')).toBe(true);

    const clipIds = SKELETAL_ANIMATION_CLIPS.map((c) => c.id);
    expect(clipIds).toEqual([
      'idle',
      'walk',
      'run',
      'walk-with-talk',
      'walk-left-prop',
      'walk-right-prop',
      'walk-both-prop',
    ]);
    expect(HAND_PROP_OPTIONS.map((p) => p.id)).toEqual(
      expect.arrayContaining(['mashal', 'clay-matka', 'green-mug', 'axe-pickaxe', 'lantern']),
    );

    // Check Hugging Face Master Style Pipeline wrapping
    expect(HF_PIPELINE_MODELS.length).toBeGreaterThanOrEqual(3);
    const hfPrompt = buildMasterHfPrompt('character', 'Sarpanch Elder');
    expect(hfPrompt).toContain('Sarpanch Elder');
    expect(hfPrompt).toContain('ToonCraft Studio');
    expect(hfPrompt).toContain('1:6.5');
  });

  it('wraps every user prompt with ToonCraft Studio Master Style in Hugging Face pipeline and avoids SVG doodles on error', async () => {
    const origFetch = globalThis.fetch;
    let capturedUrl = '';
    let capturedBody = '';
    globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
      capturedUrl = String(url);
      capturedBody = String(init?.body ?? '');
      return new Response('rate limit', { status: 429 });
    }) as typeof fetch;

    try {
      const result = await runHuggingFacePipeline({
        kind: 'prop',
        userPrompt: 'Sacred Kalash Pot',
        modelId: 'black-forest-labs/FLUX.1-schnell',
      });
      expect(capturedUrl).toContain('router.huggingface.co/hf-inference/models/black-forest-labs/FLUX.1-schnell');
      expect(capturedBody).toContain('Sacred Kalash Pot');
      expect(capturedBody).toContain('ToonCraft Studio');
      expect(result.ok).toBe(false);
      expect(result.source).toBe('error');
      expect(result.src).toBeUndefined();
      expect(result.message).toContain('HF HTTP 429');
    } finally {
      globalThis.fetch = origFetch;
    }
  });

  it('renders tall 3/4 Indian characters face-to-face on village road across expressions and poses', () => {
    const noop = () => {};
    const grad = { addColorStop: noop };
    const calls: string[] = [];
    const mockCtx = {
      clearRect: noop,
      save: noop,
      restore: noop,
      translate: noop,
      rotate: noop,
      scale: (sx: number) => {
        if (sx < 0) calls.push('flipX');
      },
      beginPath: noop,
      closePath: noop,
      moveTo: noop,
      lineTo: noop,
      quadraticCurveTo: noop,
      arc: noop,
      arcTo: noop,
      ellipse: noop,
      rect: noop,
      fillRect: noop,
      strokeRect: noop,
      fill: noop,
      stroke: noop,
      clip: noop,
      setLineDash: noop,
      fillText: noop,
      strokeText: noop,
      measureText: () => ({ width: 80 }),
      createLinearGradient: () => grad,
      createRadialGradient: () => grad,
      globalAlpha: 1,
      fillStyle: '#000',
      strokeStyle: '#000',
      lineWidth: 1,
      lineCap: 'round',
      lineJoin: 'round',
      font: '12px sans-serif',
      textAlign: 'center',
      textBaseline: 'middle',
      shadowColor: 'transparent',
      shadowBlur: 0,
    } as unknown as CanvasRenderingContext2D;

    const starter = createStarterProject();
    expect(starter.scenes[0].layers.some((l) => l.kind === 'character' && l.flipX)).toBe(true);
    expect(starter.scenes[0].layers.some((l) => l.kind === 'character' && !l.flipX)).toBe(true);

    // Render across expressions (neutral, talking, scared, angry, sad) & poses (idle, walk, run, talk)
    const scene = starter.scenes[0];
    const chars = scene.layers.filter((l) => l.kind === 'character');
    for (const expr of ['neutral', 'talking', 'scared', 'angry', 'sad'] as const) {
      for (const pose of ['idle', 'walk', 'run', 'talk'] as const) {
        chars.forEach((c) => {
          if (c.kind === 'character') {
            c.expression = expr;
            c.pose = pose;
          }
        });
        renderSceneToCanvas(mockCtx, scene, 1280, 720, { time: 0.75, isPlaying: true });
      }
    }
    expect(calls).toContain('flipX');
  });

  it('supports Pro Studio Multi-Angle keyframes, Actor Customizer, Masking, 2.5D Parallax, and Proxy/1080p Export', () => {
    expect(CHARACTER_ANGLE_OPTIONS.map((o) => o.id)).toEqual([
      'front',
      'three-quarter',
      'side',
      'back',
    ]);
    expect(getAngleVisualParams('three-quarter').scaleX).toBe(0.9);
    expect(getAngleVisualParams('back').isBack).toBe(true);

    const actor = createCharacterLayer(CHARACTER_CATALOG[0]);
    actor.angleKeyframes = [
      { id: 'a1', time: 0, angle: 'front' },
      { id: 'a2', time: 1.5, angle: 'three-quarter' },
      { id: 'a3', time: 3.0, angle: 'back' },
    ];
    expect(resolveAngleAtTime(actor, 0.5)).toBe('front');
    expect(resolveAngleAtTime(actor, 2.0)).toBe('three-quarter');
    expect(resolveAngleAtTime(actor, 3.5)).toBe('back');

    actor.emotionKeyframes = [
      { id: 'e1', time: 0, expression: 'happy' },
      { id: 'e2', time: 1.0, expression: 'scared' },
      { id: 'e3', time: 2.0, expression: 'spooky' },
    ];
    expect(resolveEmotionAtTime(actor, 0.4)).toBe('happy');
    expect(resolveEmotionAtTime(actor, 1.2)).toBe('scared');
    expect(resolveEmotionAtTime(actor, 2.5)).toBe('spooky');

    expect(EYE_STYLE_OPTIONS.some((e) => e.id === 'glowing-ghost')).toBe(true);
    expect(FACIAL_HAIR_OPTIONS.some((f) => f.id === 'handlebar')).toBe(true);
    expect(SKIN_TONE_SWATCHES.length).toBeGreaterThanOrEqual(5);
    expect(CHARACTER_HEADWEAR_OPTIONS.some((h) => h.id === 'constable-cap')).toBe(true);
    expect(CHARACTER_OUTFIT_OPTIONS.some((o) => o.id === 'constable-khaki')).toBe(true);

    expect(MASK_SHAPE_OPTIONS.map((m) => m.id)).toEqual(['none', 'rect', 'circle', 'doorway']);
    let clipRule = '';
    const mockCtx = {
      beginPath: () => {},
      rect: () => {},
      ellipse: () => {},
      moveTo: () => {},
      lineTo: () => {},
      arc: () => {},
      closePath: () => {},
      clip: (rule?: string) => {
        clipRule = rule ?? 'nonzero';
      },
    } as unknown as CanvasRenderingContext2D;
    expect(
      applyLayerMaskClip(
        mockCtx,
        { shape: 'doorway', x: 0, y: 0, width: 0.8, height: 0.9, invert: true },
        200,
        300,
      ),
    ).toBe(true);
    expect(clipRule).toBe('evenodd');

    const farP = computeParallaxOffset(0.2, 0, 1280, 720, -0.5);
    const fgP = computeParallaxOffset(0.2, 0, 1280, 720, 0.5);
    expect(farP.dx).toBeGreaterThan(0);
    expect(fgP.dx).toBeLessThan(0);

    expect(getProxyScaleForMode('fast-preview')).toBe(0.55);
    expect(getProxyScaleForMode('hd-1080p')).toBe(1);
    expect(getExportDimensions1080p('16:9')).toEqual({
      width: 1920,
      height: 1080,
      logicalWidth: 1280,
      logicalHeight: 720,
      renderScale: 1.5,
    });
  });

  it('supports HD cut-out sprite parts, 5 hand gestures, cyan bone gizmo, 2-bone IK foot-lock, waveform & auto-dialog focus', () => {
    // Part 1: Modular parts manifest, 5 hand poses, and mouth sprites under tooncraft_studio
    [
      'public/assets/tooncraft_studio/characters/parts/parts_manifest.json',
      'public/assets/tooncraft_studio/characters/parts/mouths/mouth_Smile.svg',
      'public/assets/tooncraft_studio/characters/parts/hands/hand_explaining.svg',
      'public/assets/tooncraft_studio/characters/parts/hands/hand_pointing.svg',
      'public/assets/tooncraft_studio/characters/parts/hands/hand_namaste.svg',
      'public/assets/tooncraft_studio/characters/parts/hands/hand_holding_prop.svg',
      'public/assets/tooncraft_studio/characters/parts/hands/hand_relaxed.svg',
      'public/assets/tooncraft_studio/characters/parts/hands/index.json',
    ].forEach((rel) => {
      const full = join(process.cwd(), rel);
      expect(existsSync(full)).toBe(true);
      const raw = readFileSync(full, 'utf-8');
      expect(raw.toLowerCase()).not.toContain('cinecode');
    });

    expect(HAND_GESTURE_OPTIONS.map((g) => g.id)).toEqual([
      'auto',
      'explaining',
      'pointing',
      'namaste',
      'holding-prop',
      'relaxed',
    ]);
    expect(resolveMouthPartKey('happy', null)).toBe('smile');
    expect(resolveMouthPartKey('talking', 'O')).toBe('O');
    expect(SCENE_LIGHTING_OPTIONS.map((l) => l.id)).toEqual([
      'warm-day',
      'golden-sunset',
      'haunted-night',
    ]);
    expect(CAMERA_MOTION_OPTIONS.some((m) => m.id === 'auto-dialog-focus')).toBe(true);

    // 2-Bone Analytical IK keeps feet planted cleanly when pelvis lowers / bends
    const crouchIK = solveTwoBoneIK(0, 50, 0, 180, 78, 78, 1);
    expect(crouchIK.endY).toBeCloseTo(180, 1);
    expect(crouchIK.lowerDeg).toBeGreaterThan(20);

    const starter = createStarterProject();
    const scene = starter.scenes[0];
    const sarpanch = scene.layers.find(
      (l) => l.kind === 'character' && l.presetId === 'sarpanch-elder',
    );
    const villager = scene.layers.find(
      (l) => l.kind === 'character' && l.presetId === 'gaon-villager',
    );
    expect(sarpanch?.kind).toBe('character');
    expect(villager?.kind).toBe('character');

    if (sarpanch && sarpanch.kind === 'character') {
      sarpanch.rigOffsets = { headAngle: 0, leftArmAngle: 0, rightArmAngle: 0, pelvisY: 26 };
      const joints = computeToonCraftCharacterJoints(
        sarpanch,
        0.5,
        false,
        null,
        { ...NEUTRAL_MOCAP_POSE, hasActiveMotion: false },
        'neutral',
      );
      expect(joints.pose.ikFootLocked).toBe(true);
      const lAnkle = joints.handles.find((h) => h.key === 'leftAnkle')!;
      const rAnkle = joints.handles.find((h) => h.key === 'rightAnkle')!;
      expect(lAnkle.y).toBeCloseTo(180, 0);
      expect(rAnkle.y).toBeCloseTo(180, 0);

      // Interactive Cyan Bone Hit-Testing on CharacterLayer (Pelvis + Wrist)
      const tr = sarpanch.baseTransform;
      const pelvisHit = hitTestScene(null, scene, tr.x + joints.handles[0].x * tr.scale, tr.y + joints.handles[0].y * tr.scale, 0, sarpanch.id, 1280, 720);
      expect(pelvisHit.type).toBe('pelvis-ik');

      const rWrist = joints.handles.find((h) => h.key === 'rightWrist')!;
      const wristHit = hitTestScene(null, scene, tr.x + rWrist.x * tr.scale, tr.y + rWrist.y * tr.scale, 0, sarpanch.id, 1280, 720);
      expect(wristHit.type).toBe('bone-rotate');
      if (wristHit.type === 'bone-rotate') {
        expect(wristHit.boneId).toBe('rightForearm');
      }
    }

    // Audio Waveform Bars + Auto Dialog Focus Speaker Tracking
    if (sarpanch && villager && sarpanch.kind === 'character' && villager.kind === 'character') {
      sarpanch.linkedAudioClipId = 'clip-sarpanch';
      villager.linkedAudioClipId = 'clip-villager';
      const clips = [
        {
          id: 'clip-sarpanch',
          name: 'Sarpanch Line',
          sourceKind: 'recording' as const,
          sceneId: scene.id,
          startTime: 0,
          duration: 2,
          volume: 1,
          muted: false,
          mouthEnvelope: new Array(60).fill(0.8),
        },
        {
          id: 'clip-villager',
          name: 'Villager Line',
          sourceKind: 'recording' as const,
          sceneId: scene.id,
          startTime: 2.2,
          duration: 2,
          volume: 1,
          muted: false,
          mouthEnvelope: new Array(60).fill(0.85),
        },
      ];
      const bars = buildAudioWaveformBars(clips, scene.id, scene.duration, 0, 24);
      expect(bars).toHaveLength(24);
      expect(Math.max(...bars)).toBeGreaterThan(0.5);

      scene.camera = { zoom: 1, panX: 0, panY: 0, motion: 'auto-dialog-focus' };
      const camLeft = computeDynamicCameraTransform(scene, 0.8, true, clips, 0, 1280, 720);
      const camRight = computeDynamicCameraTransform(scene, 3.0, true, clips, 0, 1280, 720);
      expect(camLeft.zoom).toBeGreaterThan(1.1);
      expect(camLeft.panX).toBeLessThan(0);
      expect(camRight.panX).toBeGreaterThan(0);

      // Render across lighting presets (warm-day, golden-sunset, haunted-night), hand poses, gaze & 3.5s blink window
      const noop = () => {};
      const grad = { addColorStop: noop };
      const mockCtx = {
        clearRect: noop,
        save: noop,
        restore: noop,
        translate: noop,
        rotate: noop,
        scale: noop,
        beginPath: noop,
        closePath: noop,
        moveTo: noop,
        lineTo: noop,
        quadraticCurveTo: noop,
        arc: noop,
        arcTo: noop,
        ellipse: noop,
        rect: noop,
        fillRect: noop,
        strokeRect: noop,
        fill: noop,
        stroke: noop,
        clip: noop,
        setLineDash: noop,
        fillText: noop,
        strokeText: noop,
        measureText: () => ({ width: 80 }),
        createLinearGradient: () => grad,
        createRadialGradient: () => grad,
        drawImage: noop,
        globalAlpha: 1,
        fillStyle: '#000',
        strokeStyle: '#000',
        lineWidth: 1,
        lineCap: 'round',
        lineJoin: 'round',
        font: '12px sans-serif',
        textAlign: 'center',
        textBaseline: 'middle',
        shadowColor: 'transparent',
        shadowBlur: 0,
      } as unknown as CanvasRenderingContext2D;

      sarpanch.handProps = { right: 'mashal' };
      for (const lighting of ['warm-day', 'golden-sunset', 'haunted-night'] as const) {
        scene.lighting = lighting;
        for (const handPose of ['explaining', 'pointing', 'namaste', 'holding-prop', 'relaxed'] as const) {
          sarpanch.handPose = handPose;
          villager.eyeGaze = handPose === 'pointing' ? 'left' : 'right';
          renderSceneToCanvas(mockCtx, scene, 1280, 720, {
            time: 3.4, // inside natural 3.5s blink window
            isPlaying: true,
            selectedLayerId: sarpanch.id,
            showSelection: true,
            audioClips: clips,
            proxyScale: 0.55,
          });
        }
      }
    }
  });
});

describe('ToonCraft Studio lifelike character actor upgrade', () => {
  const IDLE_MOCAP = { ...NEUTRAL_MOCAP_POSE, hasActiveMotion: false };
  const makeChar = (presetId: string, x = 640, y = 420) => {
    const item = CHARACTER_CATALOG.find((c) => c.id === presetId) ?? CHARACTER_CATALOG[0];
    return createCharacterLayer(item, x, y);
  };

  const createMockCtx = () => {
    const noop = () => {};
    return {
      save: noop,
      restore: noop,
      beginPath: noop,
      closePath: noop,
      moveTo: noop,
      lineTo: noop,
      bezierCurveTo: noop,
      quadraticCurveTo: noop,
      arc: noop,
      arcTo: noop,
      ellipse: noop,
      rect: noop,
      clip: noop,
      fill: noop,
      stroke: noop,
      fillRect: noop,
      strokeRect: noop,
      clearRect: noop,
      translate: noop,
      scale: noop,
      rotate: noop,
      setTransform: noop,
      setLineDash: noop,
      fillText: noop,
      strokeText: noop,
      measureText: () => ({ width: 40 }),
      drawImage: noop,
      createLinearGradient: () => ({ addColorStop: noop }),
      createRadialGradient: () => ({ addColorStop: noop }),
      globalAlpha: 1,
      globalCompositeOperation: 'source-over',
      fillStyle: '#000',
      strokeStyle: '#000',
      lineWidth: 1,
      lineCap: 'round',
      lineJoin: 'round',
      font: '12px sans-serif',
      textAlign: 'center',
      textBaseline: 'middle',
      shadowColor: 'transparent',
      shadowBlur: 0,
    } as unknown as CanvasRenderingContext2D;
  };

  it('interpolates 2.5D head turn keyframes smoothly and resolves Yes/No nods', () => {
    const sarpanch = makeChar('sarpanch-elder', 640, 420);
    sarpanch.headTurn = 'left';
    sarpanch.headNodMode = 'yes';
    sarpanch.headTurnKeyframes = [
      { id: 'ht1', time: 0, turn: 'left', nod: 'yes' },
      { id: 'ht2', time: 2, turn: 'right', nod: 'none' },
    ];

    const start = resolveHeadTurnAtTime(sarpanch, 0, true);
    const quarter = resolveHeadTurnAtTime(sarpanch, 0.5, true);
    const mid = resolveHeadTurnAtTime(sarpanch, 1, true);
    const end = resolveHeadTurnAtTime(sarpanch, 2, false);

    expect(HEAD_TURN_OPTIONS.map((o) => o.id)).toEqual(['left', 'center', 'right']);
    expect(HEAD_NOD_OPTIONS.map((o) => o.id)).toEqual(['none', 'yes', 'no']);
    expect(start.yaw).toBe(-1);
    expect(mid.yaw).toBeCloseTo(0, 4);
    expect(end.yaw).toBe(1);
    expect(Math.abs(quarter.pitch)).toBeGreaterThan(0.05);

    sarpanch.headNodMode = 'no';
    sarpanch.headTurnKeyframes = undefined;
    sarpanch.headTurn = 'center';
    const noShakeA = resolveHeadTurnAtTime(sarpanch, 0.14, true);
    const noShakeB = resolveHeadTurnAtTime(sarpanch, 0.42, true);
    expect(noShakeA.yaw).not.toBeCloseTo(noShakeB.yaw, 2);
  });

  it('keeps idle background characters breathing and shifting weight continuously', () => {
    const villager = makeChar('gaon-kisan', 720, 420);
    villager.pose = 'idle';
    const poseA = solveToonCraft12BoneCharacterPose(villager, 0.65, true, null, IDLE_MOCAP, 'neutral');
    const poseB = solveToonCraft12BoneCharacterPose(villager, 1.95, true, null, IDLE_MOCAP, 'neutral');

    expect(poseA.breathScaleY).not.toBeCloseTo(poseB.breathScaleY, 3);
    expect(poseA.pelvisSwayX).not.toBeCloseTo(poseB.pelvisSwayX, 2);
    expect(poseA.pelvisBobY).not.toBeCloseTo(poseB.pelvisBobY, 2);
  });

  it('solves smart 1-click IK action poses and matches AnimationPanel presets', () => {
    const actor = makeChar('sarpanch-elder', 600, 420);
    const smartPoses = ['sit', 'bending', 'namaste', 'scared-cower'] as const;

    for (const p of smartPoses) {
      actor.pose = p;
      const solved = solveToonCraft12BoneCharacterPose(actor, 0.5, true, null, IDLE_MOCAP, 'neutral');
      if (p !== 'sit') {
        expect(solved.ikFootLocked).toBe(true);
      }
      expect(Number.isFinite(solved.leftThighDeg)).toBe(true);
      expect(Number.isFinite(solved.leftCalfDeg)).toBe(true);
      expect(Number.isFinite(solved.rightUpperArmDeg)).toBe(true);
      expect(CHARACTER_ANIMATION_PRESETS.some((preset) => preset.pose === p)).toBe(true);
    }

    actor.pose = 'bending';
    const bendPose = solveToonCraft12BoneCharacterPose(actor, 0.4, false, null, IDLE_MOCAP, 'neutral');
    actor.pose = 'sit';
    const sitPose = solveToonCraft12BoneCharacterPose(actor, 0.4, false, null, IDLE_MOCAP, 'neutral');
    expect(Math.abs(bendPose.upperTorsoDeg)).toBeGreaterThan(8);
    expect(sitPose.pelvisBobY).toBeGreaterThan(bendPose.pelvisBobY);
    expect(sitPose.leftCalfDeg).toBeGreaterThan(40);
  });

  it('scales dialogue hand/head gesture energy from audio openness intensity', () => {
    const speaker = makeChar('gaon-mahila', 600, 420);
    speaker.pose = 'talk';
    speaker.animateTalk = true;

    const samples = [0.2, 0.4, 0.6, 0.8, 1.0, 1.2];
    const peakArm = (openness: number, expr: 'neutral' | 'angry') =>
      Math.max(
        ...samples.map((t) => {
          const p = solveToonCraft12BoneCharacterPose(
            speaker,
            t,
            true,
            { viseme: openness > 0.5 ? 'A' : 'E', openness },
            IDLE_MOCAP,
            expr,
          );
          return Math.abs(p.rightUpperArmDeg) + Math.abs(p.leftUpperArmDeg);
        }),
      );
    const peakHead = (openness: number, expr: 'neutral' | 'angry') =>
      Math.max(
        ...samples.map((t) =>
          Math.abs(
            solveToonCraft12BoneCharacterPose(
              speaker,
              t,
              true,
              { viseme: openness > 0.5 ? 'A' : 'E', openness },
              IDLE_MOCAP,
              expr,
            ).headDeg,
          ),
        ),
      );

    expect(peakArm(0.9, 'angry')).toBeGreaterThan(peakArm(0.14, 'neutral') * 1.35);
    expect(peakHead(0.9, 'angry')).toBeGreaterThan(peakHead(0.14, 'neutral'));
  });

  it('renders body builds, elderly traits, eyebrow rigs, facial FX, and aligns child bone hit-testing', () => {
    expect(BODY_BUILD_OPTIONS.map((b) => b.id)).toEqual(['slim', 'average', 'heavy', 'child']);
    expect(EYEBROW_RIG_OPTIONS.map((e) => e.id)).toContain('angry-tilt');
    expect(EYEBROW_RIG_OPTIONS.map((e) => e.id)).toContain('scared-raise');

    const scene = createEmptyScene(1);
    scene.camera = { panX: 0, panY: 0, zoom: 1, motion: 'static' };
    const actor = makeChar('sarpanch-elder', 640, 440);
    scene.layers.push(actor);
    const mockCtx = createMockCtx();

    // Verify child build scales cyan bone gizmo handles identically to canvas character drawing
    actor.bodyBuild = 'child';
    actor.showRigGizmo = true;
    const childRig = computeToonCraftCharacterJoints(
      actor,
      0,
      false,
      null,
      IDLE_MOCAP,
      'neutral',
    );
    const headHandle = childRig.handles.find((h) => h.key === 'head')!;
    const childScale = 0.72;
    const angleScaleX = resolveAngleAtTime(actor, 0) === 'front' ? 1.03 : 1;
    const expectedScreenX = actor.baseTransform.x + headHandle.x * angleScaleX * (childScale * 1.14);
    const expectedScreenY = actor.baseTransform.y + (194 + (headHandle.y - 194) * childScale);
    const hitChild = hitTestScene(mockCtx, scene, expectedScreenX, expectedScreenY, 0, actor.id);
    expect(hitChild?.type).toBe('bone-rotate');
    expect(hitChild?.type === 'bone-rotate' && hitChild.boneId).toBe(headHandle.boneId);

    // Exhaustively render combinations at Proxy scale & 1080p scale without throwing
    for (const build of ['slim', 'average', 'heavy', 'child'] as const) {
      actor.bodyBuild = build;
      actor.elderly = build === 'heavy' || build === 'average';
      actor.facialFx = {
        sweatDrop: build === 'slim',
        angryRedTint: build === 'heavy',
        ghostMorph: build === 'child' ? 0.65 : 0,
      };
      actor.eyebrowStyle = build === 'heavy' ? 'angry-tilt' : 'scared-raise';
      actor.eyebrowLift = build === 'slim' ? 0.6 : -0.4;
      actor.headTurn = build === 'slim' ? 'left' : 'right';
      actor.pose = build === 'child' ? 'scared-cower' : 'namaste';

      renderSceneToCanvas(mockCtx, scene, 1280, 720, {
        time: 1.5,
        isPlaying: true,
        selectedLayerId: actor.id,
        showSelection: true,
        proxyScale: build === 'heavy' ? 1 : 0.55,
      });
    }
  });

  it('wires v1.1.000 extra studio assets, walkPath A->B, camera keyframes, custom parts, and OpenMontage transitions', () => {
    // 1. Extra studio rooms, village bus, and cow_goat SVG files exist on disk
    expect(EXTRA_STUDIO_ASSETS).toHaveLength(39);
    for (const asset of EXTRA_STUDIO_ASSETS) {
      const diskPath = join(process.cwd(), 'public', asset.url.replace(/^\//, ''));
      expect(existsSync(diskPath)).toBe(true);
    }

    // 2. Walk path A->B overrides transform smoothly and exposes evaluateWalkPath
    const walker = makeChar('gaon-kisan', 200, 420);
    walker.walkPath = {
      startX: 200,
      startY: 420,
      endX: 1000,
      endY: 420,
      startTime: 1,
      duration: 2,
    };
    expect(interpolateLayerTransform(walker, 0.5).x).toBe(200);
    expect(interpolateLayerTransform(walker, 2).x).toBe(600);
    expect(interpolateLayerTransform(walker, 3.5).x).toBe(1000);
    expect(evaluateWalkPath(walker.walkPath, 2).walking).toBe(true);
    expect(evaluateWalkPath(walker.walkPath, 3.5).walking).toBe(false);

    // 3. Camera keyframes interpolate smoothly through computeDynamicCameraTransform
    const scene = createEmptyScene(1);
    scene.duration = 4;
    scene.camera = {
      zoom: 1,
      panX: 0,
      panY: 0,
      motion: 'static',
      cameraKeyframes: [
        { time: 0, zoom: 1, panX: -0.2, panY: 0 },
        { time: 2, zoom: 1.8, panX: 0.2, panY: 0.1 },
      ],
    };
    expect(interpolateCameraKeyframes(scene.camera.cameraKeyframes!, 1)?.zoom).toBeCloseTo(1.4, 2);
    const camMid = computeDynamicCameraTransform(scene, 1, true, [], 0, 1280, 720);
    expect(camMid.zoom).toBeCloseTo(1.4, 2);
    expect(camMid.panX).toBeCloseTo(0, 2);

    // 4. Custom parts + mouth SVG + OpenMontage transitions render cleanly for canvas & video export
    walker.customMouthPath = getMouthSvgPath('mouth_A');
    walker.customParts = {
      rightHand: {
        id: 'p1',
        name: 'custom-lantern',
        slot: 'rightHand',
        dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
        mimeType: 'image/png',
        scale: 1,
        offsetX: 0.155,
        offsetY: -0.05,
        createdAt: 1,
      },
    };
    scene.layers.push(walker);

    const mockCtx = createMockCtx();
    for (const tr of OPEN_MONTAGE_TRANSITIONS) {
      scene.studioEffects = { transition: tr.id };
      renderSceneToCanvas(mockCtx, scene, 1280, 720, {
        time: 0.2,
        isPlaying: true,
        showSelection: false,
      });
    }
  });

  it('supports all 8 roadmap upgrades: Bezier keyframes, Action Track, Walk Gizmo hit-test, Shake/DOF, Audio Mixer, Parallax, Particle Stack & 4K Export presets', () => {
    const mockCtx = createMockCtx();

    // 1. Keyframe Curve Editor (cubicBezier overshoot)
    const propActor = makeChar('sarpanch-elder', 200, 420);
    propActor.keyframes = [
      { id: 'k1', time: 0, x: 200, y: 420, scale: 1, rotation: 0, opacity: 1, easing: 'linear' },
      {
        id: 'k2',
        time: 1,
        x: 600,
        y: 420,
        scale: 1,
        rotation: 0,
        opacity: 1,
        easing: 'cubicBezier',
        bezier: [0.34, 1.56, 0.64, 1],
      },
    ];
    expect(interpolateLayerTransform(propActor, 0.5).x).toBeGreaterThan(550);

    // 2. Character Action Track (Walk -> Sit -> Talk)
    propActor.actionKeyframes = [
      { id: 'a1', time: 0, pose: 'walk' },
      { id: 'a2', time: 1.5, pose: 'sit' },
      { id: 'a3', time: 3, pose: 'talk' },
    ];
    expect(resolvePoseAtTime(propActor, 0.4)).toBe('walk');
    expect(resolvePoseAtTime(propActor, 2.0)).toBe('sit');
    expect(resolvePoseAtTime(propActor, 3.5)).toBe('talk');

    // 3. Auto Walk Path A -> B Gizmo hit-testing on selected layer
    const scene = createEmptyScene(1);
    scene.duration = 5;
    propActor.walkPath = { startX: 180, startY: 500, endX: 980, endY: 500, startTime: 0, duration: 4 };
    scene.layers.push(propActor);
    const hitA = hitTestScene(mockCtx, scene, 180, 500, 0, propActor.id, 1280, 720);
    const hitB = hitTestScene(mockCtx, scene, 980, 500, 0, propActor.id, 1280, 720);
    expect(hitA.type).toBe('walk-point-a');
    expect(hitB.type).toBe('walk-point-b');

    // 4. Camera Shake + DOF
    scene.camera = { zoom: 1, panX: 0.1, panY: 0, motion: 'static', shakeIntensity: 0.8, dofBlur: 0.7 };
    const camShake = computeDynamicCameraTransform(scene, 0.35, true, [], 0, 1280, 720);
    expect(Math.abs(camShake.tiltRad)).toBeGreaterThan(0);

    // 5. Multi-Track Audio Mixer (Voice + BGM + SFX)
    const voiceClip = { id: 'v1', name: 'Dialog', sourceKind: 'recording' as const, sceneId: scene.id, startTime: 0, duration: 2, volume: 1, muted: false };
    const bgmClip = { id: 'b1', name: 'BGM', sourceKind: 'upload' as const, sceneId: null, startTime: 0, duration: 5, volume: 0.8, muted: false };
    const sfxClip = { id: 's1', name: 'Thunder', sourceKind: 'sfx' as const, sceneId: scene.id, startTime: 1, duration: 1, volume: 1, muted: false };
    expect(resolveClipTrackRole(voiceClip)).toBe('voice');
    expect(resolveClipTrackRole(bgmClip)).toBe('bgm');
    expect(resolveClipTrackRole(sfxClip)).toBe('sfx');

    const mixer = { voiceVol: 1, bgmVol: 0.5, sfxVol: 0.8, bgmMuted: true, soloTrack: null };
    expect(resolveEffectiveClipGain(voiceClip, mixer)).toBe(1);
    expect(resolveEffectiveClipGain(bgmClip, mixer)).toBe(0);
    expect(resolveEffectiveClipGain(sfxClip, mixer)).toBeCloseTo(0.8, 4);
    expect(resolveEffectiveClipGain(sfxClip, { ...mixer, soloTrack: 'voice' })).toBe(0);

    // 6. Background Parallax Strength
    const p1 = computeParallaxOffset(0.2, 0, 1280, 720, -0.5, 1);
    const p2 = computeParallaxOffset(0.2, 0, 1280, 720, -0.5, 2);
    expect(Math.abs(p2.dx)).toBeCloseTo(Math.abs(p1.dx) * 2, 2);

    // 7. Weather / VFX Particle Stack renders cleanly
    scene.background.parallaxStrength = 1.5;
    scene.weatherStack = ['rain', 'haunted-fog', 'fireflies'];
    scene.vfxStack = ['fire-flame', 'magic-glow', 'smoke-puff'];
    renderSceneToCanvas(mockCtx, scene, 1280, 720, {
      time: 1.2,
      isPlaying: true,
      selectedLayerId: propActor.id,
      showSelection: true,
    });

    // 8. One-Tap MP4/4K Local Export Presets
    expect(getExportDimensionsForPreset('16:9', '720p-fast')).toMatchObject({ width: 1280, height: 720 });
    expect(getExportDimensionsForPreset('16:9', '1080p-hd')).toMatchObject({ width: 1920, height: 1080 });
    expect(getExportDimensionsForPreset('16:9', '4k-uhd')).toMatchObject({ width: 3840, height: 2160 });
    expect(getExportDimensionsForPreset('9:16', '4k-uhd')).toMatchObject({ width: 2160, height: 3840 });
  });

  it('upgrades v1.3.009 Red Zari Saree Indian Woman rig and unbaked lip-sync viseme mouth patches', () => {
    const mouthFiles = [
      'mouth_Neutral.svg',
      'mouth_A.svg',
      'mouth_E.svg',
      'mouth_I.svg',
      'mouth_O.svg',
      'mouth_U.svg',
      'mouth_Smile.svg',
      'mouth_Scared.svg',
      'mouth_Angry.svg',
      'mouth_Sad.svg',
    ];
    for (const file of mouthFiles) {
      const full = join(process.cwd(), 'public/assets/tooncraft_studio/characters/parts/mouths', file);
      expect(existsSync(full)).toBe(true);
      const svg = readFileSync(full, 'utf-8');
      expect(svg).toContain('data-unbaked-teeth="true"');
      expect(svg.toLowerCase()).not.toContain('fill="#ffffff"');
      expect(svg.toLowerCase()).not.toContain('stroke="#ffffff"');
    }

    const mahila = readFileSync(
      join(process.cwd(), 'public/assets/tooncraft_studio/characters/humans/gaon_mahila.svg'),
      'utf-8',
    );
    expect(mahila).toContain('data-proportion="1:6.5"');
    expect(mahila).toContain('data-rig="12-bone"');
    expect(mahila).toContain('data-unbaked-mouth="true"');
    expect(mahila).toContain('data-mouth-socket="true"');
    expect(mahila).toContain('id="earring_jhumka"');
    expect(mahila).toMatch(/<g id="mouth_lipsync"[^>]*><\/g>/);
    [
      'pelvis',
      'lower_torso',
      'upper_torso',
      'neck',
      'head',
      'left_thigh',
      'left_calf',
      'left_foot',
      'right_thigh',
      'right_calf',
      'right_foot',
      'left_upper_arm',
      'left_forearm',
      'left_hand',
      'right_upper_arm',
      'right_forearm',
      'right_hand',
    ].forEach((bone) => expect(mahila).toContain(`id="${bone}"`));
    expect(mahila.toLowerCase()).not.toContain('cinecode');
    expect(mahila.toLowerCase()).not.toContain('ubik23');
    expect(mahila.toLowerCase()).not.toContain('pablostanley');
    expect(mahila.toLowerCase()).not.toContain('jellypod');

    ['saree_red.svg', 'blouse_gold.svg'].forEach((wearable) => {
      const full = join(process.cwd(), 'public/assets/tooncraft_studio/wearables', wearable);
      expect(existsSync(full)).toBe(true);
      expect(readFileSync(full, 'utf-8')).toContain('data-brand="ToonCraft Studio"');
    });
  });

  it('includes v1.3.010 HD 2D illustrated Red Zari Saree Woman with transparent exploded rig parts and 6 unbaked PNG visemes', () => {
    const base = join(process.cwd(), 'public/assets/tooncraft_studio/characters/hd/gaon_mahila');
    expect(existsSync(join(base, 'full.png'))).toBe(true);
    const rigRaw = readFileSync(join(base, 'rig.json'), 'utf-8');
    const rig = JSON.parse(rigRaw);
    expect(rig.id).toBe('gaon-mahila-hd');
    expect(rig.unbakedMouth).toBe(true);
    expect(rig.parts).toHaveLength(7);
    for (const part of rig.parts) {
      expect(existsSync(join(process.cwd(), 'public', part.src.replace(/^\//, '')))).toBe(true);
    }
    for (const key of ['rest', 'M', 'A', 'E', 'I', 'O', 'U']) {
      expect(rig.mouths[key]).toBeTruthy();
      expect(existsSync(join(process.cwd(), 'public', rig.mouths[key].replace(/^\//, '')))).toBe(true);
    }
    expect(EXTRA_STUDIO_ASSETS.some((a) => a.id === 'gaon-mahila-hd' && a.category === 'hd-character')).toBe(true);
  });
});
