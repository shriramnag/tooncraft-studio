import React, { useRef } from 'react';
import {
  Activity,
  Armchair,
  BedDouble,
  Camera,
  Car,
  Footprints,
  Hand,
  MessageCircle,
  Pickaxe,
  Play,
  Skull,
  Smile,
  Sparkles,
  Tractor,
  Upload,
  Wheat,
  Zap,
} from 'lucide-react';
import type {
  CharacterExpression,
  CharacterLayer,
  CharacterPose,
  InteractToolId,
  MocapClip,
  StudioLayer,
} from '../types/studio';
import { MOCAP_CATALOG, parseBvhToMocapClip } from '../engine/mocap';

export interface AnimationActionPreset {
  id: string;
  label: string;
  subtitle: string;
  pose: CharacterPose;
  expression: CharacterExpression;
  animateTalk: boolean;
  horrorReactive?: boolean;
  interactTool?: InteractToolId;
}

export const CHARACTER_ANIMATION_PRESETS: AnimationActionPreset[] = [
  {
    id: 'walk',
    label: 'Walking',
    subtitle: 'Arms & legs walk cycle',
    pose: 'walk',
    expression: 'happy',
    animateTalk: false,
    horrorReactive: false,
  },
  {
    id: 'run',
    label: 'Running',
    subtitle: 'Fast sprint stride & lean',
    pose: 'run',
    expression: 'surprised',
    animateTalk: false,
    horrorReactive: false,
  },
  {
    id: 'scared-shake',
    label: 'Scared Shake',
    subtitle: 'Fear tremble + wide eyes',
    pose: 'scared-shake',
    expression: 'scared',
    animateTalk: false,
    horrorReactive: true,
  },
  {
    id: 'talk',
    label: 'Talking',
    subtitle: 'Lip-sync & speech mouth',
    pose: 'idle',
    expression: 'talking',
    animateTalk: true,
    horrorReactive: false,
  },
  {
    id: 'wave',
    label: 'Waving',
    subtitle: 'Friendly hand wave',
    pose: 'wave',
    expression: 'happy',
    animateTalk: true,
    horrorReactive: false,
  },
  {
    id: 'jump',
    label: 'Jumping',
    subtitle: 'Excited jump bounce',
    pose: 'jump',
    expression: 'surprised',
    animateTalk: false,
    horrorReactive: false,
  },
  {
    id: 'sleep',
    label: 'Sleeping',
    subtitle: 'Reclined rest + Zzz',
    pose: 'sleep',
    expression: 'happy',
    animateTalk: false,
    horrorReactive: false,
  },
  {
    id: 'sit',
    label: 'Sitting',
    subtitle: 'Seated storytelling pose',
    pose: 'sit',
    expression: 'happy',
    animateTalk: true,
    horrorReactive: false,
  },
  {
    id: 'haunt',
    label: 'Haunt / Spooky',
    subtitle: 'Erratic hands + scary eyes + audio twitch',
    pose: 'haunt',
    expression: 'spooky',
    animateTalk: true,
    horrorReactive: true,
    interactTool: 'none',
  },
  {
    id: 'plough',
    label: 'Hal Chalana (Plough)',
    subtitle: 'Walk + push plough with soil spray',
    pose: 'plough',
    expression: 'happy',
    animateTalk: true,
    horrorReactive: false,
    interactTool: 'plough',
  },
  {
    id: 'dig',
    label: 'Phawda / Kudali (Dig)',
    subtitle: 'Swing shovel or pickaxe actively',
    pose: 'dig',
    expression: 'happy',
    animateTalk: false,
    horrorReactive: false,
    interactTool: 'shovel',
  },
  {
    id: 'tractor-plough',
    label: 'Tractor + Hal Chalana',
    subtitle: 'Drive tractor pulling plough + flying soil',
    pose: 'tractor-plough',
    expression: 'happy',
    animateTalk: true,
    horrorReactive: false,
    interactTool: 'tractor-plough',
  },
  {
    id: 'drive-tractor',
    label: 'Drive Tractor',
    subtitle: 'Steer farm tractor + smoke & wheels',
    pose: 'drive-tractor',
    expression: 'happy',
    animateTalk: true,
    horrorReactive: false,
    interactTool: 'tractor',
  },
  {
    id: 'drive-car',
    label: 'Drive Car',
    subtitle: 'Steer car + spinning wheels',
    pose: 'drive-car',
    expression: 'cool',
    animateTalk: true,
    horrorReactive: false,
    interactTool: 'car',
  },
  {
    id: 'harvest',
    label: 'Fasal Katai (Harvest)',
    subtitle: 'Sickle reaping golden field crops',
    pose: 'harvest',
    expression: 'happy',
    animateTalk: true,
    horrorReactive: false,
    interactTool: 'harvest',
  },
  {
    id: 'carry-pot',
    label: 'Matka Pani (Village Walk)',
    subtitle: 'Carry clay water pot walking gracefully',
    pose: 'carry-pot',
    expression: 'happy',
    animateTalk: true,
    horrorReactive: false,
    interactTool: 'carry-pot',
  },
  {
    id: 'idle',
    label: 'Idle',
    subtitle: 'Gentle breathing stand',
    pose: 'idle',
    expression: 'happy',
    animateTalk: false,
    horrorReactive: false,
    interactTool: 'none',
  },
];

