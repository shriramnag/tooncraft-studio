import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  Flame,
  FlipHorizontal,
  KeyRound,
  Lock,
  Trash2,
  Unlock,
} from 'lucide-react';
import type {
  ActorEyeStyle,
  ActorFacialHair,
  AudioClip,
  BubbleStyle,
  CameraMotionId,
  CharacterAngle,
  CharacterBodyBuild,
  CharacterExpression,
  CharacterHeadwear,
  CharacterOutfit,
  CharacterPose,
  EasingMode,
  EyebrowRigStyle,
  EyeGazeDirection,
  HandGesturePose,
  HeadNodMode,
  HorrorCameraFilters,
  InteractToolId,
  LayerMask,
  LayerTransform,
  PuppetAutoRig,
  SceneBackground,
  SceneCamera,
  SceneLightingPreset,
  SkeletalBoneId,
  SpriteMotion,
  StudioLayer,
  TailDirection,
} from '../types/studio';
import { interpolateLayerTransform } from '../engine/animation';
import { KeyframeCurveEditor, type BezierTuple } from './KeyframeCurveEditor';
import { HAND_GESTURE_OPTIONS } from '../engine/characterAssembler';
import {
  CAMERA_MOTION_OPTIONS,
  CHARACTER_HEADWEAR_OPTIONS,
  CHARACTER_OUTFIT_OPTIONS,
  createDefaultPuppetAutoRig,
  getPoseForProp,
  INTERACT_TOOL_OPTIONS,
  makeId,
  SCENE_LIGHTING_OPTIONS,
  toggleDayNightBackgroundPreset,
} from '../engine/library';
import { BONE_DISPLAY_NAMES } from '../engine/skeletalRig';
import {
  BODY_BUILD_OPTIONS,
  CHARACTER_ANGLE_OPTIONS,
  EMOTION_KEYFRAME_PRESETS,
  EYEBROW_RIG_OPTIONS,
  EYE_STYLE_OPTIONS,
  FACIAL_HAIR_OPTIONS,
  HEAD_NOD_OPTIONS,
  HEAD_TURN_OPTIONS,
  MASK_SHAPE_OPTIONS,
  resolveHeadTurnAtTime,
  SKIN_TONE_SWATCHES,
} from '../engine/studioPro';

