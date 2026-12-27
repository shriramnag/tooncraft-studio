import React, { useRef, useState } from 'react';
import { Trash2, Upload } from 'lucide-react';
import {
  JOINT_PIVOT_PRESETS,
  deleteCustomPart,
  importPartFile,
  loadCustomParts,
  type CustomRigPart,
  type RigJointSlot,
} from '../engine/customPartImporter';
import { getMouthSvgPath, type MouthSvgId } from '../engine/offlineLipSyncAnalyser';

interface ModularCharacterPanelProps {
  onSelectMouth?: (mouth: MouthSvgId, path: string) => void;
  onAttachCustomPart?: (part: CustomRigPart) => void;
}

const MOUTH_SHAPES: MouthSvgId[] = [
  'mouth_Neutral',
  'mouth_A',
  'mouth_E',
  'mouth_I',
  'mouth_O',
  'mouth_U',
];

const ACTOR_SKIN_PALETTES = [
  { label: 'Indian', hex: '#c68642' },
  { label: 'Fair', hex: '#f1c27d' },
  { label: 'Brown', hex: '#8d5524' },
  { label: 'Dark', hex: '#523218' },
  { label: 'Elderly', hex: '#b58d70' },
  { label: 'Ghost', hex: '#cbd5e1' },
  { label: 'Zombie', hex: '#6f8f69' },
  { label: 'Vampire', hex: '#d8cfd8' },
  { label: 'Demon', hex: '#8b2635' },
];

const ACTOR_POSES = ['Front', '3-4 Front', '3-4 Back', 'Crossed Leg Sit', 'Chair Sit'];

const ACTOR_BODY_TYPES: Record<'Male' | 'Female', string[]> = {
  Male: ['Skinny', 'Average', 'Heavy', 'Boy', 'Young', 'Old Man'],
  Female: ['Girl 3-4', 'Young Woman', 'Old Woman', 'Maya (Horror)'],
};

