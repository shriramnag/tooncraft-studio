import React from 'react';
import { Copy, Film, Layers, Plus, Trash2 } from 'lucide-react';
import type { Scene } from '../types/studio';

interface TimelinePanelProps {
  scenes: Scene[];
  activeSceneId: string;
  currentTime: number;
  selectedLayerId: string | null;
  onSelectScene: (sceneId: string) => void;
  onAddScene: () => void;
  onDuplicateScene: (sceneId: string) => void;
  onDeleteScene: (sceneId: string) => void;
  onChangeSceneDuration: (sceneId: string, duration: number) => void;
  onScrubTime: (time: number) => void;
  onSelectLayer: (layerId: string) => void;
}

export const TimelinePanel: React.FC<TimelinePanelProps> = ({
  scenes,
  activeSceneId,
  currentTime,
  selectedLayerId,
  onSelectScene,
  onAddScene,
  onDuplicateScene,
  onDeleteScene,
  onChangeSceneDuration,
  onScrubTime,
  onSelectLayer,
}) => {
  const activeScene = scenes.find((s) => s.id === activeSceneId) ?? scenes[0];

  return (
    <div className="panel-scroll">
      <section className="tool-section">
        <div className="section-between">
          <div className="section-title">
            <Film size={16} /> <span>Scenes ({scenes.length})</span>
          </div>
          <button type="button" className="btn btn-primary small" onClick={onAddScene}>
            <Plus size={14} /> Add Scene
          </button>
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
          <Layers size={16} /> <span>Layers &amp; Keyframes ({activeScene.layers.length})</span>
        </div>
        {activeScene.layers.length === 0 ? (
          <p className="muted-note">No layers in this scene yet. Open the Add tab to insert characters or props.</p>
        ) : (
          <div className="timeline-tracks">
            {[...activeScene.layers].reverse().map((layer) => (
              <div
                key={layer.id}
                className={`track-row ${selectedLayerId === layer.id ? 'active' : ''}`}
                onClick={() => onSelectLayer(layer.id)}
              >
                <div className="track-label">
                  <span className="track-kind">{layer.kind}</span>
                  <span className="track-name">{layer.name}</span>
                </div>
                <div className="track-bar">
                  {layer.keyframes.map((kf) => {
                    const pct = (kf.time / Math.max(0.5, activeScene.duration)) * 100;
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
          </div>
        )}
      </section>
    </div>
  );
};
