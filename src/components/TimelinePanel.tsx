import React from 'react';
import {
  Camera,
  Copy,
  Eye,
  EyeOff,
  Film,
  Footprints,
  Layers,
  Lock,
  Mic,
  Plus,
  Smile,
  Trash2,
  Unlock,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AudioClip,
  CharacterExpression,
  CharacterLayer,
  CharacterPose,
  Scene,
  TransitionEffectId,
} from '../types/studio';
import { buildAudioWaveformBars } from '../engine/characterAssembler';
import { sampleMouthState } from '../engine/lipsync';
import { OPEN_MONTAGE_TRANSITIONS } from '../engine/extraStudioUpgrades';
import { ColourGradingPanel } from './ColourGradingPanel';
import { EditorSettingsPanel } from './EditorSettingsPanel';
import { ProToolsIntegrationBar } from './ProToolsIntegrationBar';
import { computeSplitDurations } from '../engine/sceneSplitHelper';

const TIMELINE_EXPRESSIONS: Array<{ id: CharacterExpression; label: string; color: string }> = [
  { id: 'neutral', label: 'Normal', color: '#94a3b8' },
  { id: 'talking', label: 'Talking', color: '#38bdf8' },
  { id: 'scared', label: 'Scared', color: '#facc15' },
  { id: 'angry', label: 'Angry', color: '#f87171' },
  { id: 'spooky', label: 'Ghost Eyes', color: '#c084fc' },
];

const TIMELINE_ACTIONS: Array<{ id: CharacterPose; label: string; color: string }> = [
  { id: 'idle', label: 'Idle', color: '#94a3b8' },
  { id: 'walk', label: 'Walk', color: '#22d3ee' },
  { id: 'sit', label: 'Sit', color: '#f59e0b' },
  { id: 'talk', label: 'Talk', color: '#38bdf8' },
  { id: 'run', label: 'Run', color: '#fb7185' },
  { id: 'namaste', label: 'Namaste', color: '#34d399' },
  { id: 'scared-cower', label: 'Scared', color: '#facc15' },
  { id: 'haunt', label: 'Haunt', color: '#c084fc' },
];

interface TimelinePanelProps {
  scenes: Scene[];
  activeSceneId: string;
  currentTime: number;
  selectedLayerId: string | null;
  audioClips?: AudioClip[];
  sceneGlobalOffset?: number;
  onSelectScene: (sceneId: string) => void;
  onAddScene: () => void;
  onDuplicateScene: (sceneId: string) => void;
  onDeleteScene: (sceneId: string) => void;
  onChangeSceneDuration: (sceneId: string, duration: number) => void;
  onScrubTime: (time: number) => void;
  onSelectLayer: (layerId: string) => void;
  onSetEmotionKeyframe?: (
    layerId: string,
    time: number,
    expression: CharacterExpression,
  ) => void;
  onDeleteEmotionKeyframe?: (layerId: string, keyframeId: string) => void;
  onSetActionKeyframe?: (layerId: string, time: number, pose: CharacterPose) => void;
  onDeleteActionKeyframe?: (layerId: string, keyframeId: string) => void;
  onToggleLayerVisible?: (layerId: string) => void;
  onToggleLayerLocked?: (layerId: string) => void;
  onToggleLayerAudioMute?: (layerId: string) => void;
  onAddCameraKeyframe?: (time: number) => void;
  onDeleteCameraKeyframe?: (index: number) => void;
  onChangeSceneTransition?: (transition: TransitionEffectId) => void;
  onMoveLayerOrder?: (layerId: string, delta: -1 | 1) => void;
  onDuplicateLayer?: (layerId: string) => void;
  onDeleteLayer?: (layerId: string) => void;
}