interface InspectorPanelProps {
  layer: StudioLayer | null;
  currentTime: number;
  sceneDuration: number;
  camera: SceneCamera;
  lighting?: SceneLightingPreset;
  background?: SceneBackground;
  audioClips: AudioClip[];
  onChangeCamera: (camera: SceneCamera) => void;
  onChangeLighting?: (lighting: SceneLightingPreset) => void;
  onChangeBackground?: (bg: SceneBackground) => void;
  onUpdateLayer: (updater: (layer: StudioLayer) => StudioLayer) => void;
  onTransformChange: (layerId: string, next: LayerTransform) => void;
  onAddOrUpdateKeyframe: (layerId: string, easing: EasingMode) => void;
  onDeleteKeyframe: (layerId: string, keyframeId: string) => void;
  onMoveLayerOrder: (layerId: string, delta: -1 | 1) => void;
  onDuplicateLayer: (layerId: string) => void;
  onDeleteLayer: (layerId: string) => void;
  onInteractPropWithCharacter?: (propLayerId: string) => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  layer,
  currentTime,
  sceneDuration,
  camera,
  lighting = 'warm-day',
  background,
  audioClips,
  onChangeCamera,
  onChangeLighting,
  onChangeBackground,
  onUpdateLayer,
  onTransformChange,
  onAddOrUpdateKeyframe,
  onDeleteKeyframe,
  onMoveLayerOrder,
  onDuplicateLayer,
  onDeleteLayer,
  onInteractPropWithCharacter,
}) => {
  const voiceClips = audioClips.filter((c) => c.mouthEnvelope && c.mouthEnvelope.length > 0);

  const renderCameraFiltersSection = () => {
    const f = camera.filters ?? {};
    const toggle = (key: keyof HorrorCameraFilters) =>
      onChangeCamera({
        ...camera,
        filters: { ...f, [key]: !f[key] },
      });
    return (
      <section className="tool-section">
        {onChangeLighting && (
          <div style={{ marginBottom: 10 }}>
            <div className="section-title" style={{ marginBottom: 6 }}>
              <span>Scene Atmosphere &amp; Lighting Grade</span>
            </div>
            <div className="chip-row">
              {SCENE_LIGHTING_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  title={opt.desc}
                  className={`cat-pill ${lighting === opt.id ? 'active' : ''}`}
                  onClick={() => onChangeLighting(opt.id)}
                >
                  {opt.name}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="section-between">
          <div className="section-title">
            <Flame size={15} />
            <span>Horror Scene Camera Filters</span>
          </div>
          {background && onChangeBackground && (
            <button
              type="button"
              className="btn btn-secondary small"
              onClick={() =>
                onChangeBackground({
                  presetId: toggleDayNightBackgroundPreset(background.presetId),
                  solidColor: background.solidColor,
                  customImageSrc: undefined,
                })
              }
            >
              Day / Haunted Night
            </button>
          )}
        </div>
        <div className="chip-row">
          {(
            [
              ['darkVignette', 'Dark Vignette'],
              ['fogMist', 'Fog / Mist'],
              ['spookyNightTint', 'Night Tint'],
              ['fearShake', 'Fear Shake'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`cat-pill ${f[key] ? 'active' : ''}`}
              onClick={() => toggle(key)}
            >
              {f[key] ? `✓ ${label}` : `+ ${label}`}
            </button>
          ))}
        </div>
      </section>
    );
  };

  if (!layer) {
    return (
      <div className="panel-scroll">
        <div className="empty-state">
          <p>Tap any character, prop, bubble, or sticker on the canvas to edit it — or adjust Scene Camera below.</p>
        </div>
        <section className="tool-section">
          <div className="section-between">
            <span className="section-title">Scene Camera ({camera.zoom.toFixed(2)}x)</span>
            <div className="chip-row">
              <button
                type="button"
                className={`cat-pill ${camera.motion === 'auto-dialog-focus' ? 'active' : ''}`}
                title="Smoothly zoom & pan toward whichever character is currently speaking"
                onClick={() =>
                  onChangeCamera({
                    ...camera,
                    motion:
                      camera.motion === 'auto-dialog-focus' ? 'auto-context' : 'auto-dialog-focus',
                  })
                }
              >
                Auto Dialog Focus
              </button>
              <button
                type="button"
                className="btn btn-secondary small"
                onClick={() =>
                  onChangeCamera({ zoom: 1, panX: 0, panY: 0, motion: 'auto-context' })
                }
              >
                Fit Reset
              </button>
            </div>
          </div>
          <label className="select-field" style={{ marginBottom: 8 }}>
            <span>Dynamic Camera Motion</span>
            <select
              value={camera.motion ?? 'auto-context'}
              onChange={(e) =>
                onChangeCamera({ ...camera, motion: e.target.value as CameraMotionId })
              }
            >
              {CAMERA_MOTION_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.name}
                </option>
              ))}
            </select>
          </label>
          <div className="slider-grid">
            <label className="slider-field">
              <span>Zoom ({camera.zoom.toFixed(2)}x)</span>
              <input
                type="range"
                min="1"
                max="2.5"
                step="0.05"
                value={camera.zoom}
                onChange={(e) => onChangeCamera({ ...camera, zoom: parseFloat(e.target.value) })}
              />
            </label>
            <label className="slider-field">
              <span>Pan X ({Math.round(camera.panX * 100)}%)</span>
              <input
                type="range"
                min="-0.4"
                max="0.4"
                step="0.02"
                value={camera.panX}
                onChange={(e) => onChangeCamera({ ...camera, panX: parseFloat(e.target.value) })}
              />
            </label>
            <label className="slider-field">
              <span>Pan Y ({Math.round(camera.panY * 100)}%)</span>
              <input
                type="range"
                min="-0.4"
                max="0.4"
                step="0.02"
                value={camera.panY}
                onChange={(e) => onChangeCamera({ ...camera, panY: parseFloat(e.target.value) })}
              />
            </label>
            <label className="slider-field">
              <span>Camera Shake ({Math.round((camera.shakeIntensity ?? 0) * 100)}%)</span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={camera.shakeIntensity ?? 0}
                onChange={(e) =>
                  onChangeCamera({ ...camera, shakeIntensity: parseFloat(e.target.value) })
                }
              />
            </label>
            <label className="slider-field">
              <span>Depth of Field / DOF ({Math.round((camera.dofBlur ?? 0) * 100)}%)</span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={camera.dofBlur ?? 0}
                onChange={(e) =>
                  onChangeCamera({ ...camera, dofBlur: parseFloat(e.target.value) })
                }
              />
            </label>
          </div>
          <div className="chip-row" style={{ marginTop: 8 }}>
            <button
              type="button"
              className="btn btn-primary small"
              onClick={() => {
                const snap = Math.round(currentTime * 100) / 100;
                const existing = (camera.cameraKeyframes ?? []).filter(
                  (k) => Math.abs(k.time - snap) > 0.05,
                );
                onChangeCamera({
                  ...camera,
                  cameraKeyframes: [
                    ...existing,
                    { time: snap, zoom: camera.zoom, panX: camera.panX, panY: camera.panY },
                  ].sort((a, b) => a.time - b.time),
                });
              }}
            >
              <KeyRound size={13} /> + Camera Keyframe ({currentTime.toFixed(2)}s)
            </button>
            {(camera.cameraKeyframes?.length ?? 0) > 0 && (
              <button
                type="button"
                className="btn btn-secondary small"
                onClick={() => onChangeCamera({ ...camera, cameraKeyframes: [] })}
              >
                Clear ({camera.cameraKeyframes?.length})
              </button>
            )}
          </div>
          {(camera.cameraKeyframes?.length ?? 0) > 0 && (
            <div className="kf-pill-row" style={{ marginTop: 6 }}>
              {camera.cameraKeyframes!.map((ckf, idx) => (
                <button
                  key={`${ckf.time}-${idx}`}
                  type="button"
                  className="kf-pill"
                  title="Tap to remove camera keyframe"
                  onClick={() =>
                    onChangeCamera({
                      ...camera,
                      cameraKeyframes: camera.cameraKeyframes!.filter((_, i) => i !== idx),
                    })
                  }
                >
                  {ckf.time.toFixed(2)}s ({ckf.zoom.toFixed(1)}x) ✕
                </button>
              ))}
            </div>
          )}
        </section>
        {renderCameraFiltersSection()}
      </div>
    );
  }

  const tr = interpolateLayerTransform(layer, currentTime);
  const nearKeyframe = layer.keyframes.find((kf) => Math.abs(kf.time - currentTime) <= 0.08);

  return (
    <div className="panel-scroll">
      <div className="inspector-header">
        <input
          className="text-input compact"
          value={layer.name}
          onChange={(e) => onUpdateLayer((prev) => ({ ...prev, name: e.target.value }))}
          aria-label="Layer name"
        />
        <div className="icon-actions">
          <button
            type="button"
            className={`icon-btn ${layer.flipX ? 'active' : ''}`}
            title={layer.flipX ? 'Flip horizontal (Facing Left)' : 'Flip horizontal (Facing Right)'}
            onClick={() => onUpdateLayer((prev) => ({ ...prev, flipX: !prev.flipX }))}
          >
            <FlipHorizontal size={16} />
          </button>
          <button
            type="button"
            className="icon-btn"
            title={layer.visible ? 'Hide' : 'Show'}
            onClick={() => onUpdateLayer((prev) => ({ ...prev, visible: !prev.visible }))}
          >
            {layer.visible ? <Eye size={16} /> : <EyeOff size={16} />}
          </button>
          <button
            type="button"
            className="icon-btn"
            title={layer.locked ? 'Unlock' : 'Lock'}
            onClick={() => onUpdateLayer((prev) => ({ ...prev, locked: !prev.locked }))}
          >
            {layer.locked ? <Lock size={16} /> : <Unlock size={16} />}
          </button>
          <button
            type="button"
            className="icon-btn"
            title="Send backward"
            onClick={() => onMoveLayerOrder(layer.id, -1)}
          >
            <ArrowDown size={16} />
          </button>
          <button
            type="button"
            className="icon-btn"
            title="Bring forward"
            onClick={() => onMoveLayerOrder(layer.id, 1)}
          >
            <ArrowUp size={16} />
          </button>
          <button
            type="button"
            className="icon-btn"
            title="Duplicate"
            onClick={() => onDuplicateLayer(layer.id)}
          >
            <Copy size={16} />
          </button>
          <button
            type="button"
            className="icon-btn danger"
            title="Delete layer"
            onClick={() => onDeleteLayer(layer.id)}
          >
            <Trash2 size={16} />
          </button>
        </div>
      </div>

      <section className="tool-section">
        <div className="section-title">
          <KeyRound size={15} />
          <span>Keyframe Animation ({currentTime.toFixed(2)}s / {sceneDuration.toFixed(1)}s)</span>
        </div>
        <div className="chip-row">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => onAddOrUpdateKeyframe(layer.id, 'easeInOut')}
          >
            {nearKeyframe ? 'Update Keyframe (Ease)' : '+ Add Keyframe (Ease)'}
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => onAddOrUpdateKeyframe(layer.id, 'linear')}
          >
            + Linear Keyframe
          </button>
          {nearKeyframe && (
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => onDeleteKeyframe(layer.id, nearKeyframe.id)}
            >
              Remove Keyframe
            </button>
          )}
        </div>
        {layer.keyframes.length > 0 && (
          <div className="kf-pill-row">
            {layer.keyframes.map((kf) => (
              <span key={kf.id} className="kf-pill">
                {kf.time.toFixed(2)}s ({kf.easing === 'cubicBezier' ? 'Bezier' : kf.easing === 'easeInOut' ? 'Ease' : 'Lin'})
              </span>
            ))}
          </div>
        )}
        <KeyframeCurveEditor
          value={
            nearKeyframe?.bezier ??
            (nearKeyframe?.easing === 'linear' ? [0, 0, 1, 1] : [0.42, 0, 0.58, 1])
          }
          onChange={(nextBezier: BezierTuple) => {
            const targetId = nearKeyframe?.id ?? layer.keyframes[layer.keyframes.length - 1]?.id;
            if (!targetId) {
              onAddOrUpdateKeyframe(layer.id, 'cubicBezier');
              return;
            }
            onUpdateLayer((prev) => ({
              ...prev,
              keyframes: prev.keyframes.map((kf) =>
                kf.id === targetId
                  ? { ...kf, easing: 'cubicBezier', bezier: nextBezier }
                  : kf,
              ),
            }));
          }}
        />
      </section>

      <section className="tool-section">
        <div className="section-between">
          <span className="section-title">Auto Walk Path (A → B)</span>
          {layer.walkPath && (
            <button
              type="button"
              className="btn btn-secondary small"
              onClick={() => onUpdateLayer((prev) => ({ ...prev, walkPath: undefined }))}
            >
              Clear Path
            </button>
          )}
        </div>
        <div className="chip-row" style={{ marginTop: 6 }}>
          <button
            type="button"
            className="btn btn-secondary small"
            onClick={() =>
              onUpdateLayer((prev) => ({
                ...prev,
                walkPath: {
                  startX: Math.round(tr.x),
                  startY: Math.round(tr.y),
                  endX: prev.walkPath?.endX ?? Math.round(tr.x + 360),
                  endY: prev.walkPath?.endY ?? Math.round(tr.y),
                  startTime: Math.round(currentTime * 10) / 10,
                  duration: prev.walkPath?.duration ?? Math.max(1.5, Math.round(sceneDuration * 0.6 * 10) / 10),
                },
              }))
            }
          >
            Set Point A ({Math.round(tr.x)})
          </button>
          <button
            type="button"
            className="btn btn-secondary small"
            onClick={() =>
              onUpdateLayer((prev) => ({
                ...prev,
                walkPath: {
                  startX: prev.walkPath?.startX ?? Math.round(tr.x - 360),
                  startY: prev.walkPath?.startY ?? Math.round(tr.y),
                  endX: Math.round(tr.x),
                  endY: Math.round(tr.y),
                  startTime: prev.walkPath?.startTime ?? 0,
                  duration: prev.walkPath?.duration ?? Math.max(1.5, Math.round(sceneDuration * 0.6 * 10) / 10),
                },
              }))
            }
          >
            Set Point B ({Math.round(tr.x)})
          </button>
          <button
            type="button"
            className="btn btn-primary small"
            onClick={() =>
              onUpdateLayer((prev) => ({
                ...prev,
                walkPath: {
                  startX: 180,
                  startY: Math.round(tr.y),
                  endX: 1080,
                  endY: Math.round(tr.y),
                  startTime: 0,
                  duration: Math.max(1.5, sceneDuration),
                },
              }))
            }
          >
            Auto Left → Right
          </button>
        </div>
        {layer.walkPath && (
          <div className="slider-grid" style={{ marginTop: 8 }}>
            <label className="slider-field">
              <span>Start ({layer.walkPath.startTime.toFixed(1)}s)</span>
              <input
                type="range"
                min="0"
                max={Math.max(0.5, sceneDuration - 0.5)}
                step="0.1"
                value={layer.walkPath.startTime}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  onUpdateLayer((prev) =>
                    prev.walkPath ? { ...prev, walkPath: { ...prev.walkPath, startTime: v } } : prev,
                  );
                }}
              />
            </label>
            <label className="slider-field">
              <span>Duration ({layer.walkPath.duration.toFixed(1)}s)</span>
              <input
                type="range"
                min="0.5"
                max={Math.max(1, sceneDuration)}
                step="0.1"
                value={layer.walkPath.duration}
                onChange={(e) => {
                  const v = parseFloat(e.target.value);
                  onUpdateLayer((prev) =>
                    prev.walkPath ? { ...prev, walkPath: { ...prev.walkPath, duration: v } } : prev,
                  );
                }}
              />
            </label>
          </div>
        )}
      </section>

      <section className="tool-section">
        <div className="section-title">
          <span>Transform</span>
        </div>
        <div className="slider-grid">
          <label className="slider-field">
            <span>Scale ({tr.scale.toFixed(2)}x)</span>
            <input
              type="range"
              min="0.25"
              max="3"
              step="0.05"
              value={tr.scale}
              onChange={(e) =>
                onTransformChange(layer.id, { ...tr, scale: parseFloat(e.target.value) })
              }
            />
          </label>
          <label className="slider-field">
            <span>Rotation ({Math.round(tr.rotation)}°)</span>
            <input
              type="range"
              min="-180"
              max="180"
              step="1"
              value={tr.rotation}
              onChange={(e) =>
                onTransformChange(layer.id, { ...tr, rotation: parseFloat(e.target.value) })
              }
            />
          </label>
          <label className="slider-field">
            <span>Opacity ({Math.round(tr.opacity * 100)}%)</span>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={tr.opacity}
              onChange={(e) =>
                onTransformChange(layer.id, { ...tr, opacity: parseFloat(e.target.value) })
              }
            />
          </label>
        </div>
      </section>

      <section className="tool-section">
        <div className="section-between">
          <span className="section-title">2.5D Parallax Depth, Masking &amp; Multi-Angle</span>
          <div className="chip-row">
            {(
              [
                { label: 'Far BG', val: -0.8 },
                { label: 'Stage', val: 0 },
                { label: 'FG', val: 0.8 },
              ] as const
            ).map((p) => (
              <button
                key={p.label}
                type="button"
                className={`cat-pill ${Math.abs((layer.parallaxDepth ?? 0) - p.val) < 0.05 ? 'active' : ''}`}
                onClick={() => onUpdateLayer((prev) => ({ ...prev, parallaxDepth: p.val }))}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
        <div className="form-grid">
          <label className="slider-field">
            <span>Parallax Depth ({(layer.parallaxDepth ?? 0).toFixed(2)})</span>
            <input
              type="range"
              min="-1"
              max="1"
              step="0.1"
              value={layer.parallaxDepth ?? 0}
              onChange={(e) => {
                const depth = parseFloat(e.target.value);
                onUpdateLayer((prev) => ({ ...prev, parallaxDepth: depth }));
              }}
            />
          </label>
          <label className="select-field">
            <span>Canvas Mask Shape</span>
            <select
              value={layer.mask?.shape ?? 'none'}
              onChange={(e) => {
                const shape = e.target.value as LayerMask['shape'];
                onUpdateLayer((prev) => ({
                  ...prev,
                  mask: {
                    x: prev.mask?.x ?? 0,
                    y: prev.mask?.y ?? 0,
                    width: prev.mask?.width ?? 0.85,
                    height: prev.mask?.height ?? 0.85,
                    invert: prev.mask?.invert ?? false,
                    shape,
                  },
                }));
              }}
            >
              {MASK_SHAPE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        {layer.mask && layer.mask.shape !== 'none' && (
          <div className="slider-grid" style={{ marginTop: 6 }}>
            <label className="slider-field">
              <span>Mask X ({Math.round(layer.mask.x * 100)}%)</span>
              <input
                type="range"
                min="-0.5"
                max="0.5"
                step="0.02"
                value={layer.mask.x}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  onUpdateLayer((prev) =>
                    prev.mask ? { ...prev, mask: { ...prev.mask, x: val } } : prev,
                  );
                }}
              />
            </label>
            <label className="slider-field">
              <span>Mask W ({Math.round(layer.mask.width * 100)}%)</span>
              <input
                type="range"
                min="0.15"
                max="1.5"
                step="0.05"
                value={layer.mask.width}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  onUpdateLayer((prev) =>
                    prev.mask ? { ...prev, mask: { ...prev.mask, width: val } } : prev,
                  );
                }}
              />
            </label>
            <label className="checkbox-row" style={{ gridColumn: '1 / -1' }}>
              <input
                type="checkbox"
                checked={Boolean(layer.mask.invert)}
                onChange={(e) => {
                  const invert = e.target.checked;
                  onUpdateLayer((prev) =>
                    prev.mask ? { ...prev, mask: { ...prev.mask, invert } } : prev,
                  );
                }}
              />
              <span>Invert Mask (Hide behind wall / door cutout)</span>
            </label>
          </div>
        )}
        {(layer.kind === 'character' || layer.kind === 'image') && (
          <div style={{ marginTop: 8 }}>
            <div className="section-between">
              <span style={{ fontSize: 12, color: '#94a3b8' }}>Multi-Angle Switcher</span>
              <div className="chip-row">
                {CHARACTER_ANGLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    className={`cat-pill ${(layer.angle ?? 'front') === opt.id ? 'active' : ''}`}
                    onClick={() => {
                      const snap = Math.round(currentTime * 100) / 100;
                      onUpdateLayer((prev) => ({
                        ...prev,
                        angle: opt.id,
                        angleKeyframes: [
                          ...(prev.angleKeyframes ?? []).filter((k) => Math.abs(k.time - snap) > 0.05),
                          { id: makeId('ang'), time: snap, angle: opt.id },
                        ].sort((a, b) => a.time - b.time),
                      }));
                    }}
                  >
                    {opt.name}
                  </button>
                ))}
              </div>
            </div>
            {(layer.angleKeyframes?.length ?? 0) > 0 && (
              <div className="scene-strip" style={{ marginTop: 6 }}>
                {layer.angleKeyframes!.map((akf) => (
                  <button
                    key={akf.id}
                    type="button"
                    className="cat-pill"
                    onClick={() =>
                      onUpdateLayer((prev) => ({
                        ...prev,
                        angleKeyframes: (prev.angleKeyframes ?? []).filter((k) => k.id !== akf.id),
                      }))
                    }
                  >
                    {akf.angle} @ {akf.time.toFixed(1)}s ×
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {layer.kind === 'character' && (
        <section className="tool-section">
          <div className="section-title">
            <span>Character Style &amp; Expression</span>
          </div>
          <div className="form-grid">
            <label className="select-field">
              <span>Expression</span>
              <select
                value={layer.expression}
                onChange={(e) =>
                  onUpdateLayer((prev) =>
                    prev.kind === 'character'
                      ? { ...prev, expression: e.target.value as CharacterExpression }
                      : prev,
                  )
                }
              >
                <option value="neutral">Neutral</option>
                <option value="talking">Talking (Lip-Sync A/E/I/O/U)</option>
                <option value="happy">Happy / Smile</option>
                <option value="scared">Scared / Fear</option>
                <option value="angry">Angry</option>
                <option value="sad">Sad</option>
                <option value="surprised">Surprised</option>
                <option value="cool">Cool Shades</option>
                <option value="spooky">Spooky / Horror</option>
              </select>
            </label>
            <label className="select-field">
              <span>Pose</span>
              <select
                value={layer.pose}
                onChange={(e) => {
                  const nextPose = e.target.value as CharacterPose;
                  const impliedTool: InteractToolId =
                    nextPose === 'plough'
                      ? 'plough'
                      : nextPose === 'dig'
                        ? layer.interactTool === 'pickaxe'
                          ? 'pickaxe'
                          : 'shovel'
                        : nextPose === 'drive-tractor'
                          ? 'tractor'
                          : nextPose === 'tractor-plough'
                            ? 'tractor-plough'
                            : nextPose === 'drive-car'
                              ? 'car'
                              : nextPose === 'harvest'
                                ? 'harvest'
                                : nextPose === 'carry-pot'
                                  ? 'carry-pot'
                                  : 'none';
                  onUpdateLayer((prev) =>
                    prev.kind === 'character'
                      ? {
                          ...prev,
                          pose: nextPose,
                          interactTool: impliedTool,
                          handPose: nextPose === 'namaste' ? 'namaste' : prev.handPose,
                        }
                      : prev,
                  );
                }}
              >
                <option value="idle">Idle</option>
                <option value="talk">Talk (Hand Gestures)</option>
                <option value="wave">Wave Hand</option>
                <option value="walk">Walk Cycle</option>
                <option value="run">Run Sprint</option>
                <option value="jump">Jump Bounce</option>
                <option value="sit">Sit Pose</option>
                <option value="bending">Bending Down (IK)</option>
                <option value="namaste">Namaste Greeting (IK)</option>
                <option value="scared-cower">Scared Cower (IK)</option>
                <option value="sleep">Sleeping</option>
                <option value="haunt">Haunt (Erratic Horror)</option>
                <option value="scared-shake">Scared Shake</option>
                <option value="plough">Hal Chalana (Plough Field)</option>
                <option value="dig">Phawda / Kudali (Digging)</option>
                <option value="drive-tractor">Drive Tractor</option>
                <option value="tractor-plough">Tractor + Hal Chalana (Plough)</option>
                <option value="drive-car">Drive Car</option>
                <option value="harvest">Fasal Katai (Harvest)</option>
                <option value="carry-pot">Matka Pani (Carry Pot)</option>
              </select>
            </label>
            <label className="select-field">
              <span>View Angle</span>
              <select
                value={layer.angle ?? 'front'}
                onChange={(e) =>
                  onUpdateLayer((prev) =>
                    prev.kind === 'character'
                      ? { ...prev, angle: e.target.value as CharacterAngle }
                      : prev,
                  )
                }
              >
                {CHARACTER_ANGLE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="select-field">
              <span>Eyes &amp; Eyebrows</span>
              <select
                value={layer.eyeStyle ?? 'normal'}
                onChange={(e) =>
                  onUpdateLayer((prev) =>
                    prev.kind === 'character'
                      ? { ...prev, eyeStyle: e.target.value as ActorEyeStyle }
                      : prev,
                  )
                }
              >
                {EYE_STYLE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="select-field">
              <span>Eye Gaze Target</span>
              <select
                value={layer.eyeGaze ?? 'auto'}
                onChange={(e) =>
                  onUpdateLayer((prev) =>
                    prev.kind === 'character'
                      ? { ...prev, eyeGaze: e.target.value as EyeGazeDirection }
                      : prev,
                  )
                }
              >
                <option value="auto">Auto (Track Speaker / Partner)</option>
                <option value="center">Center Forward</option>
                <option value="left">Look Left</option>
                <option value="right">Look Right</option>
              </select>
            </label>
            <label className="select-field">
              <span>Hand Gesture Pose</span>
              <select
                value={layer.handPose ?? 'auto'}
                onChange={(e) =>
                  onUpdateLayer((prev) =>
                    prev.kind === 'character'
                      ? { ...prev, handPose: e.target.value as HandGesturePose }
                      : prev,
                  )
                }
              >
                {HAND_GESTURE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="select-field">
              <span>Mustache / Beard</span>
              <select
                value={layer.facialHair ?? 'none'}
                onChange={(e) =>
                  onUpdateLayer((prev) =>
                    prev.kind === 'character'
                      ? { ...prev, facialHair: e.target.value as ActorFacialHair }
                      : prev,
                  )
                }
              >
                {FACIAL_HAIR_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="select-field">
              <span>Eyebrow Rig</span>
              <select
                value={layer.eyebrowStyle ?? 'auto'}
                onChange={(e) =>
                  onUpdateLayer((prev) =>
                    prev.kind === 'character'
                      ? { ...prev, eyebrowStyle: e.target.value as EyebrowRigStyle }
                      : prev,
                  )
                }
              >
                {EYEBROW_RIG_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="select-field">
              <span>2.5D Head Nod</span>
              <select
                value={layer.headNodMode ?? 'none'}
                onChange={(e) =>
                  onUpdateLayer((prev) =>
                    prev.kind === 'character'
                      ? { ...prev, headNodMode: e.target.value as HeadNodMode }
                      : prev,
                  )
                }
              >
                {HEAD_NOD_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="select-field">
              <span>Pagdi / Hair / Bald</span>
              <select
                value={layer.headwear ?? 'default'}
                onChange={(e) =>
                  onUpdateLayer((prev) =>
                    prev.kind === 'character'
                      ? { ...prev, headwear: e.target.value as CharacterHeadwear }
                      : prev,
                  )
                }
              >
                {CHARACTER_HEADWEAR_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="select-field">
              <span>Clothing / Outfit</span>
              <select
                value={layer.outfit ?? 'default'}
                onChange={(e) =>
                  onUpdateLayer((prev) =>
                    prev.kind === 'character'
                      ? { ...prev, outfit: e.target.value as CharacterOutfit }
                      : prev,
                  )
                }
              >
                {CHARACTER_OUTFIT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="select-field">
              <span>Tool / Vehicle Action</span>
              <select
                value={layer.interactTool ?? 'none'}
                onChange={(e) => {
                  const nextTool = e.target.value as InteractToolId;
                  const meta = INTERACT_TOOL_OPTIONS.find((o) => o.id === nextTool);
                  onUpdateLayer((prev) =>
                    prev.kind === 'character'
                      ? {
                          ...prev,
                          interactTool: nextTool,
                          pose:
                            meta?.defaultPose ??
                            (['plough', 'dig', 'drive-tractor', 'drive-car'].includes(prev.pose)
                              ? 'idle'
                              : prev.pose),
                        }
                      : prev,
                  );
                }}
              >
                {INTERACT_TOOL_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="select-field">
              <span>Lip-Sync Audio</span>
              <select
                value={layer.linkedAudioClipId ?? 'auto'}
                onChange={(e) =>
                  onUpdateLayer((prev) =>
                    prev.kind === 'character'
                      ? { ...prev, linkedAudioClipId: e.target.value }
                      : prev,
                  )
                }
              >
                <option value="auto">Auto (Active Voiceover)</option>
                <option value="none">Timer Loop Only</option>
                {voiceClips.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.duration.toFixed(1)}s)
                  </option>
                ))}
              </select>
            </label>
            <label className="inline-control">
              <span>Outfit</span>
              <input
                type="color"
                value={layer.primaryColor}
                onChange={(e) =>
                  onUpdateLayer((prev) =>
                    prev.kind === 'character' ? { ...prev, primaryColor: e.target.value } : prev,
                  )
                }
              />
            </label>
            <label className="inline-control">
              <span>Accent</span>
              <input
                type="color"
                value={layer.secondaryColor}
                onChange={(e) =>
                  onUpdateLayer((prev) =>
                    prev.kind === 'character' ? { ...prev, secondaryColor: e.target.value } : prev,
                  )
                }
              />
            </label>
            <label className="inline-control">
              <span>Skin</span>
              <input
                type="color"
                value={layer.skinColor ?? '#cf8d63'}
                onChange={(e) =>
                  onUpdateLayer((prev) =>
                    prev.kind === 'character' ? { ...prev, skinColor: e.target.value } : prev,
                  )
                }
              />
            </label>
          </div>
          <div className="scene-strip" style={{ marginTop: 6 }}>
            {SKIN_TONE_SWATCHES.map((sw) => (
              <button
                key={sw.hex}
                type="button"
                className="cat-pill"
                title={sw.name}
                onClick={() =>
                  onUpdateLayer((prev) =>
                    prev.kind === 'character' ? { ...prev, skinColor: sw.hex } : prev,
                  )
                }
              >
                <span className="swatch-dot small" style={{ background: sw.hex }} />
                <span>{sw.name}</span>
              </button>
            ))}
          </div>
          <div className="section-between" style={{ marginTop: 8 }}>
            <span style={{ fontSize: 12, color: '#94a3b8' }}>
              1-Click Emotion Keyframe @ {currentTime.toFixed(1)}s
            </span>
            <div className="chip-row">
              {EMOTION_KEYFRAME_PRESETS.map((em) => (
                <button
                  key={em.expression}
                  type="button"
                  className={`cat-pill ${layer.expression === em.expression ? 'active' : ''}`}
                  onClick={() => {
                    const snap = Math.round(currentTime * 100) / 100;
                    onUpdateLayer((prev) =>
                      prev.kind === 'character'
                        ? {
                            ...prev,
                            expression: em.expression,
                            emotionKeyframes: [
                              ...(prev.emotionKeyframes ?? []).filter(
                                (k) => Math.abs(k.time - snap) > 0.05,
                              ),
                              { id: makeId('emo'), time: snap, expression: em.expression },
                            ].sort((a, b) => a.time - b.time),
                          }
                        : prev,
                    );
                  }}
                >
                  {em.label}
                </button>
              ))}
            </div>
          </div>
          {(layer.emotionKeyframes?.length ?? 0) > 0 && (
            <div className="scene-strip" style={{ marginTop: 4 }}>
              {layer.emotionKeyframes!.map((ekf) => (
                <button
                  key={ekf.id}
                  type="button"
                  className="cat-pill"
                  onClick={() =>
                    onUpdateLayer((prev) =>
                      prev.kind === 'character'
                        ? {
                            ...prev,
                            emotionKeyframes: (prev.emotionKeyframes ?? []).filter(
                              (k) => k.id !== ekf.id,
                            ),
                          }
                        : prev,
                    )
                  }
                >
                  {ekf.expression} @ {ekf.time.toFixed(1)}s ×
                </button>
              ))}
            </div>
          )}
          <div className="section-between" style={{ marginTop: 8 }}>
            <span style={{ fontSize: 12, color: '#94a3b8' }}>
              2.5D Head Turn @ {currentTime.toFixed(1)}s
            </span>
            <div className="chip-row">
              {HEAD_TURN_OPTIONS.map((ht) => {
                const resolvedTurn = resolveHeadTurnAtTime(layer, currentTime, false).turn;
                return (
                  <button
                    key={ht.id}
                    type="button"
                    className={`cat-pill ${resolvedTurn === ht.id ? 'active' : ''}`}
                    onClick={() => {
                      const snap = Math.round(currentTime * 100) / 100;
                      onUpdateLayer((prev) =>
                        prev.kind === 'character'
                          ? {
                              ...prev,
                              headTurn: ht.id,
                              headTurnKeyframes: [
                                ...(prev.headTurnKeyframes ?? []).filter(
                                  (k) => Math.abs(k.time - snap) > 0.05,
                                ),
                                {
                                  id: makeId('ht'),
                                  time: snap,
                                  turn: ht.id,
                                  nod: prev.headNodMode ?? 'none',
                                },
                              ].sort((a, b) => a.time - b.time),
                            }
                          : prev,
                      );
                    }}
                  >
                    {ht.name}
                  </button>
                );
              })}
            </div>
          </div>
          {(layer.headTurnKeyframes?.length ?? 0) > 0 && (
            <div className="scene-strip" style={{ marginTop: 4 }}>
              {layer.headTurnKeyframes!.map((hkf) => (
                <button
                  key={hkf.id}
                  type="button"
                  className="cat-pill"
                  onClick={() =>
                    onUpdateLayer((prev) =>
                      prev.kind === 'character'
                        ? {
                            ...prev,
                            headTurnKeyframes: (prev.headTurnKeyframes ?? []).filter(
                              (k) => k.id !== hkf.id,
                            ),
                          }
                        : prev,
                    )
                  }
                >
                  Turn {hkf.turn} @ {hkf.time.toFixed(1)}s ×
                </button>
              ))}
            </div>
          )}
          <div className="section-between" style={{ marginTop: 8 }}>
            <span style={{ fontSize: 12, color: '#94a3b8' }}>Smart Action Pose (IK)</span>
            <div className="chip-row">
              {(
                [
                  { pose: 'sit', label: 'Sitting' },
                  { pose: 'bending', label: 'Bending' },
                  { pose: 'namaste', label: 'Namaste' },
                  { pose: 'scared-cower', label: 'Scared Cower' },
                ] as Array<{ pose: CharacterPose; label: string }>
              ).map((sp) => (
                <button
                  key={sp.pose}
                  type="button"
                  className={`cat-pill ${layer.pose === sp.pose ? 'active' : ''}`}
                  onClick={() =>
                    onUpdateLayer((prev) =>
                      prev.kind === 'character'
                        ? {
                            ...prev,
                            pose: sp.pose,
                            interactTool: 'none',
                            handPose: sp.pose === 'namaste' ? 'namaste' : prev.handPose,
                            expression:
                              sp.pose === 'scared-cower'
                                ? 'scared'
                                : sp.pose === 'namaste' && prev.expression === 'scared'
                                  ? 'happy'
                                  : prev.expression,
                          }
                        : prev,
                    )
                  }
                >
                  {sp.label}
                </button>
              ))}
            </div>
          </div>
          <div className="section-between" style={{ marginTop: 8 }}>
            <span style={{ fontSize: 12, color: '#94a3b8' }}>Body Build &amp; Age</span>
            <div className="chip-row">
              {BODY_BUILD_OPTIONS.map((bb) => (
                <button
                  key={bb.id}
                  type="button"
                  className={`cat-pill ${(layer.bodyBuild ?? 'average') === bb.id ? 'active' : ''}`}
                  onClick={() =>
                    onUpdateLayer((prev) =>
                      prev.kind === 'character'
                        ? { ...prev, bodyBuild: bb.id as CharacterBodyBuild }
                        : prev,
                    )
                  }
                >
                  {bb.name}
                </button>
              ))}
            </div>
          </div>
          <div className="chip-row" style={{ marginTop: 6, marginBottom: 4 }}>
            <label className="checkbox-row" style={{ margin: 0 }}>
              <input
                type="checkbox"
                checked={Boolean(layer.elderly)}
                onChange={(e) =>
                  onUpdateLayer((prev) =>
                    prev.kind === 'character' ? { ...prev, elderly: e.target.checked } : prev,
                  )
                }
              />
              <span>Elder Wrinkles &amp; Grey Hair</span>
            </label>
            <label className="checkbox-row" style={{ margin: 0 }}>
              <input
                type="checkbox"
                checked={Boolean(layer.facialFx?.sweatDrop)}
                onChange={(e) =>
                  onUpdateLayer((prev) =>
                    prev.kind === 'character'
                      ? {
                          ...prev,
                          facialFx: { ...prev.facialFx, sweatDrop: e.target.checked },
                        }
                      : prev,
                  )
                }
              />
              <span>Sweat Drop (Fear)</span>
            </label>
            <label className="checkbox-row" style={{ margin: 0 }}>
              <input
                type="checkbox"
                checked={Boolean(layer.facialFx?.angryRedTint)}
                onChange={(e) =>
                  onUpdateLayer((prev) =>
                    prev.kind === 'character'
                      ? {
                          ...prev,
                          facialFx: { ...prev.facialFx, angryRedTint: e.target.checked },
                        }
                      : prev,
                  )
                }
              />
              <span>Red Angry Tint</span>
            </label>
          </div>
          <div className="slider-grid" style={{ marginBottom: 4 }}>
            <label className="slider-field">
              <span>Eyebrow Lift / Furrow ({(layer.eyebrowLift ?? 0).toFixed(1)})</span>
              <input
                type="range"
                min="-1"
                max="1"
                step="0.1"
                value={layer.eyebrowLift ?? 0}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  onUpdateLayer((prev) =>
                    prev.kind === 'character' ? { ...prev, eyebrowLift: val } : prev,
                  );
                }}
              />
            </label>
            <label className="slider-field">
              <span>
                Ghost / Chudail Morph ({Math.round((layer.facialFx?.ghostMorph ?? 0) * 100)}%)
              </span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={layer.facialFx?.ghostMorph ?? 0}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  onUpdateLayer((prev) =>
                    prev.kind === 'character'
                      ? { ...prev, facialFx: { ...prev.facialFx, ghostMorph: val } }
                      : prev,
                  );
                }}
              />
            </label>
          </div>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={Boolean(layer.glasses)}
              onChange={(e) =>
                onUpdateLayer((prev) =>
                  prev.kind === 'character' ? { ...prev, glasses: e.target.checked } : prev,
                )
              }
            />
            <span>Wire-frame Glasses (Masterji / Custom)</span>
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={layer.animateTalk}
              onChange={(e) =>
                onUpdateLayer((prev) =>
                  prev.kind === 'character' ? { ...prev, animateTalk: e.target.checked } : prev,
                )
              }
            />
            <span>Auto lip-sync &amp; mouth animation</span>
          </label>
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={Boolean(layer.horrorReactive)}
              onChange={(e) =>
                onUpdateLayer((prev) =>
                  prev.kind === 'character' ? { ...prev, horrorReactive: e.target.checked } : prev,
                )
              }
            />
            <span>Audio-reactive horror twitch (erratic hands &amp; head)</span>
          </label>
          <div className="section-between" style={{ marginTop: 4 }}>
            <span className="section-title">Cyan Bone Rig &amp; IK Foot-Lock</span>
            <button
              type="button"
              className="btn btn-secondary small"
              onClick={() =>
                onUpdateLayer((prev) =>
                  prev.kind === 'character'
                    ? {
                        ...prev,
                        boneOverrides: {},
                        selectedBoneId: null,
                        rigOffsets: {
                          headAngle: 0,
                          leftArmAngle: 0,
                          rightArmAngle: 0,
                          pelvisY: 0,
                          blink: false,
                          liveViseme: 'rest',
                        },
                      }
                    : prev,
                )
              }
            >
              Reset Joints
            </button>
          </div>
          <div className="chip-row" style={{ marginBottom: 6 }}>
            <label className="checkbox-row" style={{ margin: 0 }}>
              <input
                type="checkbox"
                checked={layer.showRigGizmo !== false}
                onChange={(e) =>
                  onUpdateLayer((prev) =>
                    prev.kind === 'character'
                      ? { ...prev, showRigGizmo: e.target.checked }
                      : prev,
                  )
                }
              />
              <span>Cyan Bone Gizmo</span>
            </label>
            <label className="checkbox-row" style={{ margin: 0 }}>
              <input
                type="checkbox"
                checked={layer.ikFootLock !== false}
                onChange={(e) =>
                  onUpdateLayer((prev) =>
                    prev.kind === 'character'
                      ? { ...prev, ikFootLock: e.target.checked }
                      : prev,
                  )
                }
              />
              <span>IK Foot-Lock (Keep Feet Planted)</span>
            </label>
          </div>
          <div className="slider-grid">
            <label className="slider-field">
              <span>Head Tilt ({layer.rigOffsets?.headAngle ?? 0}°)</span>
              <input
                type="range"
                min="-35"
                max="35"
                step="1"
                value={layer.rigOffsets?.headAngle ?? 0}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  onUpdateLayer((prev) =>
                    prev.kind === 'character'
                      ? {
                          ...prev,
                          rigOffsets: {
                            headAngle: val,
                            leftArmAngle: prev.rigOffsets?.leftArmAngle ?? 0,
                            rightArmAngle: prev.rigOffsets?.rightArmAngle ?? 0,
                            blink: prev.rigOffsets?.blink,
                            liveViseme: prev.rigOffsets?.liveViseme,
                          },
                        }
                      : prev,
                  );
                }}
              />
            </label>
            <label className="slider-field">
              <span>Left Arm ({layer.rigOffsets?.leftArmAngle ?? 0}°)</span>
              <input
                type="range"
                min="-135"
                max="135"
                step="1"
                value={layer.rigOffsets?.leftArmAngle ?? 0}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  onUpdateLayer((prev) =>
                    prev.kind === 'character'
                      ? {
                          ...prev,
                          rigOffsets: {
                            headAngle: prev.rigOffsets?.headAngle ?? 0,
                            leftArmAngle: val,
                            rightArmAngle: prev.rigOffsets?.rightArmAngle ?? 0,
                            blink: prev.rigOffsets?.blink,
                            liveViseme: prev.rigOffsets?.liveViseme,
                          },
                        }
                      : prev,
                  );
                }}
              />
            </label>
            <label className="slider-field">
              <span>Right Arm ({layer.rigOffsets?.rightArmAngle ?? 0}°)</span>
              <input
                type="range"
                min="-135"
                max="135"
                step="1"
                value={layer.rigOffsets?.rightArmAngle ?? 0}
                onChange={(e) => {
                  const val = parseInt(e.target.value, 10);
                  onUpdateLayer((prev) =>
                    prev.kind === 'character'
                      ? {
                          ...prev,
                          rigOffsets: {
                            headAngle: prev.rigOffsets?.headAngle ?? 0,
                            leftArmAngle: prev.rigOffsets?.leftArmAngle ?? 0,
                            rightArmAngle: val,
                            blink: prev.rigOffsets?.blink,
                            liveViseme: prev.rigOffsets?.liveViseme,
                          },
                        }
                      : prev,
                  );
                }}
              />
            </label>
          </div>
        </section>
      )}

      {layer.kind === 'prop' && (
        <section className="tool-section">
          <div className="section-title">
            <span>Prop Color &amp; Interaction</span>
          </div>
          <label className="inline-control">
            <span>Tint Color</span>
            <input
              type="color"
              value={layer.tintColor}
              onChange={(e) =>
                onUpdateLayer((prev) =>
                  prev.kind === 'prop' ? { ...prev, tintColor: e.target.value } : prev,
                )
              }
            />
          </label>
          {getPoseForProp(layer.presetId) && onInteractPropWithCharacter && (
            <button
              type="button"
              className="btn btn-primary full-width"
              onClick={() => onInteractPropWithCharacter(layer.id)}
            >
              Character Use / Drive This Prop
            </button>
          )}
        </section>
      )}

      {layer.kind === 'image' && (
        <section className="tool-section">
          <div className="section-title">
            <span>PNG Sprite Animation</span>
          </div>
          <label className="select-field">
            <span>Playback Motion</span>
            <select
              value={layer.spriteMotion ?? 'none'}
              onChange={(e) =>
                onUpdateLayer((prev) =>
                  prev.kind === 'image'
                    ? { ...prev, spriteMotion: e.target.value as SpriteMotion }
                    : prev,
                )
              }
            >
              <option value="none">Static (Keyframes Only)</option>
              <option value="bounce">Walk / Idle Bounce</option>
              <option value="float">Flying / Floating Hover</option>
            </select>
          </label>
        </section>
      )}

      {layer.kind === 'sticker' && (
        <section className="tool-section">
          <div className="section-title">
            <span>Sticker Settings</span>
          </div>
          <div className="form-grid">
            <label className="select-field">
              <span>Badge Text</span>
              <input
                className="text-input compact"
                value={layer.label}
                maxLength={14}
                onChange={(e) =>
                  onUpdateLayer((prev) =>
                    prev.kind === 'sticker' ? { ...prev, label: e.target.value } : prev,
                  )
                }
              />
            </label>
            <label className="inline-control">
              <span>Color</span>
              <input
                type="color"
                value={layer.accentColor}
                onChange={(e) =>
                  onUpdateLayer((prev) =>
                    prev.kind === 'sticker' ? { ...prev, accentColor: e.target.value } : prev,
                  )
                }
              />
            </label>
          </div>
        </section>
      )}

      {layer.kind === 'text' && (
        <section className="tool-section">
          <div className="section-title">
            <span>Text &amp; Speech Bubble</span>
          </div>
          <textarea
            className="text-area"
            rows={2}
            value={layer.text}
            onChange={(e) =>
              onUpdateLayer((prev) =>
                prev.kind === 'text' ? { ...prev, text: e.target.value } : prev,
              )
            }
          />
          <div className="form-grid">
            <label className="select-field">
              <span>Bubble Style</span>
              <select
                value={layer.bubbleStyle}
                onChange={(e) =>
                  onUpdateLayer((prev) =>
                    prev.kind === 'text'
                      ? { ...prev, bubbleStyle: e.target.value as BubbleStyle }
                      : prev,
                  )
                }
              >
                <option value="speech">Speech Bubble</option>
                <option value="thought">Thought Cloud</option>
                <option value="shout">Shout Burst</option>
                <option value="none">Plain Text Only</option>
              </select>
            </label>
            <label className="select-field">
              <span>Pointer Tail</span>
              <select
                value={layer.tailDirection}
                onChange={(e) =>
                  onUpdateLayer((prev) =>
                    prev.kind === 'text'
                      ? { ...prev, tailDirection: e.target.value as TailDirection }
                      : prev,
                  )
                }
              >
                <option value="bottom-left">Bottom Left</option>
                <option value="bottom-right">Bottom Right</option>
                <option value="top-left">Top Left</option>
                <option value="none">No Tail</option>
              </select>
            </label>
            <label className="slider-field">
              <span>Font Size ({layer.fontSize}px)</span>
              <input
                type="range"
                min="18"
                max="64"
                value={layer.fontSize}
                onChange={(e) =>
                  onUpdateLayer((prev) =>
                    prev.kind === 'text' ? { ...prev, fontSize: parseInt(e.target.value, 10) } : prev,
                  )
                }
              />
            </label>
            <div className="chip-row">
              <label className="inline-control">
                <span>Text</span>
                <input
                  type="color"
                  value={layer.textColor}
                  onChange={(e) =>
                    onUpdateLayer((prev) =>
                      prev.kind === 'text' ? { ...prev, textColor: e.target.value } : prev,
                    )
                  }
                />
              </label>
              <label className="inline-control">
                <span>Bubble</span>
                <input
                  type="color"
                  value={layer.bubbleColor}
                  onChange={(e) =>
                    onUpdateLayer((prev) =>
                      prev.kind === 'text' ? { ...prev, bubbleColor: e.target.value } : prev,
                    )
                  }
                />
              </label>
            </div>
          </div>
        </section>
      )}
      {layer.kind === 'image' && (
        <section className="tool-section">
          <div className="section-between">
            <span className="section-title">Custom Image-to-Puppet Auto-Rig</span>
            <button
              type="button"
              className="btn btn-secondary small"
              onClick={() =>
                onUpdateLayer((prev) => {
                  if (prev.kind !== 'image') return prev;
                  const nextRig = prev.autoRig?.enabled
                    ? { ...prev.autoRig, enabled: false }
                    : prev.autoRig
                      ? { ...prev.autoRig, enabled: true, showGizmo: true }
                      : createDefaultPuppetAutoRig();
                  return { ...prev, autoRig: nextRig };
                })
              }
            >
              {layer.autoRig?.enabled ? 'Disable Auto-Rig' : 'Enable Auto-Rig'}
            </button>
          </div>
          {layer.autoRig?.enabled && (
            <>
              <div className="form-grid" style={{ marginTop: 8 }}>
                <label className="select-field">
                  <span>Puppet Animation</span>
                  <select
                    value={layer.autoRig.pose}
                    onChange={(e) =>
                      onUpdateLayer((prev) =>
                        prev.kind === 'image' && prev.autoRig
                          ? {
                              ...prev,
                              autoRig: {
                                ...prev.autoRig,
                                pose: e.target.value as PuppetAutoRig['pose'],
                              },
                            }
                          : prev,
                      )
                    }
                  >
                    <option value="idle">Idle Breath</option>
                    <option value="walk">Walk Cycle</option>
                    <option value="wave">Wave Arm</option>
                    <option value="talk">Talk Nod</option>
                    <option value="scared">Scared Shake</option>
                  </select>
                </label>
                <label className="select-field">
                  <span>Active Bone</span>
                  <select
                    value={layer.autoRig.selectedBoneId ?? 'rightForearm'}
                    onChange={(e) =>
                      onUpdateLayer((prev) =>
                        prev.kind === 'image' && prev.autoRig
                          ? {
                              ...prev,
                              autoRig: {
                                ...prev.autoRig,
                                selectedBoneId: e.target.value as SkeletalBoneId,
                              },
                            }
                          : prev,
                      )
                    }
                  >
                    {(Object.keys(BONE_DISPLAY_NAMES) as SkeletalBoneId[]).map((bid) => (
                      <option key={bid} value={bid}>
                        {BONE_DISPLAY_NAMES[bid]}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="slider-field">
                  <span>
                    Bone Angle (
                    {Math.round(
                      layer.autoRig.boneOverrides?.[
                        layer.autoRig.selectedBoneId ?? 'rightForearm'
                      ] ?? 0,
                    )}
                    °)
                  </span>
                  <input
                    type="range"
                    min="-175"
                    max="175"
                    step="1"
                    value={
                      layer.autoRig.boneOverrides?.[
                        layer.autoRig.selectedBoneId ?? 'rightForearm'
                      ] ?? 0
                    }
                    onChange={(e) => {
                      const bid = (layer.autoRig?.selectedBoneId ??
                        'rightForearm') as SkeletalBoneId;
                      const deg = parseInt(e.target.value, 10);
                      onUpdateLayer((prev) =>
                        prev.kind === 'image' && prev.autoRig
                          ? {
                              ...prev,
                              autoRig: {
                                ...prev.autoRig,
                                boneOverrides: {
                                  ...(prev.autoRig.boneOverrides ?? {}),
                                  [bid]: deg,
                                },
                              },
                            }
                          : prev,
                      );
                    }}
                  />
                </label>
                <div className="chip-row" style={{ alignItems: 'flex-end' }}>
                  <button
                    type="button"
                    className={`cat-pill ${layer.autoRig.showGizmo !== false ? 'active' : ''}`}
                    onClick={() =>
                      onUpdateLayer((prev) =>
                        prev.kind === 'image' && prev.autoRig
                          ? {
                              ...prev,
                              autoRig: {
                                ...prev.autoRig,
                                showGizmo: layer.autoRig?.showGizmo === false,
                              },
                            }
                          : prev,
                      )
                    }
                  >
                    {layer.autoRig.showGizmo !== false ? 'Hide Gizmo' : 'Show Gizmo'}
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary small"
                    onClick={() =>
                      onUpdateLayer((prev) =>
                        prev.kind === 'image' && prev.autoRig
                          ? {
                              ...prev,
                              autoRig: {
                                ...prev.autoRig,
                                boneOverrides: {},
                              },
                            }
                          : prev,
                      )
                    }
                  >
                    Reset Pose
                  </button>
                </div>
              </div>
              <div className="chip-row" style={{ marginTop: 8 }}>
                <button
                  type="button"
                  className="btn btn-primary small"
                  onClick={() =>
                    onUpdateLayer((prev) => {
                      if (prev.kind !== 'image' || !prev.autoRig) return prev;
                      const snapTime = Math.round(currentTime * 100) / 100;
                      const existing = (prev.autoRig.boneKeyframes ?? []).filter(
                        (kf) => Math.abs(kf.time - snapTime) > 0.05,
                      );
                      return {
                        ...prev,
                        autoRig: {
                          ...prev.autoRig,
                          boneKeyframes: [
                            ...existing,
                            {
                              id: makeId('bkf'),
                              time: snapTime,
                              bezier: [0.42, 0, 0.58, 1] as [number, number, number, number],
                              boneRotations: { ...(prev.autoRig.boneOverrides ?? {}) },
                            },
                          ].sort((a, b) => a.time - b.time),
                        },
                      };
                    })
                  }
                >
                  <KeyRound size={13} /> Record Bone Keyframe @ {currentTime.toFixed(2)}s
                </button>
                <label className="checkbox-row" style={{ margin: 0 }}>
                  <input
                    type="checkbox"
                    checked={layer.autoRig.animateTalk ?? true}
                    onChange={(e) =>
                      onUpdateLayer((prev) =>
                        prev.kind === 'image' && prev.autoRig
                          ? {
                              ...prev,
                              autoRig: { ...prev.autoRig, animateTalk: e.target.checked },
                            }
                          : prev,
                      )
                    }
                  />
                  <span>Lip-Sync</span>
                </label>
              </div>
              {(layer.autoRig.boneKeyframes?.length ?? 0) > 0 && (
                <div className="scene-strip" style={{ marginTop: 6 }}>
                  {layer.autoRig.boneKeyframes!.map((bkf) => (
                    <button
                      key={bkf.id}
                      type="button"
                      className="cat-pill"
                      title="Click to remove bone keyframe"
                      onClick={() =>
                        onUpdateLayer((prev) =>
                          prev.kind === 'image' && prev.autoRig
                            ? {
                                ...prev,
                                autoRig: {
                                  ...prev.autoRig,
                                  boneKeyframes: (prev.autoRig.boneKeyframes ?? []).filter(
                                    (k) => k.id !== bkf.id,
                                  ),
                                },
                              }
                            : prev,
                        )
                      }
                    >
                      Bone {bkf.time.toFixed(2)}s ×
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </section>
      )}
      {renderCameraFiltersSection()}
    </div>
  );
};