interface AnimationsPanelProps {
  layers: StudioLayer[];
  selectedLayerId: string | null;
  isPlaying: boolean;
  onSelectLayer: (layerId: string) => void;
  onApplyCharacterAnimation: (layerId: string, preset: AnimationActionPreset) => void;
  onUpdateCharacterMocap: (
    layerId: string,
    patch: {
      mocapClipId?: string | null;
      customMocapClip?: MocapClip | null;
      autoSyncMotion?: boolean;
    },
  ) => void;
  onOpenCamTracker: (layerId: string) => void;
  onTogglePlay: () => void;
  onNotify: (msg: string) => void;
}

function getActionIcon(id: string) {
  switch (id) {
    case 'walk':
      return <Footprints size={18} />;
    case 'talk':
      return <MessageCircle size={18} />;
    case 'wave':
      return <Hand size={18} />;
    case 'jump':
      return <Zap size={18} />;
    case 'sleep':
      return <BedDouble size={18} />;
    case 'sit':
      return <Armchair size={18} />;
    case 'haunt':
      return <Skull size={18} />;
    case 'plough':
      return <Wheat size={18} />;
    case 'dig':
      return <Pickaxe size={18} />;
    case 'drive-tractor':
    case 'tractor-plough':
      return <Tractor size={18} />;
    case 'drive-car':
      return <Car size={18} />;
    case 'harvest':
      return <Wheat size={18} />;
    case 'carry-pot':
      return <Footprints size={18} />;
    case 'idle':
    default:
      return <Smile size={18} />;
  }
}

