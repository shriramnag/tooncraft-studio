import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  computeDynamicCameraTransform,
  getCanvasDimensions,
  getProjectTotalDuration,
  interpolateLayerTransform,
  removeKeyframeAt,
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
  BACKGROUND_CATALOG,
  CAMERA_MOTION_OPTIONS,
  CC0_SPRITE_CATALOG,
  CHARACTER_CATALOG,
  CHARACTER_HEADWEAR_OPTIONS,
  CHARACTER_OUTFIT_OPTIONS,
  CINECODE_MODULAR_ASSET_BASE,
  createCharacterLayer,
  createDefaultPuppetAutoRig,
  createEmptyScene,
  createImageLayer,
  createStarterProject,
  getPoseForProp,
  MODULAR_STORY_IDS,
  PROP_CATALOG,
  SFX_CATALOG,
  toggleDayNightBackgroundPreset,
} from './library';
import { buildMasterHfPrompt, HF_PIPELINE_MODELS, runHuggingFacePipeline } from './hfPipeline';
import { hitTestScene } from './renderer';
import {
  createDefaultHumanoidBoneTree,
  cubicBezierEase,
  parseExternalCutOutPack,
  solveSkeletalPose,
} from './skeletalRig';
import {
  HAND_PROP_OPTIONS,
  SKELETAL_ANIMATION_CLIPS,
  STUDIO_FOLDER_ITEMS,
  STUDIO_SUBFOLDERS,
} from './studioAssets';
import {
  applyLayerMaskClip,
  CHARACTER_ANGLE_OPTIONS,
  computeParallaxOffset,
  EYE_STYLE_OPTIONS,
  FACIAL_HAIR_OPTIONS,
  getAngleVisualParams,
  getExportDimensions1080p,
  getProxyScaleForMode,
  MASK_SHAPE_OPTIONS,
  resolveAngleAtTime,
  resolveEmotionAtTime,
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

  it('includes categorized men, women, animals, birds, CC0 sprites, and village backgrounds', () => {
    expect(CHARACTER_CATALOG.some((c) => c.category === 'men' && c.id === 'youth')).toBe(true);
    expect(CHARACTER_CATALOG.some((c) => c.category === 'women' && c.id === 'sita')).toBe(true);
    expect(CHARACTER_CATALOG.some((c) => c.category === 'animals' && c.id === 'dog')).toBe(true);
    expect(PROP_CATALOG.some((p) => p.category === 'birds' && p.id === 'sparrow')).toBe(true);
    expect(PROP_CATALOG.some((p) => p.category === 'birds' && p.id === 'crow')).toBe(true);
    expect(CC0_SPRITE_CATALOG.some((s) => s.category === 'animals')).toBe(true);
    expect(CC0_SPRITE_CATALOG.some((s) => s.category === 'birds')).toBe(true);
    expect(CC0_SPRITE_CATALOG.some((s) => s.category === 'women')).toBe(true);
    expect(BACKGROUND_CATALOG.some((b) => b.id === 'village-huts')).toBe(true);
    expect(BACKGROUND_CATALOG.some((b) => b.id === 'village-courtyard')).toBe(true);
    expect(BACKGROUND_CATALOG.some((b) => b.id === 'village-well')).toBe(true);
  });

  it('provides 1-click animation presets including walking, talking, waving, jumping, sleeping, and horror haunt', () => {
    const ids = CHARACTER_ANIMATION_PRESETS.map((p) => p.id);
    expect(ids).toEqual(
      expect.arrayContaining(['walk', 'talk', 'wave', 'jump', 'sleep', 'sit', 'haunt', 'idle']),
    );
    const sleep = CHARACTER_ANIMATION_PRESETS.find((p) => p.id === 'sleep');
    expect(sleep?.pose).toBe('sleep');
    expect(sleep?.animateTalk).toBe(false);
    const haunt = CHARACTER_ANIMATION_PRESETS.find((p) => p.id === 'haunt');
    expect(haunt?.pose).toBe('haunt');
    expect(haunt?.expression).toBe('spooky');
    expect(haunt?.horrorReactive).toBe(true);
  });

  it('includes dedicated Horror characters, CC0 Zombie sprites, and Horror backgrounds', () => {
    expect(CHARACTER_CATALOG.some((c) => c.category === 'horror' && c.id === 'ghost')).toBe(true);
    expect(CHARACTER_CATALOG.some((c) => c.category === 'horror' && c.id === 'zombie')).toBe(true);
    expect(CC0_SPRITE_CATALOG.some((s) => s.category === 'horror')).toBe(true);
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

  it('provides CineCode-AI 9-layer Gaon Story & 2D Horror templates plus Horror Camera Filters', () => {
    expect(CINECODE_MODULAR_ASSET_BASE).toBe('/assets/cinecode_characters');
    [
      'gaon-villager',
      'gaon-elder',
      'gaon-kid',
      'tantrik-baba',
      'chudail-ghost',
      'scared-villager',
      'shadow-entity',
    ].forEach((id) => {
      expect(MODULAR_STORY_IDS.has(id)).toBe(true);
      const item = CHARACTER_CATALOG.find((c) => c.id === id);
      expect(item).toBeDefined();
      const layer = createCharacterLayer(item!);
      expect(layer.modularRig).toBe(true);
    });

    const presetIds = CHARACTER_ANIMATION_PRESETS.map((p) => p.id);
    expect(presetIds).toEqual(expect.arrayContaining(['run', 'scared-shake']));

    const catalogPath = join(process.cwd(), 'public/assets/cinecode_characters/gaon_story_catalog.json');
    expect(existsSync(catalogPath)).toBe(true);
    const catalog = JSON.parse(readFileSync(catalogPath, 'utf-8'));
    expect(catalog.brand).toBe('CineCode-AI');
    expect(catalog.layersOrder).toHaveLength(9);
    const mouthIds = catalog.parts.mouths.map((m: { id: string }) => m.id);
    expect(mouthIds).toEqual(expect.arrayContaining(['A', 'E', 'I', 'O', 'U', 'Neutral', 'Scared', 'Angry']));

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

  it('includes high-detail Indian vector templates, Day/Haunted Night scenes, and Image Auto-Rig joints', () => {
    ['gaon-constable', 'gaon-woman', 'village-dog'].forEach((id) => {
      expect(MODULAR_STORY_IDS.has(id)).toBe(true);
      expect(CHARACTER_CATALOG.some((c) => c.id === id)).toBe(true);
    });

    [
      'public/assets/cinecode_characters/templates/gaon_constable.svg',
      'public/assets/cinecode_characters/templates/gaon_kisan.svg',
      'public/assets/cinecode_characters/templates/gaon_woman_chudail.svg',
      'public/assets/cinecode_characters/templates/tantrik_baba.svg',
      'public/assets/cinecode_characters/templates/village_dog.svg',
      'public/assets/cinecode_scenes/gaon_chabutra_day.svg',
      'public/assets/cinecode_scenes/gaon_chabutra_night.svg',
      'public/assets/cinecode_scenes/scenes_catalog.json',
    ].forEach((rel) => {
      const full = join(process.cwd(), rel);
      expect(existsSync(full)).toBe(true);
      const raw = readFileSync(full, 'utf-8');
      expect(raw.length).toBeGreaterThan(200);
      expect(raw.toLowerCase()).not.toContain('ubik23');
      expect(raw.toLowerCase()).not.toContain('pablostanley');
      expect(raw.toLowerCase()).not.toContain('jellypod');
    });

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

  it('builds CineCode-AI Studio folder architecture, sliced HD sheet sprites, and skeletal rig JSON', () => {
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

    const studioCatalogPath = join(process.cwd(), 'public/assets/cinecode_studio/studio_catalog.json');
    expect(existsSync(studioCatalogPath)).toBe(true);
    const catalog = JSON.parse(readFileSync(studioCatalogPath, 'utf-8'));
    expect(catalog.brand).toBe('CineCode-AI');
    expect(existsSync(join(process.cwd(), 'public/assets/cinecode_studio/Characters/gaon_cutout_rig.json'))).toBe(true);
    expect(existsSync(join(process.cwd(), 'public/assets/cinecode_studio/Characters/_sheets/ref_characters_sheet.jpg'))).toBe(true);
    expect(existsSync(join(process.cwd(), 'public/assets/cinecode_studio/Library/Backgrounds/village_banyan_chabutra.jpg'))).toBe(true);

    // Check key sliced sprites and hand props exist cleanly in studio catalog
    expect(STUDIO_FOLDER_ITEMS.some((i) => i.id === 'sheet-constable-front' && i.sheetCrop?.keyCheckerboard)).toBe(true);
    expect(STUDIO_FOLDER_ITEMS.some((i) => i.id === 'sheet-villager-front')).toBe(true);
    expect(STUDIO_FOLDER_ITEMS.some((i) => i.id === 'sheet-dog-side')).toBe(true);
    expect(STUDIO_FOLDER_ITEMS.some((i) => i.id === 'sheet-chudail-front')).toBe(true);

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
    const hfPrompt = buildMasterHfPrompt('character', 'Gaon Constable');
    expect(hfPrompt).toContain('Gaon Constable');
    expect(hfPrompt).toContain('CineCode-AI');
    expect(hfPrompt).toContain('dark ink outlines');
  });

  it('wraps every user prompt with CineCode-AI Master Style in Hugging Face pipeline and avoids SVG doodles on error', async () => {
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
      expect(capturedBody).toContain('CineCode-AI Gaon Story');
      expect(result.ok).toBe(false);
      expect(result.source).toBe('error');
      expect(result.src).toBeUndefined();
      expect(result.message).toContain('HF HTTP 429');
    } finally {
      globalThis.fetch = origFetch;
    }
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
});
