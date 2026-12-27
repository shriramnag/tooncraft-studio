import React, { useEffect, useState } from 'react';
import { RotateCcw, Sliders } from 'lucide-react';

export interface SceneColourGrading {
  brightness: number; // 0.5 .. 1.6
  contrast: number;   // 0.5 .. 1.6
  saturation: number; // 0 .. 2
  hue: number;        // -180 .. 180
  temperature: number;// -50 .. 50 (sepia/cool feel)
  tint: string;
}

const DEFAULT_GRADING: SceneColourGrading = {
  brightness: 1,
  contrast: 1,
  saturation: 1,
  hue: 0,
  temperature: 0,
  tint: '#ffffff',
};

function applyGradingToStage(g: SceneColourGrading): void {
  const stage = document.querySelector('.stage-wrapper, .canvas-stage, canvas');
  if (!stage) return;
  const sepia = Math.max(0, g.temperature) / 100;
  const hueShift = g.hue + (g.temperature < 0 ? g.temperature * 0.4 : 0);
  (stage as HTMLElement).style.filter =
    `brightness(${g.brightness}) contrast(${g.contrast}) saturate(${g.saturation}) hue-rotate(${hueShift}deg) sepia(${sepia.toFixed(2)})`;
}

export const ColourGradingPanel: React.FC = () => {
  const [g, setG] = useState<SceneColourGrading>(DEFAULT_GRADING);

  useEffect(() => {
    applyGradingToStage(g);
  }, [g]);

  const update = <K extends keyof SceneColourGrading>(key: K, val: SceneColourGrading[K]) => {
    setG((prev) => ({ ...prev, [key]: val }));
  };

  return (
    <section className="tool-section" style={{ marginTop: 10 }}>
      <div className="section-between">
        <div className="section-title">
          <Sliders size={15} /> <span>Colour Grading (STPro Style)</span>
        </div>
        <button
          type="button"
          className="btn btn-secondary small"
          onClick={() => setG(DEFAULT_GRADING)}
        >
          <RotateCcw size={12} /> Reset All
        </button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginTop: 8, fontSize: 11 }}>
        <label>
          Brightness ({g.brightness.toFixed(2)})
          <input type="range" min={0.5} max={1.6} step={0.05} value={g.brightness} onChange={(e) => update('brightness', Number(e.target.value))} style={{ width: '100%' }} />
        </label>
        <label>
          Contrast ({g.contrast.toFixed(2)})
          <input type="range" min={0.5} max={1.6} step={0.05} value={g.contrast} onChange={(e) => update('contrast', Number(e.target.value))} style={{ width: '100%' }} />
        </label>
        <label>
          Saturation ({g.saturation.toFixed(2)})
          <input type="range" min={0} max={2} step={0.05} value={g.saturation} onChange={(e) => update('saturation', Number(e.target.value))} style={{ width: '100%' }} />
        </label>
        <label>
          Hue ({g.hue}°)
          <input type="range" min={-180} max={180} step={5} value={g.hue} onChange={(e) => update('hue', Number(e.target.value))} style={{ width: '100%' }} />
        </label>
        <label>
          Temperature ({g.temperature})
          <input type="range" min={-50} max={50} step={2} value={g.temperature} onChange={(e) => update('temperature', Number(e.target.value))} style={{ width: '100%' }} />
        </label>
        <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingTop: 10 }}>
          <span>Tint</span>
          <input type="color" value={g.tint} onChange={(e) => update('tint', e.target.value)} />
        </label>
      </div>
    </section>
  );
};
