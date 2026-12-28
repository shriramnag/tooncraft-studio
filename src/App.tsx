import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Clapperboard,
  Download,
  Film,
  Grid,
  Music,
  Pause,
  Play,
  PlusSquare,
  Redo2,
  RefreshCw,
  Repeat,
  Sliders,
  Sparkles,
  Undo2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type { CustomRigPart } from './engine/customPartImporter';
import type {
  AspectRatio,
  AudioClip,
  AudioMixerState,
  CharacterExpression,
  CharacterLayer,
  CharacterPose,
  CharacterRigOffsets,
  EasingMode,
  HandPropAttachment,
  HandPropId,
  LayerTransform,
  MocapClip,
  PerformanceProxyMode,
  PuppetJointKey,
  PuppetJointPoint,
  Scene,
  SceneBackground,
  SceneCamera,
  SceneLightingPreset,
  SceneStudioEffects,
  SkeletalBoneId,
  SkeletalClipId,
  StudioLayer,
  StudioProject,
  VfxEffectId,
  WeatherEffectId,
} from './types/studio';
import {
  clamp,
  getProjectTotalDuration,
  interpolateLayerTransform,
  removeKeyframeAt,
  resolveSceneAtGlobalTime,
  upsertKeyframe,
} from './engine/animation';
import { playSynthSfx, resolveEffectiveClipGain } from './engine/audio';
import {
  createEmptyScene,
  createStarterProject,
  getPoseForProp,
  makeId,
} from './engine/library';
import { loadStoredProject, saveStoredProject } from './engine/storage';
import {
  checkForGitHubUpdate,
  getInstalledAppVersion,
  GITHUB_REPO,
  type UpdateCheckResult,
} from './engine/updater';
import { StageCanvas } from './components/StageCanvas';
import { AssetDrawer } from './components/AssetDrawer';
import { AnimationsPanel, type AnimationActionPreset } from './components/AnimationsPanel';
import { InspectorPanel } from './components/InspectorPanel';
import { TimelinePanel } from './components/TimelinePanel';
import { AudioPanel } from './components/AudioPanel';
import { ExportModal } from './components/ExportModal';
import { UpdateModal } from './components/UpdateModal';
import { CamTrackerModal } from './components/CamTrackerModal';

type ToolTab = 'add' | 'animate' | 'edit' | 'timeline' | 'audio';

