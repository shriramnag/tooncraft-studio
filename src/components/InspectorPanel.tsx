import React from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  FlipHorizontal,
  KeyRound,
  Lock,
  Trash2,
  Unlock,
} from 'lucide-react';
import type {
  BubbleStyle,
  CharacterExpression,
  CharacterPose,
  EasingMode,
  LayerTransform,
  StudioLayer,
  TailDirection,
} from '../types/studio';
import { interpolateLayerTransform } from '../engine/animation';

interface InspectorPanelProps {
  layer: StudioLayer | null;
  currentTime: number;
  sceneDuration: number;
  onUpdateLayer: (updater: (layer: StudioLayer) => StudioLayer) => void;
  onTransformChange: (layerId: string, next: LayerTransform) => void;
  onAddOrUpdateKeyframe: (layerId: string, easing: EasingMode) => void;
  onDeleteKeyframe: (layerId: string, keyframeId: string) => void;
  onMoveLayerOrder: (layerId: string, delta: -1 | 1) => void;
  onDuplicateLayer: (layerId: string) => void;
  onDeleteLayer: (layerId: string) => void;
}

export const InspectorPanel: React.FC<InspectorPanelProps> = ({
  layer,
  currentTime,
  sceneDuration,
  onUpdateLayer,
  onTransformChange,
  onAddOrUpdateKeyframe,
  onDeleteKeyframe,
  onMoveLayerOrder,
  onDuplicateLayer,
  onDeleteLayer,
}) => {
  if (!layer) {
    return (
      <div className="empty-state">
        <p>Tap any character, prop, bubble, or sticker on the canvas to edit its properties and keyframes.</p>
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
            className="icon-btn"
            title="Flip horizontal"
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
                {kf.time.toFixed(2)}s ({kf.easing === 'easeInOut' ? 'Ease' : 'Lin'})
              </span>
            ))}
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
                <option value="happy">Happy</option>
                <option value="talking">Talking</option>
                <option value="surprised">Surprised</option>
                <option value="cool">Cool Shades</option>
              </select>
            </label>
            <label className="select-field">
              <span>Pose</span>
              <select
                value={layer.pose}
                onChange={(e) =>
                  onUpdateLayer((prev) =>
                    prev.kind === 'character'
                      ? { ...prev, pose: e.target.value as CharacterPose }
                      : prev,
                  )
                }
              >
                <option value="idle">Idle</option>
                <option value="wave">Wave Hand</option>
                <option value="walk">Walk Cycle</option>
                <option value="jump">Jump Bounce</option>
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
          </div>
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
            <span>Auto mouth animation during playback</span>
          </label>
        </section>
      )}

      {layer.kind === 'prop' && (
        <section className="tool-section">
          <div className="section-title">
            <span>Prop Color</span>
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
    </div>
  );
};
