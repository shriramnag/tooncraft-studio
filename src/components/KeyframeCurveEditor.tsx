import React, { useRef, useState } from 'react';

export type BezierTuple = [number, number, number, number];

export const BEZIER_CURVE_PRESETS: Array<{ id: string; label: string; bezier: BezierTuple }> = [
  { id: 'linear', label: 'Linear', bezier: [0, 0, 1, 1] },
  { id: 'ease-in-out', label: 'Ease In-Out', bezier: [0.42, 0, 0.58, 1] },
  { id: 'snap-out', label: 'Snap Out', bezier: [0.16, 1, 0.3, 1] },
  { id: 'overshoot', label: 'Bounce', bezier: [0.34, 1.56, 0.64, 1] },
  { id: 'slow-horror', label: 'Horror Drift', bezier: [0.7, 0, 0.84, 0.2] },
];

interface KeyframeCurveEditorProps {
  value: BezierTuple;
  onChange: (next: BezierTuple) => void;
}

export const KeyframeCurveEditor: React.FC<KeyframeCurveEditorProps> = ({ value, onChange }) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragging, setDragging] = useState<'p1' | 'p2' | null>(null);
  const [x1, y1, x2, y2] = value;

  const pad = 18;
  const size = 120;
  const inner = size - pad * 2;
  const toSvgX = (nx: number) => pad + nx * inner;
  const toSvgY = (ny: number) => pad + (1 - ny) * inner;

  const updateFromPointer = (clientX: number, clientY: number, point: 'p1' | 'p2') => {
    const svg = svgRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    const sx = ((clientX - rect.left) / Math.max(1, rect.width)) * size;
    const sy = ((clientY - rect.top) / Math.max(1, rect.height)) * size;
    const nx = Math.max(0, Math.min(1, Math.round(((sx - pad) / inner) * 100) / 100));
    const ny = Math.max(-0.5, Math.min(1.5, Math.round(((1 - (sy - pad) / inner)) * 100) / 100));
    if (point === 'p1') {
      onChange([nx, ny, x2, y2]);
    } else {
      onChange([x1, y1, nx, ny]);
    }
  };

  return (
    <div className="curve-editor-box" style={{ marginTop: 8, padding: 8, borderRadius: 8, background: '#0f172a', border: '1px solid #334155' }}>
      <div className="section-between" style={{ marginBottom: 6 }}>
        <span style={{ fontSize: 11, fontWeight: 700, color: '#38bdf8' }}>
          Bezier Curve ({x1.toFixed(2)}, {y1.toFixed(2)}, {x2.toFixed(2)}, {y2.toFixed(2)})
        </span>
      </div>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <svg
          ref={svgRef}
          viewBox={`0 0 ${size} ${size}`}
          width={120}
          height={120}
          style={{ background: '#1e293b', borderRadius: 6, border: '1px solid #475569', touchAction: 'none' }}
          onPointerMove={(e) => {
            if (dragging) updateFromPointer(e.clientX, e.clientY, dragging);
          }}
          onPointerUp={() => setDragging(null)}
          onPointerCancel={() => setDragging(null)}
        >
          <rect x={pad} y={pad} width={inner} height={inner} fill="none" stroke="#334155" strokeDasharray="3 3" />
          <line x1={toSvgX(0)} y1={toSvgY(0)} x2={toSvgX(1)} y2={toSvgY(1)} stroke="#475569" strokeWidth={1} strokeDasharray="4 3" />
          <line x1={toSvgX(0)} y1={toSvgY(0)} x2={toSvgX(x1)} y2={toSvgY(y1)} stroke="#38bdf8" strokeWidth={1.5} />
          <line x1={toSvgX(1)} y1={toSvgY(1)} x2={toSvgX(x2)} y2={toSvgY(y2)} stroke="#f59e0b" strokeWidth={1.5} />
          <path
            d={`M ${toSvgX(0)} ${toSvgY(0)} C ${toSvgX(x1)} ${toSvgY(y1)}, ${toSvgX(x2)} ${toSvgY(y2)}, ${toSvgX(1)} ${toSvgY(1)}`}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth={2.5}
          />
          <circle
            cx={toSvgX(x1)}
            cy={toSvgY(y1)}
            r={6}
            fill="#38bdf8"
            stroke="#0f172a"
            strokeWidth={1.5}
            style={{ cursor: 'grab' }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setDragging('p1');
            }}
          />
          <circle
            cx={toSvgX(x2)}
            cy={toSvgY(y2)}
            r={6}
            fill="#f59e0b"
            stroke="#0f172a"
            strokeWidth={1.5}
            style={{ cursor: 'grab' }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              setDragging('p2');
            }}
          />
        </svg>

        <div style={{ flex: 1, minWidth: 140 }}>
          <div className="chip-row" style={{ marginBottom: 6 }}>
            {BEZIER_CURVE_PRESETS.map((p) => {
              const active =
                Math.abs(x1 - p.bezier[0]) < 0.03 &&
                Math.abs(y1 - p.bezier[1]) < 0.03 &&
                Math.abs(x2 - p.bezier[2]) < 0.03 &&
                Math.abs(y2 - p.bezier[3]) < 0.03;
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`cat-pill ${active ? 'active' : ''}`}
                  onClick={() => onChange([...p.bezier])}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
          <div className="slider-grid">
            <label className="slider-field">
              <span>P1 Y ({y1.toFixed(2)})</span>
              <input
                type="range"
                min="-0.4"
                max="1.4"
                step="0.05"
                value={y1}
                onChange={(e) => onChange([x1, parseFloat(e.target.value), x2, y2])}
              />
            </label>
            <label className="slider-field">
              <span>P2 Y ({y2.toFixed(2)})</span>
              <input
                type="range"
                min="-0.4"
                max="1.4"
                step="0.05"
                value={y2}
                onChange={(e) => onChange([x1, y1, x2, parseFloat(e.target.value)])}
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
};
