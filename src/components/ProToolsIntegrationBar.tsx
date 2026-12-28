import React, { useState } from 'react';
import { Layers, Link2, Subtitles } from 'lucide-react';
import { DEFAULT_ONION_SKIN, getOnionSkinSamples } from '../engine/onionSkinning';
import { getShortsSafeZone, applySmartSnap } from '../engine/smartGuidesSafeZone';
import { evaluateAnimatedSubtitle, type SubtitleAnimStyle } from '../engine/animatedSubtitles';
import { resolveParentedTransform } from '../engine/layerParenting';
import {
  QUICK_TINT_PRESETS,
  UNIFIED_SLOT_DRAW_ORDER,
  evaluateProceduralLife,
} from '../engine/unified2DCharacterRuntime';

interface ProToolsIntegrationBarProps {
  currentTime: number;
  duration: number;
}

export const ProToolsIntegrationBar: React.FC<ProToolsIntegrationBarProps> = ({
  currentTime,
  duration,
}) => {
  const [onionEnabled, setOnionEnabled] = useState(false);
  const [safeZoneEnabled, setSafeZoneEnabled] = useState(false);
  const [subtitleStyle, setSubtitleStyle] = useState<SubtitleAnimStyle>('pop');
  const [sampleText, setSampleText] = useState('नमस्ते गाँव वालों!');

  const onionSamples = getOnionSkinSamples(
    currentTime,
    duration,
    { ...DEFAULT_ONION_SKIN, enabled: onionEnabled },
  );
  const safeZone = getShortsSafeZone(360, 640);
  const snapPreview = applySmartSnap(182, 322, 360, 640);
  const parentPreview = resolveParentedTransform(
    { x: 100, y: 200, scale: 1, rotation: 0 },
    { childId: 'actor', parentId: 'bus', offsetX: 12, offsetY: -18 },
  );
  const life = evaluateProceduralLife(currentTime, 'idle');
  const subState = evaluateAnimatedSubtitle(sampleText, subtitleStyle, currentTime, duration);

  return (
    <section className="tool-section" style={{ marginTop: 10 }}>
      <div className="section-title">
        <Layers size={15} /> <span>Pro Tools (Onion Skin · Safe Zone · Subtitles · Parenting)</span>
      </div>
      <div className="chip-row" style={{ flexWrap: 'wrap', marginTop: 8 }}>
        <button
          type="button"
          className={`cat-pill ${onionEnabled ? 'active' : ''}`}
          onClick={() => setOnionEnabled((v) => !v)}
        >
          Onion Skin: {onionEnabled ? `ON (${onionSamples.length})` : 'OFF'}
        </button>
        <button
          type="button"
          className={`cat-pill ${safeZoneEnabled ? 'active' : ''}`}
          onClick={() => {
            const next = !safeZoneEnabled;
            setSafeZoneEnabled(next);
            const stage = document.querySelector('.stage-wrapper, .canvas-stage') as HTMLElement | null;
            if (stage) {
              stage.style.outline = next ? '2px dashed rgba(34, 211, 238, 0.8)' : '';
              stage.style.outlineOffset = next ? '-12px' : '';
            }
          }}
        >
          9:16 Safe Zone: {safeZoneEnabled ? 'ON' : 'OFF'}
        </button>
        <span className="cat-pill" style={{ opacity: 0.85 }}>
          <Link2 size={11} /> Parent Snap: ({Math.round(parentPreview.x)},{Math.round(parentPreview.y)})
        </span>
        <span className="cat-pill" style={{ opacity: 0.85 }}>
          Snap: {snapPreview.snappedX || snapPreview.snappedY ? 'CENTER' : 'FREE'} · {Math.round(safeZone.width)}×{Math.round(safeZone.height)}
        </span>
        <span className="cat-pill" style={{ opacity: 0.9, borderColor: '#22d3ee55' }}>
          Life2D: {UNIFIED_SLOT_DRAW_ORDER.length} slots · Blink {Math.round(life.blinkAmount * 100)}% · Sway {life.headSwayDeg.toFixed(1)}° · {Object.keys(QUICK_TINT_PRESETS).length} tints
        </span>
      </div>

      <div style={{ marginTop: 8, fontSize: 11 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
          <Subtitles size={13} />
          <input
            type="text"
            value={sampleText}
            onChange={(e) => setSampleText(e.target.value)}
            style={{ flex: 1, background: '#0f172a', color: '#f8fafc', border: '1px solid #334155', borderRadius: 6, padding: '3px 6px', fontSize: 11 }}
          />
          <select
            value={subtitleStyle}
            onChange={(e) => setSubtitleStyle(e.target.value as SubtitleAnimStyle)}
            style={{ background: '#0f172a', color: '#f8fafc', border: '1px solid #334155', borderRadius: 6, padding: '3px 6px', fontSize: 11 }}
          >
            <option value="static">Static</option>
            <option value="pop">Pop</option>
            <option value="typewriter">Typewriter</option>
            <option value="shake">Shake</option>
            <option value="fade">Fade</option>
          </select>
        </div>
        <div
          style={{
            background: 'rgba(15,23,42,0.7)',
            borderRadius: 6,
            padding: '4px 8px',
            color: '#fde68a',
            transform: `translate(${subState.offsetX}px, ${subState.offsetY}px) scale(${subState.scale})`,
            opacity: subState.opacity,
            transformOrigin: 'left center',
            display: 'inline-block',
          }}
        >
          {subState.visibleText || '...'}
        </div>
      </div>
    </section>
  );
};