export const ModularCharacterPanel: React.FC<ModularCharacterPanelProps> = ({
  onSelectMouth,
  onAttachCustomPart,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [gender, setGender] = useState<'Male' | 'Female'>('Male');
  const [bodyType, setBodyType] = useState<string>('Average');
  const [skinHex, setSkinHex] = useState<string>('#c68642');
  const [actorPose, setActorPose] = useState<string>('3-4 Front');
  const [slot, setSlot] = useState<RigJointSlot>('rightHand');
  const [scale, setScale] = useState<number>(1);
  const [parts, setParts] = useState<CustomRigPart[]>(() => loadCustomParts());
  const [error, setError] = useState<string>('');
  const [activeMouth, setActiveMouth] = useState<MouthSvgId>('mouth_Neutral');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const part = await importPartFile(file, slot, scale);
      setParts(loadCustomParts());
      onAttachCustomPart?.(part);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'इम्पोर्ट विफल हुआ।');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-700/80 bg-slate-900/95 p-3 text-slate-100">
      <div className="flex items-center justify-between">
        <h3 className="text-xs font-bold tracking-wide text-amber-300">
          Modular Character Builder (STPro Actor Style)
        </h3>
        <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300">
          Unlimited Offline
        </span>
      </div>

      {/* STPro Actor: Gender + Body Type */}
      <div className="space-y-1.5 rounded-lg border border-slate-700/70 bg-slate-800/50 p-2">
        <div className="flex gap-1.5">
          {(['Male', 'Female'] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => {
                setGender(g);
                setBodyType(ACTOR_BODY_TYPES[g][0]);
              }}
              className={`flex-1 rounded-md py-1 text-[11px] font-semibold ${
                gender === g ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-300'
              }`}
            >
              {g === 'Male' ? 'Male (पुरुष)' : 'Female (महिला)'}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap gap-1">
          {ACTOR_BODY_TYPES[gender].map((bt) => (
            <button
              key={bt}
              type="button"
              onClick={() => setBodyType(bt)}
              className={`rounded px-2 py-0.5 text-[10px] ${
                bodyType === bt ? 'bg-amber-500 text-slate-950 font-semibold' : 'bg-slate-900 text-slate-300'
              }`}
            >
              {bt}
            </button>
          ))}
        </div>
      </div>

      {/* STPro Actor: Skin Color Palettes (incl. Horror/Ghost/Zombie/Demon) */}
      <div>
        <div className="mb-1 flex items-center justify-between text-[10px] text-slate-400">
          <span>Skin Color (Human + Horror)</span>
          <input
            type="color"
            value={skinHex}
            onChange={(e) => setSkinHex(e.target.value)}
            className="h-4 w-6 cursor-pointer rounded border-0 bg-transparent"
          />
        </div>
        <div className="flex flex-wrap gap-1">
          {ACTOR_SKIN_PALETTES.map((sp) => (
            <button
              key={sp.label}
              type="button"
              onClick={() => setSkinHex(sp.hex)}
              className={`flex items-center gap-1 rounded border px-1.5 py-0.5 text-[9px] ${
                skinHex === sp.hex ? 'border-amber-400 bg-slate-700' : 'border-slate-700 bg-slate-800'
              }`}
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: sp.hex }} />
              {sp.label}
            </button>
          ))}
        </div>
      </div>

      {/* STPro Actor: Multi-Angle Poses */}
      <div>
        <div className="mb-1 text-[10px] text-slate-400">Pose Angle (Front / 3-4 Back / Sit)</div>
        <div className="flex flex-wrap gap-1">
          {ACTOR_POSES.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setActorPose(p)}
              className={`rounded px-2 py-0.5 text-[10px] ${
                actorPose === p ? 'bg-cyan-500 text-slate-950 font-semibold' : 'bg-slate-800 text-slate-300'
              }`}
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Lip-Sync Mouth Shapes */}
      <div>
        <div className="mb-1.5 text-[10px] font-medium text-slate-400">
          मुंह (Lip-Sync SVG Shapes)
        </div>
        <div className="grid grid-cols-6 gap-1">
          {MOUTH_SHAPES.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setActiveMouth(m);
                onSelectMouth?.(m, getMouthSvgPath(m));
              }}
              className={`rounded-md border px-1 py-1.5 text-[10px] font-semibold transition ${
                activeMouth === m
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-slate-700 bg-slate-800 text-slate-300'
              }`}
            >
              {m.replace('mouth_', '')}
            </button>
          ))}
        </div>
      </div>

      {/* Custom PNG/SVG Import */}
      <div className="space-y-2 rounded-lg border border-slate-700/70 bg-slate-800/70 p-2.5">
        <div className="text-[11px] font-semibold text-cyan-300">
          Custom Import (.png / .svg) — Eyes, Hair, Clothes, Hands, Wound
        </div>
        <select
          value={slot}
          onChange={(e) => setSlot(e.target.value as RigJointSlot)}
          className="w-full rounded-md border border-slate-600 bg-slate-900 px-2 py-1.5 text-xs text-slate-100"
        >
          {(Object.keys(JOINT_PIVOT_PRESETS) as RigJointSlot[]).map((key) => (
            <option key={key} value={key}>
              {JOINT_PIVOT_PRESETS[key].label}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-2 text-[10px] text-slate-300">
          <span>स्केल: {scale.toFixed(1)}x</span>
          <input
            type="range"
            min={0.4}
            max={2.2}
            step={0.1}
            value={scale}
            onChange={(e) => setScale(Number(e.target.value))}
            className="flex-1 accent-cyan-400"
          />
        </div>

        <input
          ref={fileRef}
          type="file"
          accept=".png,.svg,image/png,image/svg+xml"
          onChange={handleFileChange}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-2 text-xs font-bold text-slate-950 active:scale-95"
        >
          <Upload className="h-3.5 w-3.5" />
          PNG / SVG पार्ट इम्पोर्ट &amp; स्नैप करें
        </button>
        {error && <p className="text-[10px] text-rose-400">{error}</p>}
      </div>

      {/* Saved Custom Parts */}
      {parts.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[10px] font-medium text-slate-400">
            सेव किए गए कस्टम पार्ट्स ({parts.length})
          </div>
          <div className="max-h-36 space-y-1 overflow-y-auto pr-1">
            {parts.map((part) => (
              <div
                key={part.id}
                className="flex items-center gap-2 rounded-md border border-slate-700 bg-slate-800/80 p-1.5"
              >
                <img
                  src={part.dataUrl}
                  alt={part.name}
                  className="h-7 w-7 rounded bg-slate-950 object-contain"
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[11px] font-medium">{part.name}</div>
                  <div className="text-[9px] text-slate-400">
                    {JOINT_PIVOT_PRESETS[part.slot].label} · {part.scale}x
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onAttachCustomPart?.(part)}
                  className="rounded bg-emerald-600/80 px-2 py-1 text-[10px] font-semibold text-white"
                >
                  लगाएं
                </button>
                <button
                  type="button"
                  aria-label="Delete custom part"
                  onClick={() => setParts(deleteCustomPart(part.id))}
                  className="rounded bg-slate-700 p-1 text-rose-300"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