export const TimelinePanel: React.FC<TimelinePanelProps> = ({
  scenes,
  activeSceneId,
  currentTime,
  selectedLayerId,
  audioClips = [],
  sceneGlobalOffset = 0,
  onSelectScene,
  onAddScene,
  onDuplicateScene,
  onDeleteScene,
  onChangeSceneDuration,
  onScrubTime,
  onSelectLayer,
  onSetEmotionKeyframe,
  onDeleteEmotionKeyframe,
  onSetActionKeyframe,
  onDeleteActionKeyframe,
  onToggleLayerVisible,
  onToggleLayerLocked,
  onToggleLayerAudioMute,
  onAddCameraKeyframe,
  onDeleteCameraKeyframe,
  onChangeSceneTransition,
  onMoveLayerOrder,
  onDuplicateLayer,
  onDeleteLayer,
}) => {
  const activeScene = scenes.find((s) => s.id === activeSceneId) ?? scenes[0];
  const activeTransition = activeScene.studioEffects?.transition ?? 'none';
  const dur = Math.max(0.5, activeScene.duration);
  const playheadPct = Math.min(99, Math.max(1, (currentTime / dur) * 100));

  const targetChar: CharacterLayer | undefined =
    (activeScene.layers.find(
      (l) => l.id === selectedLayerId && l.kind === 'character',
    ) as CharacterLayer | undefined) ??
    (activeScene.layers.find((l) => l.kind === 'character') as CharacterLayer | undefined);

  const lipSample =
    targetChar && audioClips.length > 0
      ? sampleMouthState(
          audioClips,
          activeScene.id,
          currentTime,
          sceneGlobalOffset,
          targetChar.linkedAudioClipId,
        )
      : null;

  const waveBars = buildAudioWaveformBars(
    audioClips,
    activeScene.id,
    dur,
    sceneGlobalOffset,
    48,
  );

  const scrubFromBarClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width)));
    onScrubTime(Math.round(ratio * dur * 100) / 100);
  };

  return (
    <div className="panel-scroll">
      <section className="tool-section">
        <div className="section-between">
          <div className="section-title">
            <Film size={16} /> <span>Scenes ({scenes.length})</span>
          </div>
          <div className="chip-row">
            <button
              type="button"
              className="btn btn-secondary small"
              title="Split active scene at current playhead position (STPro style)"
              onClick={() => {
                const split = computeSplitDurations(dur, currentTime);
                if (!split.canSplit) return;
                onDuplicateScene(activeScene.id);
                onChangeSceneDuration(activeScene.id, split.firstDuration);
              }}
            >
              ✂ Split at {currentTime.toFixed(1)}s
            </button>
            <button
              type="button"
              className="btn btn-secondary small"
              title="Clone background, characters & props into next timeline clip"
              onClick={() => onDuplicateScene(activeScene.id)}
            >
              <Copy size={13} /> Duplicate Scene
            </button>
            <button type="button" className="btn btn-primary small" onClick={onAddScene}>
              <Plus size={14} /> Add Scene
            </button>
          </div>
        </div>
        <div className="chip-row" style={{ marginTop: 8, marginBottom: 6, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 11, color: '#94a3b8', marginRight: 4 }}>Transition:</span>
          {OPEN_MONTAGE_TRANSITIONS.map((tr) => (
            <button
              key={tr.id}
              type="button"
              className={`cat-pill ${activeTransition === tr.id ? 'active' : ''}`}
              onClick={() => {
                onChangeSceneTransition?.(tr.id as TransitionEffectId);
                const stage = document.querySelector('.stage-wrapper, .canvas-stage, main');
                if (stage && tr.id !== 'none') {
                  stage.classList.remove('css-blur', 'css-dissolve', 'css-scale', 'css-light');
                  void (stage as HTMLElement).offsetWidth;
                  stage.classList.add(tr.id);
                }
              }}
            >
              {tr.label}
            </button>
          ))}
        </div>
        <div className="scene-strip">
          {scenes.map((scene, idx) => (
            <div
              key={scene.id}
              className={`scene-pill ${scene.id === activeScene.id ? 'active' : ''}`}
            >
              <button
                type="button"
                className="scene-pill-main"
                onClick={() => onSelectScene(scene.id)}
              >
                <span className="scene-idx">#{idx + 1}</span>
                <span>{scene.name}</span>
                <span className="scene-dur">{scene.duration.toFixed(1)}s</span>
              </button>
              <button
                type="button"
                className="icon-btn tiny"
                title="Duplicate scene"
                onClick={() => onDuplicateScene(scene.id)}
              >
                <Copy size={12} />
              </button>
              {scenes.length > 1 && (
                <button
                  type="button"
                  className="icon-btn tiny danger"
                  title="Delete scene"
                  onClick={() => onDeleteScene(scene.id)}
                >
                  <Trash2 size={12} />
                </button>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="tool-section">
        <div className="section-between">
          <span className="section-title">Playhead: {currentTime.toFixed(2)}s</span>
          <label className="inline-control">
            <span>Duration</span>
            <input
              type="range"
              min="1"
              max="20"
              step="0.5"
              value={activeScene.duration}
              onChange={(e) =>
                onChangeSceneDuration(activeScene.id, parseFloat(e.target.value))
              }
            />
            <span>{activeScene.duration.toFixed(1)}s</span>
          </label>
        </div>
        <input
          type="range"
          className="timeline-scrubber"
          min="0"
          max={activeScene.duration}
          step="0.02"
          value={Math.min(currentTime, activeScene.duration)}
          onChange={(e) => onScrubTime(parseFloat(e.target.value))}
          aria-label="Scene playhead"
        />
      </section>

      <section className="tool-section">
        <div className="section-title">
          <Layers size={16} /> <span>Timeline Tracks ({activeScene.layers.length} Layers)</span>
        </div>
        <div className="timeline-tracks">
          <div className="track-row">
            <div className="track-label">
              <span className="track-kind">background</span>
              <span className="track-name">{activeScene.background.presetId}</span>
            </div>
            <div className="track-bar" onClick={scrubFromBarClick}>
              <span className="playhead-needle" style={{ left: `${playheadPct}%` }} />
            </div>
          </div>

          <div className="track-row">
            <div className="track-label">
              <span className="track-kind" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Camera size={11} /> camera track
              </span>
              <span className="track-name">
                {(activeScene.camera?.cameraKeyframes?.length ?? 0)} kf · {(activeScene.camera?.zoom ?? 1).toFixed(1)}x
              </span>
            </div>
            <div className="track-bar" onClick={scrubFromBarClick}>
              <span className="playhead-needle" style={{ left: `${playheadPct}%` }} />
              {(activeScene.camera?.cameraKeyframes ?? []).map((ckf, idx) => {
                const pct = (ckf.time / dur) * 100;
                return (
                  <button
                    key={`${ckf.time}-${idx}`}
                    type="button"
                    className="kf-diamond"
                    style={{ left: `${Math.min(98, Math.max(2, pct))}%`, background: '#f59e0b' }}
                    title={`Cam ${ckf.zoom.toFixed(1)}x @ ${ckf.time.toFixed(2)}s (Right-click to remove)`}
                    onClick={(ev) => {
                      ev.stopPropagation();
                      onScrubTime(ckf.time);
                    }}
                    onContextMenu={(ev) => {
                      ev.preventDefault();
                      onDeleteCameraKeyframe?.(idx);
                    }}
                  />
                );
              })}
              {onAddCameraKeyframe && (
                <button
                  type="button"
                  className="cat-pill"
                  style={{ position: 'absolute', right: 4, top: 2, padding: '1px 6px', fontSize: 10 }}
                  onClick={(ev) => {
                    ev.stopPropagation();
                    onAddCameraKeyframe(currentTime);
                  }}
                >
                  + Cam KF
                </button>
              )}
            </div>
          </div>

          {[...activeScene.layers].reverse().map((layer) => (
            <div
              key={layer.id}
              className={`track-row ${selectedLayerId === layer.id ? 'active' : ''}`}
              onClick={() => onSelectLayer(layer.id)}
            >
              <div className="track-label">
                <span className="track-kind">{layer.kind}</span>
                <span className="track-name">{layer.name}</span>
                <span className="chip-row" style={{ gap: 2, marginTop: 2 }} onClick={(e) => e.stopPropagation()}>
                  {onToggleLayerVisible && (
                    <button
                      type="button"
                      className="icon-btn tiny"
                      title={layer.visible ? 'Hide layer' : 'Show layer'}
                      onClick={() => onToggleLayerVisible(layer.id)}
                    >
                      {layer.visible ? <Eye size={11} /> : <EyeOff size={11} />}
                    </button>
                  )}
                  {onToggleLayerLocked && (
                    <button
                      type="button"
                      className="icon-btn tiny"
                      title={layer.locked ? 'Unlock layer' : 'Lock layer'}
                      onClick={() => onToggleLayerLocked(layer.id)}
                    >
                      {layer.locked ? <Lock size={11} /> : <Unlock size={11} />}
                    </button>
                  )}
                  {onToggleLayerAudioMute && layer.kind === 'character' && (
                    <button
                      type="button"
                      className="icon-btn tiny"
                      title={layer.animateTalk ? 'Mute talk lip-sync' : 'Unmute talk lip-sync'}
                      onClick={() => onToggleLayerAudioMute(layer.id)}
                    >
                      {layer.animateTalk ? <Volume2 size={11} /> : <VolumeX size={11} />}
                    </button>
                  )}
                  {onMoveLayerOrder && (
                    <>
                      <button
                        type="button"
                        className="icon-btn tiny"
                        title="Bring layer forward (ऊपर)"
                        onClick={() => onMoveLayerOrder(layer.id, 1)}
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className="icon-btn tiny"
                        title="Send layer backward (नीचे)"
                        onClick={() => onMoveLayerOrder(layer.id, -1)}
                      >
                        ↓
                      </button>
                    </>
                  )}
                  {onDuplicateLayer && (
                    <button
                      type="button"
                      className="icon-btn tiny"
                      title="Duplicate layer"
                      onClick={() => onDuplicateLayer(layer.id)}
                    >
                      <Copy size={11} />
                    </button>
                  )}
                  {onDeleteLayer && (
                    <button
                      type="button"
                      className="icon-btn tiny danger"
                      title="Delete layer"
                      onClick={() => onDeleteLayer(layer.id)}
                    >
                      <Trash2 size={11} />
                    </button>
                  )}
                </span>
              </div>
              <div className="track-bar" onClick={scrubFromBarClick}>
                <span className="playhead-needle" style={{ left: `${playheadPct}%` }} />
                {layer.keyframes.map((kf) => {
                  const pct = (kf.time / dur) * 100;
                  return (
                    <button
                      key={kf.id}
                      type="button"
                      className="kf-diamond"
                      style={{ left: `${Math.min(98, Math.max(2, pct))}%` }}
                      title={`Jump to keyframe at ${kf.time.toFixed(2)}s`}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        onSelectLayer(layer.id);
                        onScrubTime(kf.time);
                      }}
                    />
                  );
                })}
              </div>
            </div>
          ))}

          {/* Dedicated Lip-Sync / Expression Keyframe Track above Audio */}
          {targetChar && (
            <div className="track-row active">
              <div className="track-label">
                <span className="track-kind" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Smile size={11} /> lip-sync / expr
                </span>
                <span className="track-name">
                  {targetChar.name} • {lipSample?.viseme && lipSample.viseme !== 'rest' ? `Mouth ${lipSample.viseme}` : 'Closed'}
                </span>
              </div>
              <div
                className="track-bar"
                title="Tap anywhere on track to jump frame & switch character expression"
                onClick={scrubFromBarClick}
              >
                <span className="playhead-needle" style={{ left: `${playheadPct}%` }} />
                {(targetChar.emotionKeyframes ?? []).map((ekf) => {
                  const pct = (ekf.time / dur) * 100;
                  const meta = TIMELINE_EXPRESSIONS.find((m) => m.id === ekf.expression);
                  return (
                    <button
                      key={ekf.id}
                      type="button"
                      className="kf-diamond"
                      style={{
                        left: `${Math.min(98, Math.max(2, pct))}%`,
                        background: meta?.color ?? '#38bdf8',
                      }}
                      title={`${meta?.label ?? ekf.expression} @ ${ekf.time.toFixed(2)}s (Right-click or tap Inspector to remove)`}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        onSelectLayer(targetChar.id);
                        onScrubTime(ekf.time);
                      }}
                      onContextMenu={(ev) => {
                        ev.preventDefault();
                        onDeleteEmotionKeyframe?.(targetChar.id, ekf.id);
                      }}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* Quick-Switch Emotion Keyframe Palette for the current frame */}
          {targetChar && onSetEmotionKeyframe && (
            <div className="chip-row" style={{ padding: '2px 4px' }}>
              <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                Frame {currentTime.toFixed(2)}s Expression:
              </span>
              {TIMELINE_EXPRESSIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="cat-pill"
                  onClick={() => onSetEmotionKeyframe(targetChar.id, currentTime, item.id)}
                >
                  <span className="swatch-dot small" style={{ background: item.color }} />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          )}

          {/* Dedicated Character Action Track (Walk -> Sit -> Talk) */}
          {targetChar && (
            <div className="track-row active">
              <div className="track-label">
                <span className="track-kind" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <Footprints size={11} /> action track
                </span>
                <span className="track-name">{targetChar.name} ({targetChar.pose})</span>
              </div>
              <div className="track-bar" onClick={scrubFromBarClick}>
                <span className="playhead-needle" style={{ left: `${playheadPct}%` }} />
                {(targetChar.actionKeyframes ?? []).map((akf) => {
                  const pct = (akf.time / dur) * 100;
                  const meta = TIMELINE_ACTIONS.find((m) => m.id === akf.pose);
                  return (
                    <button
                      key={akf.id}
                      type="button"
                      className="kf-diamond"
                      style={{
                        left: `${Math.min(98, Math.max(2, pct))}%`,
                        background: meta?.color ?? '#22d3ee',
                      }}
                      title={`${meta?.label ?? akf.pose} @ ${akf.time.toFixed(2)}s (Right-click to remove)`}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        onSelectLayer(targetChar.id);
                        onScrubTime(akf.time);
                      }}
                      onContextMenu={(ev) => {
                        ev.preventDefault();
                        onDeleteActionKeyframe?.(targetChar.id, akf.id);
                      }}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {targetChar && onSetActionKeyframe && (
            <div className="chip-row" style={{ padding: '2px 4px' }}>
              <span style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                Frame {currentTime.toFixed(2)}s Action:
              </span>
              {TIMELINE_ACTIONS.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="cat-pill"
                  onClick={() => onSetActionKeyframe(targetChar.id, currentTime, item.id)}
                >
                  <span className="swatch-dot small" style={{ background: item.color }} />
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          )}

          {/* Audio Waveform Track directly below Lip-Sync / Expression */}
          <div className="track-row">
            <div className="track-label">
              <span className="track-kind" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Mic size={11} /> audio wave
              </span>
              <span className="track-name">
                {audioClips.length > 0 ? `${audioClips.length} clip(s) synced` : 'No audio'}
              </span>
            </div>
            <div className="track-bar waveform-track" onClick={scrubFromBarClick}>
              <span className="playhead-needle" style={{ left: `${playheadPct}%` }} />
              {waveBars.map((amp, i) => (
                <span
                  key={i}
                  className="wave-bar"
                  style={{ height: `${Math.max(12, Math.round(amp * 100))}%` }}
                />
              ))}
            </div>
          </div>
        </div>
      </section>
      <ColourGradingPanel />
      <EditorSettingsPanel />
      <ProToolsIntegrationBar currentTime={currentTime} duration={dur} />
    </div>
  );
};
