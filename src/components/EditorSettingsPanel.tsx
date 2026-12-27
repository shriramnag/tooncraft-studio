import React, { useEffect, useState } from 'react';
import { Settings } from 'lucide-react';

export interface EditorCustomizationPrefs {
  autoCloseAfterAnimation: boolean;
  autoCloseAfterAssetSelect: boolean;
  autoOpenPropsOnCanvasSelect: boolean;
  autoOpenPropsOnDrop: boolean;
}

const PREFS_KEY = 'tooncraft_editor_prefs_v1';

const DEFAULT_PREFS: EditorCustomizationPrefs = {
  autoCloseAfterAnimation: false,
  autoCloseAfterAssetSelect: false,
  autoOpenPropsOnCanvasSelect: false,
  autoOpenPropsOnDrop: true,
};

export function loadEditorPrefs(): EditorCustomizationPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    return { ...DEFAULT_PREFS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PREFS;
  }
}

export const EditorSettingsPanel: React.FC = () => {
  const [prefs, setPrefs] = useState<EditorCustomizationPrefs>(() => loadEditorPrefs());

  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota errors
    }
  }, [prefs]);

  const toggle = (key: keyof EditorCustomizationPrefs) => {
    setPrefs((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const rows: Array<{ key: keyof EditorCustomizationPrefs; label: string }> = [
    { key: 'autoCloseAfterAnimation', label: 'Auto-close menu after animation selection' },
    { key: 'autoCloseAfterAssetSelect', label: 'Auto-close menu after character/library/assets selection' },
    { key: 'autoOpenPropsOnCanvasSelect', label: 'Auto-open properties on canvas selection' },
    { key: 'autoOpenPropsOnDrop', label: 'Auto-Open Properties on Asset/Character/Library Drop' },
  ];

  return (
    <section className="tool-section" style={{ marginTop: 10 }}>
      <div className="section-title">
        <Settings size={15} /> <span>Customization Settings (STPro Style)</span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8, fontSize: 12 }}>
        {rows.map((row) => (
          <label
            key={row.key}
            style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}
          >
            <input
              type="checkbox"
              checked={prefs[row.key]}
              onChange={() => toggle(row.key)}
            />
            <span>{row.label}</span>
          </label>
        ))}
      </div>
    </section>
  );
};