export function App() {
  const [project, setProject] = useState<StudioProject>(() => loadStoredProject());
  const [undoStack, setUndoStack] = useState<StudioProject[]>([]);
  const [redoStack, setRedoStack] = useState<StudioProject[]>([]);
  const [activeSceneId, setActiveSceneId] = useState<string>(
    () => project.scenes[0]?.id ?? '',
  );
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(
    () => project.scenes[0]?.layers[2]?.id ?? null,
  );
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loopPlayback, setLoopPlayback] = useState(true);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [showGrid, setShowGrid] = useState(false);
  const [proxyMode, setProxyMode] = useState<PerformanceProxyMode>('fast-preview');
  const [activeTab, setActiveTab] = useState<ToolTab>('add');
  const [showExport, setShowExport] = useState(false);
  const [camTrackerLayerId, setCamTrackerLayerId] = useState<string | null>(null);
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResult | null>(null);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const audioCtxRef = useRef<AudioContext | null>(null);
  const triggeredClipsRef = useRef<Set<string>>(new Set());
  const activeHtmlAudioRef = useRef<HTMLAudioElement[]>([]);

  const activeSceneIndex = Math.max(
    0,
    project.scenes.findIndex((s) => s.id === activeSceneId),
  );
  const activeScene = project.scenes[activeSceneIndex] ?? project.scenes[0];
  const sceneGlobalOffset = project.scenes
    .slice(0, activeSceneIndex)
    .reduce((sum, s) => sum + Math.max(0.5, s.duration), 0);
  const selectedLayer =
    activeScene?.layers.find((l) => l.id === selectedLayerId) ?? null;

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 2600);
    return () => window.clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    saveStoredProject(project);
  }, [project]);

  const runUpdateCheck = useCallback(async (openIfFound: boolean) => {
    try {
      const result = await checkForGitHubUpdate();
      setUpdateInfo(result);
      if (openIfFound && result.hasUpdate) {
        const dismissedTag = window.sessionStorage.getItem('tooncraft:dismissed-update');
        if (dismissedTag !== result.tagName) {
          setShowUpdateModal(true);
        }
      }
    } catch {
      // Ignore silent background network failure on startup
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void runUpdateCheck(true);
    }, 1400);
    return () => window.clearTimeout(timer);
  }, [runUpdateCheck]);

  const commitProject = useCallback(
    (updater: (prev: StudioProject) => StudioProject, pushUndo = true) => {
      setProject((prev) => {
        if (pushUndo) {
          setUndoStack((stack) => [...stack.slice(-19), prev]);
          setRedoStack([]);
        }
        return {
          ...updater(prev),
          updatedAt: new Date().toISOString(),
        };
      });
    },
    [],
  );

  const handleUndo = () => {
    setUndoStack((stack) => {
      if (stack.length === 0) return stack;
      const previous = stack[stack.length - 1];
      setRedoStack((r) => [...r.slice(-19), project]);
      setProject(previous);
      if (!previous.scenes.some((s) => s.id === activeSceneId)) {
        setActiveSceneId(previous.scenes[0]?.id ?? '');
      }
      notify('Undid last change');
      return stack.slice(0, -1);
    });
  };

  const handleRedo = () => {
    setRedoStack((stack) => {
      if (stack.length === 0) return stack;
      const nextProj = stack[stack.length - 1];
      setUndoStack((u) => [...u.slice(-19), project]);
      setProject(nextProj);
      if (!nextProj.scenes.some((s) => s.id === activeSceneId)) {
        setActiveSceneId(nextProj.scenes[0]?.id ?? '');
      }
      notify('Redid change');
      return stack.slice(0, -1);
    });
  };

  const stopPlaybackAudio = useCallback(() => {
    triggeredClipsRef.current.clear();
    activeHtmlAudioRef.current.forEach((el) => {
      el.pause();
      el.currentTime = 0;
    });
    activeHtmlAudioRef.current = [];
  }, []);

  // Playback animation loop across scenes
  useEffect(() => {
    if (!isPlaying) {
      stopPlaybackAudio();
      return;
    }

    const totalDuration = getProjectTotalDuration(project.scenes);
    let activeIdx = Math.max(
      0,
      project.scenes.findIndex((s) => s.id === activeScene.id),
    );
    let globalStartOffset = 0;
    for (let i = 0; i < activeIdx; i++) {
      globalStartOffset += Math.max(0.5, project.scenes[i].duration);
    }
    let globalCursor = globalStartOffset + currentTime;
    let lastNow = performance.now();
    let rafId = 0;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;

    const tick = (now: number) => {
      const dt = ((now - lastNow) / 1000) * playbackSpeed;
      lastNow = now;
      const prevCursor = globalCursor;
      globalCursor += dt;

      if (globalCursor >= totalDuration) {
        if (loopPlayback) {
          globalCursor = 0;
          stopPlaybackAudio();
        } else {
          setIsPlaying(false);
          const lastScene = project.scenes[project.scenes.length - 1];
          setActiveSceneId(lastScene.id);
          setCurrentTime(lastScene.duration);
          return;
        }
      }

      const resolved = resolveSceneAtGlobalTime(project.scenes, globalCursor);
      if (resolved) {
        if (resolved.scene.id !== activeSceneId) {
          setActiveSceneId(resolved.scene.id);
        }
        setCurrentTime(resolved.localTime);

        // Trigger audio clips crossing playhead
        for (const clip of project.audioClips) {
          const effGain = resolveEffectiveClipGain(clip, project.audioMixer);
          if (effGain <= 0) continue;
          const clipKey = `${clip.id}`;
          if (triggeredClipsRef.current.has(clipKey)) continue;

          let clipGlobalStart = clip.startTime;
          if (clip.sceneId) {
            let offset = 0;
            for (const s of project.scenes) {
              if (s.id === clip.sceneId) break;
              offset += Math.max(0.5, s.duration);
            }
            clipGlobalStart = offset + clip.startTime;
          }

          if (clipGlobalStart >= prevCursor - 0.04 && clipGlobalStart <= globalCursor + 0.04) {
            triggeredClipsRef.current.add(clipKey);
            if (clip.sourceKind === 'sfx' && clip.sfxPreset && AudioCtx) {
              if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
              if (audioCtxRef.current.state === 'suspended') {
                void audioCtxRef.current.resume();
              }
              playSynthSfx(
                audioCtxRef.current,
                audioCtxRef.current.destination,
                clip.sfxPreset,
                audioCtxRef.current.currentTime,
                effGain,
              );
            } else if (clip.dataUrl) {
              const audio = new Audio(clip.dataUrl);
              audio.volume = clamp(effGain, 0, 1);
              audio.playbackRate = playbackSpeed;
              activeHtmlAudioRef.current.push(audio);
              void audio.play().catch(() => {});
            }
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    isPlaying,
    loopPlayback,
    playbackSpeed,
    project.scenes,
    project.audioClips,
    project.audioMixer,
    activeScene.id,
    activeSceneId,
    stopPlaybackAudio,
  ]);

  const updateActiveScene = (updater: (scene: Scene) => Scene, pushUndo = true) => {
    commitProject(
      (prev) => ({
        ...prev,
        scenes: prev.scenes.map((s) => (s.id === activeScene.id ? updater(s) : s)),
      }),
      pushUndo,
    );
  };

  const handleAddLayer = (layer: StudioLayer) => {
    updateActiveScene((scene) => ({
      ...scene,
      layers: [...scene.layers, layer],
    }));
    setSelectedLayerId(layer.id);
    setActiveTab('edit');
  };

  const handleChangeBackground = (background: SceneBackground) => {
    const isVehicleInterior =
      background.presetId === 'car-interior' ||
      background.presetId === 'tractor-interior' ||
      background.presetId === 'bus-interior';
    updateActiveScene((scene) => ({
      ...scene,
      background,
      camera: isVehicleInterior
        ? {
            zoom: scene.camera?.zoom ?? 1.06,
            panX: scene.camera?.panX ?? 0,
            panY: scene.camera?.panY ?? 0,
            motion: scene.camera?.motion ?? 'auto-context',
          }
        : scene.camera,
    }));
    if (isVehicleInterior) {
      notify('Interior scene + Cinematic Dynamic Camera active');
    }
  };

  const handleChangeWeather = (weather: WeatherEffectId) => {
    updateActiveScene((scene) => ({ ...scene, weather }));
  };

  const handleChangeStudioEffects = (patch: Partial<SceneStudioEffects>) => {
    updateActiveScene((scene) => ({
      ...scene,
      studioEffects: { ...(scene.studioEffects ?? {}), ...patch },
    }));
  };

  const handleUpdateLayerSkeletalOrProp = (
    layerId: string,
    patch: { skeletalClipId?: SkeletalClipId; handProps?: HandPropAttachment },
  ) => {
    updateActiveScene((scene) => ({
      ...scene,
      layers: scene.layers.map((layer) => {
        if (layer.id !== layerId) return layer;
        if (layer.kind === 'character' || layer.kind === 'image') {
          return {
            ...layer,
            ...(patch.skeletalClipId !== undefined ? { skeletalClipId: patch.skeletalClipId } : {}),
            ...(patch.handProps !== undefined ? { handProps: patch.handProps } : {}),
          };
        }
        return layer;
      }),
    }));
  };

  const handleUpdateCharacterCustom = (
    layerId: string,
    patch: {
      customPart?: CustomRigPart;
      customMouthPath?: string;
      skinColor?: string;
      bodyBuild?: 'slim' | 'average' | 'heavy' | 'child';
      angle?: 'front' | 'three-quarter' | 'side' | 'back';
      pose?: CharacterPose;
    },
  ) => {
    updateActiveScene((scene) => ({
      ...scene,
      layers: scene.layers.map((layer) => {
        if (layer.id !== layerId || layer.kind !== 'character') return layer;
        return {
          ...layer,
          ...(patch.customMouthPath !== undefined ? { customMouthPath: patch.customMouthPath } : {}),
          ...(patch.skinColor !== undefined ? { skinColor: patch.skinColor } : {}),
          ...(patch.bodyBuild !== undefined ? { bodyBuild: patch.bodyBuild } : {}),
          ...(patch.angle !== undefined ? { angle: patch.angle } : {}),
          ...(patch.pose !== undefined ? { pose: patch.pose } : {}),
          ...(patch.customPart
            ? {
                customParts: {
                  ...(layer.customParts ?? {}),
                  [patch.customPart.slot]: patch.customPart,
                },
              }
            : {}),
        };
      }),
    }));
  };

  const handleAttachHandProp = (propId: HandPropId) => {
    const target =
      activeScene.layers.find(
        (l) =>
          l.id === selectedLayerId &&
          (l.kind === 'character' || (l.kind === 'image' && Boolean(l.autoRig?.enabled))),
      ) ??
      activeScene.layers.find(
        (l) => l.kind === 'character' || (l.kind === 'image' && Boolean(l.autoRig?.enabled)),
      );
    if (!target || (target.kind !== 'character' && target.kind !== 'image')) {
      notify('Add a character first to attach a hand prop');
      return;
    }
    setSelectedLayerId(target.id);
    handleUpdateLayerSkeletalOrProp(target.id, {
      handProps: { ...(target.handProps ?? {}), right: propId },
      skeletalClipId: 'walk-right-prop',
    });
    notify(`Attached ${propId} to ${target.name}'s right hand socket`);
  };

  const handleChangeCamera = (camera: SceneCamera) => {
    updateActiveScene((scene) => ({ ...scene, camera }), false);
  };

  const handleChangeLighting = (lighting: SceneLightingPreset) => {
    updateActiveScene((scene) => ({ ...scene, lighting }));
    notify(`Scene Lighting: ${lighting.replace('-', ' ')}`);
  };

  const handleSetEmotionKeyframe = (
    layerId: string,
    time: number,
    expression: CharacterExpression,
  ) => {
    const snap = Math.round(time * 100) / 100;
    updateActiveScene((scene) => ({
      ...scene,
      layers: scene.layers.map((layer) => {
        if (layer.id !== layerId || layer.kind !== 'character') return layer;
        return {
          ...layer,
          expression,
          emotionKeyframes: [
            ...(layer.emotionKeyframes ?? []).filter((k) => Math.abs(k.time - snap) > 0.05),
            { id: makeId('emo'), time: snap, expression },
          ].sort((a, b) => a.time - b.time),
        };
      }),
    }));
    notify(`Set ${expression} keyframe @ ${snap.toFixed(2)}s`);
  };

  const handleDeleteEmotionKeyframe = (layerId: string, keyframeId: string) => {
    updateActiveScene((scene) => ({
      ...scene,
      layers: scene.layers.map((layer) =>
        layer.id === layerId && layer.kind === 'character'
          ? {
              ...layer,
              emotionKeyframes: (layer.emotionKeyframes ?? []).filter((k) => k.id !== keyframeId),
            }
          : layer,
      ),
    }));
  };

  const handleSetActionKeyframe = (layerId: string, time: number, pose: CharacterPose) => {
    const snap = Math.round(time * 100) / 100;
    updateActiveScene((scene) => ({
      ...scene,
      layers: scene.layers.map((layer) => {
        if (layer.id !== layerId || layer.kind !== 'character') return layer;
        return {
          ...layer,
          pose,
          actionKeyframes: [
            ...(layer.actionKeyframes ?? []).filter((k) => Math.abs(k.time - snap) > 0.05),
            { id: makeId('act'), time: snap, pose },
          ].sort((a, b) => a.time - b.time),
        };
      }),
    }));
    notify(`Action "${pose}" @ ${snap.toFixed(2)}s`);
  };

  const handleDeleteActionKeyframe = (layerId: string, keyframeId: string) => {
    updateActiveScene((scene) => ({
      ...scene,
      layers: scene.layers.map((layer) =>
        layer.id === layerId && layer.kind === 'character'
          ? {
              ...layer,
              actionKeyframes: (layer.actionKeyframes ?? []).filter((k) => k.id !== keyframeId),
            }
          : layer,
      ),
    }));
  };

  const handleChangeWalkPathPoint = (
    layerId: string,
    point: 'a' | 'b',
    x: number,
    y: number,
  ) => {
    updateActiveScene(
      (scene) => ({
        ...scene,
        layers: scene.layers.map((layer) => {
          if (layer.id !== layerId || !layer.walkPath) return layer;
          return {
            ...layer,
            walkPath:
              point === 'a'
                ? { ...layer.walkPath, startX: x, startY: y }
                : { ...layer.walkPath, endX: x, endY: y },
          };
        }),
      }),
      false,
    );
  };

  const handleToggleWeatherStack = (w: WeatherEffectId) => {
    updateActiveScene((scene) => {
      const base = scene.weatherStack ?? (scene.weather && scene.weather !== 'none' ? [scene.weather] : []);
      const exists = base.includes(w);
      const nextStack = exists ? base.filter((x) => x !== w) : [...base, w];
      return {
        ...scene,
        weather: nextStack[0] ?? 'none',
        weatherStack: nextStack,
      };
    });
  };

  const handleToggleVfxStack = (v: VfxEffectId) => {
    updateActiveScene((scene) => {
      const base =
        scene.vfxStack ??
        (scene.studioEffects?.vfx && scene.studioEffects.vfx !== 'none'
          ? [scene.studioEffects.vfx]
          : []);
      const exists = base.includes(v);
      const nextStack = exists ? base.filter((x) => x !== v) : [...base, v];
      return {
        ...scene,
        vfxStack: nextStack,
        studioEffects: { ...(scene.studioEffects ?? {}), vfx: nextStack[0] ?? 'none' },
      };
    });
  };

  const handleClearParticleStack = () => {
    updateActiveScene((scene) => ({
      ...scene,
      weather: 'none',
      weatherStack: [],
      vfxStack: [],
      studioEffects: { ...(scene.studioEffects ?? {}), vfx: 'none' },
    }));
    notify('Cleared Weather & VFX stack');
  };

  const handleChangeAudioMixer = (audioMixer: AudioMixerState) => {
    commitProject((prev) => ({ ...prev, audioMixer }), false);
  };

  const handleChangeAutoRigJoint = (
    layerId: string,
    jointKey: PuppetJointKey,
    next: PuppetJointPoint,
  ) => {
    updateActiveScene(
      (scene) => ({
        ...scene,
        layers: scene.layers.map((layer) => {
          if (layer.id !== layerId || layer.kind !== 'image' || !layer.autoRig) return layer;
          return {
            ...layer,
            autoRig: {
              ...layer.autoRig,
              joints: {
                ...layer.autoRig.joints,
                [jointKey]: next,
              },
            },
          };
        }),
      }),
      false,
    );
  };

  const handleChangeLayerBoneRotation = (
    layerId: string,
    boneId: SkeletalBoneId,
    deltaDeg: number,
  ) => {
    updateActiveScene(
      (scene) => ({
        ...scene,
        layers: scene.layers.map((layer) => {
          if (layer.id !== layerId) return layer;
          if (layer.kind === 'character') {
            return {
              ...layer,
              selectedBoneId: boneId,
              boneOverrides: {
                ...(layer.boneOverrides ?? {}),
                [boneId]: deltaDeg,
              },
            };
          }
          if (layer.kind === 'image' && layer.autoRig) {
            return {
              ...layer,
              autoRig: {
                ...layer.autoRig,
                selectedBoneId: boneId,
                boneOverrides: {
                  ...(layer.autoRig.boneOverrides ?? {}),
                  [boneId]: deltaDeg,
                },
              },
            };
          }
          return layer;
        }),
      }),
      false,
    );
  };

  const handleChangeLayerPelvisIK = (layerId: string, pelvisY: number) => {
    updateActiveScene(
      (scene) => ({
        ...scene,
        layers: scene.layers.map((layer) => {
          if (layer.id !== layerId || layer.kind !== 'character') return layer;
          return {
            ...layer,
            selectedBoneId: 'pelvis',
            rigOffsets: {
              headAngle: layer.rigOffsets?.headAngle ?? 0,
              leftArmAngle: layer.rigOffsets?.leftArmAngle ?? 0,
              rightArmAngle: layer.rigOffsets?.rightArmAngle ?? 0,
              pelvisY,
              blink: layer.rigOffsets?.blink,
              liveViseme: layer.rigOffsets?.liveViseme,
            },
          };
        }),
      }),
      false,
    );
  };

  const handleLayerTransformChange = (layerId: string, next: LayerTransform) => {
    updateActiveScene(
      (scene) => ({
        ...scene,
        layers: scene.layers.map((layer) => {
          if (layer.id !== layerId) return layer;
          const nearKf = layer.keyframes.find((kf) => Math.abs(kf.time - currentTime) <= 0.08);
          if (nearKf) {
            return {
              ...layer,
              keyframes: upsertKeyframe(layer.keyframes, {
                ...nearKf,
                ...next,
              }),
            };
          }
          return {
            ...layer,
            baseTransform: next,
          };
        }),
      }),
      false,
    );
  };

  const handleAddOrUpdateKeyframe = (layerId: string, easing: EasingMode) => {
    updateActiveScene((scene) => ({
      ...scene,
      layers: scene.layers.map((layer) => {
        if (layer.id !== layerId) return layer;
        const current = interpolateLayerTransform(layer, currentTime);
        return {
          ...layer,
          keyframes: upsertKeyframe(layer.keyframes, {
            id: makeId('kf'),
            time: Math.round(currentTime * 100) / 100,
            easing,
            ...current,
          }),
        };
      }),
    }));
    notify(`Saved keyframe at ${currentTime.toFixed(2)}s`);
  };

  const handleDeleteKeyframe = (layerId: string, keyframeId: string) => {
    updateActiveScene((scene) => ({
      ...scene,
      layers: scene.layers.map((layer) =>
        layer.id === layerId
          ? { ...layer, keyframes: removeKeyframeAt(layer.keyframes, keyframeId) }
          : layer,
      ),
    }));
    notify('Removed keyframe');
  };

  const handleMoveLayerOrder = (layerId: string, delta: -1 | 1) => {
    updateActiveScene((scene) => {
      const idx = scene.layers.findIndex((l) => l.id === layerId);
      const target = idx + delta;
      if (idx < 0 || target < 0 || target >= scene.layers.length) return scene;
      const copy = [...scene.layers];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return { ...scene, layers: copy };
    });
  };

  const handleDuplicateLayer = (layerId: string) => {
    const source = activeScene.layers.find((l) => l.id === layerId);
    if (!source) return;
    const cloned: StudioLayer = {
      ...structuredClone(source),
      id: makeId(source.kind),
      name: `${source.name} Copy`,
      baseTransform: {
        ...source.baseTransform,
        x: source.baseTransform.x + 40,
        y: source.baseTransform.y + 30,
      },
      keyframes: source.keyframes.map((kf) => ({ ...kf, id: makeId('kf') })),
    };
    updateActiveScene((scene) => ({ ...scene, layers: [...scene.layers, cloned] }));
    setSelectedLayerId(cloned.id);
    notify('Duplicated layer');
  };

  const handleDeleteLayer = (layerId: string) => {
    updateActiveScene((scene) => ({
      ...scene,
      layers: scene.layers.filter((l) => l.id !== layerId),
    }));
    if (selectedLayerId === layerId) setSelectedLayerId(null);
    notify('Deleted layer');
  };

  const handleAddScene = () => {
    const next = createEmptyScene(project.scenes.length + 1);
    commitProject((prev) => ({
      ...prev,
      scenes: [...prev.scenes, next],
    }));
    setActiveSceneId(next.id);
    setSelectedLayerId(null);
    setCurrentTime(0);
    notify(`Added ${next.name}`);
  };

  const handleDuplicateScene = (sceneId: string) => {
    const srcIdx = project.scenes.findIndex((s) => s.id === sceneId);
    if (srcIdx < 0) return;
    const src = project.scenes[srcIdx];
    const nextSceneId = makeId('scene');
    const copy: Scene = {
      ...structuredClone(src),
      id: nextSceneId,
      name: `${src.name} (Copy)`,
      layers: src.layers.map((l) => ({
        ...l,
        id: makeId(l.kind),
        keyframes: l.keyframes.map((kf) => ({ ...kf, id: makeId('kf') })),
      })),
    };
    const clonedSceneAudio = project.audioClips
      .filter((c) => c.sceneId === src.id)
      .map((c) => ({ ...structuredClone(c), id: makeId('aud'), sceneId: nextSceneId }));
    commitProject((prev) => {
      const nextScenes = [...prev.scenes];
      nextScenes.splice(srcIdx + 1, 0, copy);
      return {
        ...prev,
        scenes: nextScenes,
        audioClips: [...prev.audioClips, ...clonedSceneAudio],
      };
    });
    setActiveSceneId(copy.id);
    setCurrentTime(0);
    notify(`Duplicated "${src.name}" into next timeline clip`);
  };

  const handleDeleteScene = (sceneId: string) => {
    if (project.scenes.length <= 1) return;
    commitProject((prev) => {
      const remaining = prev.scenes.filter((s) => s.id !== sceneId);
      if (activeSceneId === sceneId && remaining[0]) {
        setActiveSceneId(remaining[0].id);
        setCurrentTime(0);
      }
      return { ...prev, scenes: remaining };
    });
    notify('Deleted scene');
  };

  const handleAddAudioClip = (clip: AudioClip) => {
    commitProject((prev) => ({
      ...prev,
      audioClips: [...prev.audioClips, clip],
    }));
  };

  const handleUpdateAudioClip = (
    clipId: string,
    updater: (clip: AudioClip) => AudioClip,
  ) => {
    commitProject((prev) => ({
      ...prev,
      audioClips: prev.audioClips.map((c) => (c.id === clipId ? updater(c) : c)),
    }));
  };

  const handleDeleteAudioClip = (clipId: string) => {
    commitProject((prev) => ({
      ...prev,
      audioClips: prev.audioClips.filter((c) => c.id !== clipId),
    }));
    notify('Removed audio clip');
  };

  const handleApplyCharacterAnimation = (
    layerId: string,
    preset: AnimationActionPreset,
  ) => {
    let targetName = 'Character';
    updateActiveScene((scene) => {
      let chosenTool = preset.interactTool ?? 'none';
      const matchingProp =
        chosenTool !== 'none'
          ? scene.layers.find((l) => l.kind === 'prop' && l.presetId === chosenTool) ??
            (preset.id === 'dig'
              ? scene.layers.find((l) => l.kind === 'prop' && l.presetId === 'pickaxe')
              : undefined)
          : undefined;
      if (matchingProp && matchingProp.kind === 'prop') {
        chosenTool =
          matchingProp.presetId === 'pickaxe' ? 'pickaxe' : chosenTool;
      }

      return {
        ...scene,
        layers: scene.layers.map((layer) => {
          if (layer.id !== layerId || layer.kind !== 'character') return layer;
          targetName = layer.name;
          return {
            ...layer,
            pose: preset.pose,
            expression: preset.expression,
            animateTalk: preset.animateTalk,
            horrorReactive: preset.horrorReactive ?? false,
            handPose: preset.handPose ?? (preset.pose === 'namaste' ? 'namaste' : layer.handPose),
            interactTool: chosenTool,
            interactTint:
              matchingProp && matchingProp.kind === 'prop'
                ? matchingProp.tintColor
                : layer.interactTint,
          };
        }),
      };
    });
    notify(`Applied "${preset.label}" to ${targetName}`);
  };

  const handleInteractPropWithCharacter = (propLayerId: string) => {
    const propLayer = activeScene.layers.find(
      (l) => l.id === propLayerId && l.kind === 'prop',
    );
    if (!propLayer || propLayer.kind !== 'prop') return;
    const mapping = getPoseForProp(propLayer.presetId);
    if (!mapping) return;

    const characters = activeScene.layers.filter((l) => l.kind === 'character');
    if (characters.length === 0) {
      notify('Add a character first to interact with this prop');
      return;
    }
    const targetChar = characters.reduce((best, c) => {
      const db = Math.hypot(
        c.baseTransform.x - propLayer.baseTransform.x,
        c.baseTransform.y - propLayer.baseTransform.y,
      );
      const da = Math.hypot(
        best.baseTransform.x - propLayer.baseTransform.x,
        best.baseTransform.y - propLayer.baseTransform.y,
      );
      return db < da ? c : best;
    }, characters[0]);

    updateActiveScene((scene) => ({
      ...scene,
      layers: scene.layers
        .filter((l) => l.id !== propLayer.id)
        .map((l) =>
          l.id === targetChar.id && l.kind === 'character'
            ? {
                ...l,
                pose: mapping.pose,
                interactTool: mapping.tool,
                interactTint: propLayer.tintColor,
                baseTransform: {
                  ...l.baseTransform,
                  x: propLayer.baseTransform.x,
                  y: propLayer.baseTransform.y,
                },
              }
            : l,
        ),
    }));
    setSelectedLayerId(targetChar.id);
    notify(`${targetChar.name} is now interacting with ${propLayer.name}`);
  };

  const handleUpdateCharacterRig = (layerId: string, rig: CharacterRigOffsets) => {
    updateActiveScene(
      (scene) => ({
        ...scene,
        layers: scene.layers.map((layer) =>
          layer.id === layerId && layer.kind === 'character'
            ? { ...layer, rigOffsets: rig }
            : layer,
        ),
      }),
      false,
    );
  };

  const handleUpdateCharacterMocap = (
    layerId: string,
    patch: {
      mocapClipId?: string | null;
      customMocapClip?: MocapClip | null;
      autoSyncMotion?: boolean;
    },
  ) => {
    updateActiveScene((scene) => ({
      ...scene,
      layers: scene.layers.map((layer) =>
        layer.id === layerId && layer.kind === 'character' ? { ...layer, ...patch } : layer,
      ),
    }));
  };

  const handleResetProject = () => {
    const starter = createStarterProject();
    setProject(starter);
    setUndoStack([]);
    setActiveSceneId(starter.scenes[0].id);
    setSelectedLayerId(starter.scenes[0].layers[2]?.id ?? null);
    setCurrentTime(0);
    setIsPlaying(false);
    notify('Reset to starter project');
  };

  return (
    <div className="studio-shell">
      <header className="top-bar">
        <div className="brand-group">
          <div className="brand-badge">
            <Clapperboard size={18} />
          </div>
          <input
            className="project-title-input"
            value={project.title}
            onChange={(e) =>
              commitProject((prev) => ({ ...prev, title: e.target.value }), false)
            }
            aria-label="Project title"
          />
        </div>

        <div className="top-actions">
          <select
            className="aspect-select"
            value={project.aspectRatio}
            onChange={(e) =>
              commitProject((prev) => ({
                ...prev,
                aspectRatio: e.target.value as AspectRatio,
              }))
            }
            aria-label="Aspect ratio"
          >
            <option value="16:9">16:9 Wide</option>
            <option value="9:16">9:16 Reels</option>
            <option value="1:1">1:1 Square</option>
          </select>
          <button
            type="button"
            className={`icon-btn ${showGrid ? 'active' : ''}`}
            title="Toggle rule-of-thirds grid"
            onClick={() => setShowGrid((g) => !g)}
          >
            <Grid size={16} />
          </button>
          <button
            type="button"
            className="icon-btn"
            title="Undo"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
          >
            <Undo2 size={16} />
          </button>
          <button
            type="button"
            className="icon-btn"
            title="Redo"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
          >
            <Redo2 size={16} />
          </button>
          <button
            type="button"
            className={`icon-btn update-btn ${updateInfo?.hasUpdate ? 'has-update' : ''}`}
            title={updateInfo?.hasUpdate ? `Update available: ${updateInfo.tagName}` : 'Check for updates'}
            onClick={async () => {
              try {
                const res = await checkForGitHubUpdate();
                setUpdateInfo(res);
              } catch {
                if (!updateInfo) {
                  const cur = await getInstalledAppVersion();
                  setUpdateInfo({
                    hasUpdate: false,
                    currentVersionCode: cur.versionCode,
                    currentVersionName: cur.versionName,
                    remoteVersionCode: cur.versionCode,
                    tagName: `v${cur.versionName}`,
                    releaseName: 'Offline or check failed',
                    notes: 'Please check your internet connection and tap Check Again.',
                    apkUrl: null,
                    apkSizeBytes: 0,
                    releaseHtmlUrl: `https://github.com/${GITHUB_REPO}/releases`,
                  });
                }
              }
              setShowUpdateModal(true);
            }}
          >
            <RefreshCw size={15} />
            {updateInfo?.hasUpdate && <span className="update-dot" />}
          </button>
          <button
            type="button"
            className="btn btn-secondary small"
            title="Toggle Fast Proxy Preview vs 1080p HD Preview (Exports always render at 1080p HD)"
            onClick={() => {
              const next: PerformanceProxyMode =
                proxyMode === 'fast-preview' ? 'hd-1080p' : 'fast-preview';
              setProxyMode(next);
              notify(
                next === 'fast-preview'
                  ? 'Proxy Mode: Fast Preview (Optimized for 4GB Android RAM)'
                  : 'Proxy Mode: Sharp HD Preview',
              );
            }}
          >
            {proxyMode === 'fast-preview' ? 'Proxy: Fast' : 'Proxy: HD'}
          </button>
          <button
            type="button"
            className="btn btn-primary small"
            onClick={() => {
              setIsPlaying(false);
              setShowExport(true);
            }}
          >
            <Download size={14} /> <span>Export</span>
          </button>
        </div>
      </header>

      <main className="workspace-main">
        <section className="stage-pane">
          <StageCanvas
            scene={activeScene}
            aspectRatio={project.aspectRatio}
            currentTime={currentTime}
            isPlaying={isPlaying}
            selectedLayerId={selectedLayerId}
            showGrid={showGrid}
            proxyMode={proxyMode}
            audioClips={project.audioClips}
            sceneGlobalOffset={sceneGlobalOffset}
            onSelectLayer={(id) => {
              setSelectedLayerId(id);
              if (id) setActiveTab('edit');
            }}
            onChangeLayerTransform={handleLayerTransformChange}
            onChangeLayerAutoRigJoint={handleChangeAutoRigJoint}
            onChangeLayerBoneRotation={handleChangeLayerBoneRotation}
            onChangeLayerPelvisIK={handleChangeLayerPelvisIK}
            onChangeWalkPathPoint={handleChangeWalkPathPoint}
          />

          <div className="transport-bar">
            <button
              type="button"
              className="btn btn-primary small"
              onClick={() => setIsPlaying((p) => !p)}
            >
              {isPlaying ? <Pause size={15} /> : <Play size={15} />}
              <span>{isPlaying ? 'Pause' : 'Play'}</span>
            </button>

            <input
              type="range"
              className="transport-slider"
              min="0"
              max={activeScene.duration}
              step="0.02"
              value={Math.min(currentTime, activeScene.duration)}
              onChange={(e) => {
                setIsPlaying(false);
                setCurrentTime(parseFloat(e.target.value));
              }}
              aria-label="Playback scrubber"
            />

            <span className="time-readout">
              {currentTime.toFixed(1)}s / {activeScene.duration.toFixed(1)}s
            </span>

            <button
              type="button"
              className={`icon-btn ${loopPlayback ? 'active' : ''}`}
              title="Loop playback"
              onClick={() => setLoopPlayback((l) => !l)}
            >
              <Repeat size={15} />
            </button>

            <button
              type="button"
              className="icon-btn"
              title="Zoom out camera"
              onClick={() => {
                const cur = activeScene.camera ?? { zoom: 1, panX: 0, panY: 0 };
                handleChangeCamera({
                  ...cur,
                  zoom: Math.max(1, Math.round((cur.zoom - 0.2) * 100) / 100),
                });
              }}
            >
              <ZoomOut size={15} />
            </button>
            <button
              type="button"
              className="icon-btn"
              title="Zoom in camera"
              onClick={() => {
                const cur = activeScene.camera ?? { zoom: 1, panX: 0, panY: 0 };
                handleChangeCamera({
                  ...cur,
                  zoom: Math.min(2.5, Math.round((cur.zoom + 0.2) * 100) / 100),
                });
              }}
            >
              <ZoomIn size={15} />
            </button>

            <select
              className="speed-select"
              value={playbackSpeed}
              onChange={(e) => setPlaybackSpeed(parseFloat(e.target.value))}
              aria-label="Playback speed"
            >
              <option value="0.5">0.5x</option>
              <option value="1">1x</option>
              <option value="1.5">1.5x</option>
              <option value="2">2x</option>
            </select>
          </div>
        </section>

        <aside className="dock-pane">
          <nav className="dock-tabs" aria-label="Studio tools">
            <button
              type="button"
              className={`dock-tab ${activeTab === 'add' ? 'active' : ''}`}
              onClick={() => setActiveTab('add')}
            >
              <PlusSquare size={15} /> <span>Add</span>
            </button>
            <button
              type="button"
              className={`dock-tab ${activeTab === 'animate' ? 'active' : ''}`}
              onClick={() => setActiveTab('animate')}
            >
              <Sparkles size={15} /> <span>Animate</span>
            </button>
            <button
              type="button"
              className={`dock-tab ${activeTab === 'edit' ? 'active' : ''}`}
              onClick={() => setActiveTab('edit')}
            >
              <Sliders size={15} /> <span>Edit</span>
            </button>
            <button
              type="button"
              className={`dock-tab ${activeTab === 'timeline' ? 'active' : ''}`}
              onClick={() => setActiveTab('timeline')}
            >
              <Film size={15} /> <span>Timeline</span>
            </button>
            <button
              type="button"
              className={`dock-tab ${activeTab === 'audio' ? 'active' : ''}`}
              onClick={() => setActiveTab('audio')}
            >
              <Music size={15} /> <span>Audio</span>
            </button>
          </nav>

          <div className="dock-body">
            {activeTab === 'add' && (
              <AssetDrawer
                aspectRatio={project.aspectRatio}
                background={activeScene.background}
                lighting={activeScene.lighting ?? 'warm-day'}
                weather={activeScene.weather ?? 'none'}
                weatherStack={activeScene.weatherStack}
                vfxStack={activeScene.vfxStack}
                studioEffects={activeScene.studioEffects}
                onAddLayer={handleAddLayer}
                onChangeBackground={handleChangeBackground}
                onChangeLighting={handleChangeLighting}
                onChangeWeather={handleChangeWeather}
                onToggleWeatherStack={handleToggleWeatherStack}
                onToggleVfxStack={handleToggleVfxStack}
                onClearParticleStack={handleClearParticleStack}
                onChangeStudioEffects={handleChangeStudioEffects}
                onAttachHandProp={handleAttachHandProp}
                onNotify={notify}
              />
            )}

            {activeTab === 'animate' && (
              <AnimationsPanel
                layers={activeScene.layers}
                selectedLayerId={selectedLayerId}
                isPlaying={isPlaying}
                onSelectLayer={(id) => setSelectedLayerId(id)}
                onApplyCharacterAnimation={handleApplyCharacterAnimation}
                onUpdateCharacterMocap={handleUpdateCharacterMocap}
                onUpdateLayerSkeletalOrProp={handleUpdateLayerSkeletalOrProp}
                onUpdateCharacterCustom={handleUpdateCharacterCustom}
                onOpenCamTracker={(id) => {
                  setIsPlaying(false);
                  setCamTrackerLayerId(id);
                }}
                onTogglePlay={() => setIsPlaying((p) => !p)}
                onNotify={notify}
              />
            )}

            {activeTab === 'edit' && (
              <InspectorPanel
                layer={selectedLayer}
                currentTime={currentTime}
                sceneDuration={activeScene.duration}
                camera={activeScene.camera ?? { zoom: 1, panX: 0, panY: 0 }}
                lighting={activeScene.lighting ?? 'warm-day'}
                background={activeScene.background}
                audioClips={project.audioClips}
                onChangeCamera={handleChangeCamera}
                onChangeLighting={handleChangeLighting}
                onChangeBackground={handleChangeBackground}
                onUpdateLayer={(updater) => {
                  if (!selectedLayer) return;
                  updateActiveScene((scene) => ({
                    ...scene,
                    layers: scene.layers.map((l) =>
                      l.id === selectedLayer.id ? updater(l) : l,
                    ),
                  }));
                }}
                onTransformChange={handleLayerTransformChange}
                onAddOrUpdateKeyframe={handleAddOrUpdateKeyframe}
                onDeleteKeyframe={handleDeleteKeyframe}
                onMoveLayerOrder={handleMoveLayerOrder}
                onDuplicateLayer={handleDuplicateLayer}
                onDeleteLayer={handleDeleteLayer}
                onInteractPropWithCharacter={handleInteractPropWithCharacter}
              />
            )}

            {activeTab === 'timeline' && (
              <TimelinePanel
                scenes={project.scenes}
                activeSceneId={activeScene.id}
                currentTime={currentTime}
                selectedLayerId={selectedLayerId}
                audioClips={project.audioClips}
                sceneGlobalOffset={sceneGlobalOffset}
                onSelectScene={(id) => {
                  setIsPlaying(false);
                  setActiveSceneId(id);
                  setCurrentTime(0);
                  setSelectedLayerId(null);
                }}
                onAddScene={handleAddScene}
                onDuplicateScene={handleDuplicateScene}
                onDeleteScene={handleDeleteScene}
                onChangeSceneDuration={(id, dur) => {
                  commitProject((prev) => ({
                    ...prev,
                    scenes: prev.scenes.map((s) =>
                      s.id === id ? { ...s, duration: dur } : s,
                    ),
                  }));
                }}
                onScrubTime={(t) => {
                  setIsPlaying(false);
                  setCurrentTime(t);
                }}
                onSelectLayer={(id) => {
                  setSelectedLayerId(id);
                }}
                onSetEmotionKeyframe={handleSetEmotionKeyframe}
                onDeleteEmotionKeyframe={handleDeleteEmotionKeyframe}
                onSetActionKeyframe={handleSetActionKeyframe}
                onDeleteActionKeyframe={handleDeleteActionKeyframe}
                onMoveLayerOrder={handleMoveLayerOrder}
                onDuplicateLayer={handleDuplicateLayer}
                onDeleteLayer={handleDeleteLayer}
                onToggleLayerVisible={(id) =>
                  updateActiveScene((scene) => ({
                    ...scene,
                    layers: scene.layers.map((l) =>
                      l.id === id ? { ...l, visible: !l.visible } : l,
                    ),
                  }))
                }
                onToggleLayerLocked={(id) =>
                  updateActiveScene((scene) => ({
                    ...scene,
                    layers: scene.layers.map((l) =>
                      l.id === id ? { ...l, locked: !l.locked } : l,
                    ),
                  }))
                }
                onToggleLayerAudioMute={(id) =>
                  updateActiveScene((scene) => ({
                    ...scene,
                    layers: scene.layers.map((l) =>
                      l.id === id && l.kind === 'character'
                        ? { ...l, animateTalk: !l.animateTalk }
                        : l,
                    ),
                  }))
                }
                onAddCameraKeyframe={(t) => {
                  const snap = Math.round(t * 100) / 100;
                  const cam = activeScene.camera ?? { zoom: 1, panX: 0, panY: 0 };
                  const existing = (cam.cameraKeyframes ?? []).filter(
                    (k) => Math.abs(k.time - snap) > 0.05,
                  );
                  handleChangeCamera({
                    ...cam,
                    cameraKeyframes: [
                      ...existing,
                      { time: snap, zoom: cam.zoom, panX: cam.panX, panY: cam.panY },
                    ].sort((a, b) => a.time - b.time),
                  });
                  notify(`Saved Camera Keyframe @ ${snap.toFixed(2)}s`);
                }}
                onDeleteCameraKeyframe={(idx) => {
                  const cam = activeScene.camera ?? { zoom: 1, panX: 0, panY: 0 };
                  handleChangeCamera({
                    ...cam,
                    cameraKeyframes: (cam.cameraKeyframes ?? []).filter((_, i) => i !== idx),
                  });
                }}
                onChangeSceneTransition={(transition) =>
                  handleChangeStudioEffects({ transition })
                }
              />
            )}

            {activeTab === 'audio' && (
              <AudioPanel
                audioClips={project.audioClips}
                audioMixer={project.audioMixer}
                activeSceneId={activeScene.id}
                currentTime={currentTime}
                onAddClip={handleAddAudioClip}
                onUpdateClip={handleUpdateAudioClip}
                onDeleteClip={handleDeleteAudioClip}
                onChangeAudioMixer={handleChangeAudioMixer}
                onNotify={notify}
              />
            )}
          </div>
        </aside>
      </main>

      {showExport && (
        <ExportModal
          project={project}
          activeScene={activeScene}
          currentTime={currentTime}
          onImportProject={(loaded) => {
            setProject(loaded);
            setActiveSceneId(loaded.scenes[0]?.id ?? '');
            setSelectedLayerId(null);
            setCurrentTime(0);
          }}
          onResetProject={handleResetProject}
          onClose={() => setShowExport(false)}
          onNotify={notify}
        />
      )}

      {showUpdateModal && updateInfo && (
        <UpdateModal
          updateInfo={updateInfo}
          onRefreshCheck={async () => {
            const res = await checkForGitHubUpdate();
            setUpdateInfo(res);
          }}
          onDismiss={() => {
            if (updateInfo.hasUpdate) {
              window.sessionStorage.setItem('tooncraft:dismissed-update', updateInfo.tagName);
            }
            setShowUpdateModal(false);
          }}
          onNotify={notify}
        />
      )}

      {camTrackerLayerId && (() => {
        const target = activeScene.layers.find(
          (l): l is CharacterLayer => l.id === camTrackerLayerId && l.kind === 'character',
        );
        if (!target) return null;
        return (
          <CamTrackerModal
            character={target}
            onUpdateRig={handleUpdateCharacterRig}
            onClose={() => setCamTrackerLayerId(null)}
            onNotify={notify}
          />
        );
      })()}

      {toast && <div className="toast-banner">{toast}</div>}
    </div>
  );
}

export default App;
