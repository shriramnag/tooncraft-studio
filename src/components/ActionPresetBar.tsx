import React from 'react';
import { ONE_TAP_ACTION_PRESETS, type OneTapActionPreset } from '../engine/actionPresets12Bone';

interface ActionPresetBarProps {
  activePose?: string;
  onApplyPreset: (preset: OneTapActionPreset) => void;
}

export const ActionPresetBar: React.FC<ActionPresetBarProps> = ({ activePose, onApplyPreset }) => {
  return (
    <div className="mb-3 rounded-xl border border-cyan-500/30 bg-slate-900/90 p-2.5">
      <div className="mb-2 flex items-center justify-between">
        <span className="text-[11px] font-semibold tracking-wide text-cyan-300">
          वन-टैप एक्शन प्रीसेट (12-Bone Rig)
        </span>
      </div>
      <div className="grid grid-cols-4 gap-1.5">
        {ONE_TAP_ACTION_PRESETS.map((preset) => {
          const isActive = activePose === preset.pose;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => onApplyPreset(preset)}
              className={`flex flex-col items-center justify-center rounded-lg px-2 py-2 text-[11px] font-medium transition active:scale-95 ${
                isActive
                  ? 'bg-cyan-500 text-slate-950 shadow'
                  : 'bg-slate-800 text-slate-100 hover:bg-slate-700'
              }`}
            >
              <span>{preset.label}</span>
              <span className="text-[9px] opacity-80">{preset.hindiLabel}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