export const AnimationsPanel: React.FC<AnimationsPanelProps> = ({
  layers,
  selectedLayerId,
  isPlaying,
  onSelectLayer,
  onApplyCharacterAnimation,
  onUpdateCharacterMocap,
  onOpenCamTracker,
  onTogglePlay,
  onNotify,
}) => {
  const bvhInputRef = useRef<HTMLInputElement | null>(null);
  const characters = layers.filter((l): l is CharacterLayer => l.kind === 'character');
  const activeCharacter =
    characters.find((c) => c.id === selectedLayerId) ?? characters[0] ?? null;

  if (!activeCharacter) {
    return (
      <div className="panel-scroll">
        <div className="empty-state">
          <p>No animated character in this scene yet. Open the Add tab to insert a character first.</p>
        </div>
      </div>
    );
  }

  const isPresetActive = (preset: AnimationActionPreset) => {
    if (preset.id === 'talk') {
      return activeCharacter.pose === 'idle' && activeCharacter.expression === 'talking';
    }
    if (preset.id === 'idle') {
      return activeCharacter.pose === 'idle' && activeCharacter.expression !== 'talking';
    }
    return activeCharacter.pose === preset.pose;
  };

  return (
    <div className="panel-scroll">
      <section className="tool-section">
        <div className="section-between">
          <div className="section-title">
            <Sparkles size={16} />
            <span>Target Character</span>
          </div>
          <div className="chip-row">
            <button
              type="button"
              className="btn btn-secondary small"
              onClick={() => onOpenCamTracker(activeCharacter.id)}
            >
              <Camera size={13} /> AI Cam Track
            </button>
            {!isPlaying && (
              <button type="button" className="btn btn-primary small" onClick={onTogglePlay}>
                <Play size={13} /> Preview
              </button>
            )}
          </div>
        </div>
        <div className="scene-strip">
          {characters.map((char) => (
            <button
              key={char.id}
              type="button"
              className={`cat-pill ${char.id === activeCharacter.id ? 'active' : ''}`}
              onClick={() => onSelectLayer(char.id)}
            >
              <span
                className="swatch-dot small"
                style={{ background: char.primaryColor }}
              />
              <span>{char.name}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="tool-section">
        <div className="section-between">
          <div className="section-title">
            <Activity size={16} />
            <span>Motion Capture &amp; Auto-Sync (BVH)</span>
          </div>
          <button
            type="button"
            className="btn btn-secondary small"
            onClick={() => bvhInputRef.current?.click()}
          >
            <Upload size={13} /> Import .BVH
          </button>
          <input
            ref={bvhInputRef}
            type="file"
            accept=".bvh,.txt"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = '';
              if (!file) return;
              file
                .text()
                .then((txt) => {
                  const clip = parseBvhToMocapClip(txt, file.name.replace(/\.[^.]+$/, ''));
                  onUpdateCharacterMocap(activeCharacter.id, {
                    mocapClipId: 'custom',
                    customMocapClip: clip,
                    autoSyncMotion: true,
                  });
                  onNotify(`Imported BVH mocap "${clip.name}" (${clip.frames.length} frames)`);
                })
                .catch((err) => {
                  onNotify(err instanceof Error ? err.message : 'Failed to parse BVH file');
                });
            }}
          />
        </div>

        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={activeCharacter.autoSyncMotion ?? true}
            onChange={(e) =>
              onUpdateCharacterMocap(activeCharacter.id, {
                autoSyncMotion: e.target.checked,
              })
            }
          />
          <span>Auto-Sync Movement to Audio &amp; Timeline</span>
        </label>

        <div className="scene-strip">
          <button
            type="button"
            className={`cat-pill ${!activeCharacter.mocapClipId || activeCharacter.mocapClipId === 'none' ? 'active' : ''}`}
            onClick={() => {
              onUpdateCharacterMocap(activeCharacter.id, { mocapClipId: 'none' });
              onNotify('Cleared BVH mocap clip');
            }}
          >
            None
          </button>
          {activeCharacter.customMocapClip && (
            <button
              type="button"
              className={`cat-pill ${activeCharacter.mocapClipId === 'custom' ? 'active' : ''}`}
              onClick={() => {
                onUpdateCharacterMocap(activeCharacter.id, { mocapClipId: 'custom' });
                onNotify(`Synced custom BVH: ${activeCharacter.customMocapClip?.name}`);
              }}
            >
              {activeCharacter.customMocapClip.name}
            </button>
          )}
          {MOCAP_CATALOG.map((clip) => (
            <button
              key={clip.id}
              type="button"
              className={`cat-pill ${activeCharacter.mocapClipId === clip.id ? 'active' : ''}`}
              onClick={() => {
                onUpdateCharacterMocap(activeCharacter.id, {
                  mocapClipId: clip.id,
                  autoSyncMotion: true,
                });
                onNotify(`Applied Mocap "${clip.name}" (Auto-Synced)`);
              }}
            >
              {clip.name}
            </button>
          ))}
        </div>
      </section>

      <section className="tool-section">
        <div className="section-title">
          <span>1-Click Character Animations (Tap to Apply)</span>
        </div>
        <div className="anim-grid">
          {CHARACTER_ANIMATION_PRESETS.map((preset) => {
            const active = isPresetActive(preset);
            return (
              <button
                key={preset.id}
                type="button"
                className={`anim-card ${active ? 'active' : ''}`}
                onClick={() => {
                  onSelectLayer(activeCharacter.id);
                  onApplyCharacterAnimation(activeCharacter.id, preset);
                }}
              >
                <span className="anim-icon">{getActionIcon(preset.id)}</span>
                <span className="asset-name">{preset.label}</span>
                <span className="asset-sub">{preset.subtitle}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
