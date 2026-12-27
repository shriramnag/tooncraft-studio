/**
 * Custom PNG/SVG Part Importer & Snap-to-12-Bone-Rig Manager.
 * Stores user-imported parts locally in localStorage (100% offline).
 */
export type RigJointSlot =
  | 'head'
  | 'mouth'
  | 'leftHand'
  | 'rightHand'
  | 'upperTorso'
  | 'lowerTorso'
  | 'fullCharacter';

export interface CustomRigPart {
  id: string;
  name: string;
  slot: RigJointSlot;
  dataUrl: string;
  mimeType: string;
  scale: number;
  offsetX: number;
  offsetY: number;
  createdAt: number;
}

const STORAGE_KEY = 'tooncraft_custom_rig_parts_v1';

export const JOINT_PIVOT_PRESETS: Record<RigJointSlot, { label: string; x: number; y: number }> = {
  head: { label: 'Head (सिर)', x: 0.041, y: 0 },
  mouth: { label: 'Mouth (मुंह)', x: 0.041, y: 0.03 },
  leftHand: { label: 'Left Hand (बायाँ हाथ)', x: 0.155, y: 0.05 },
  rightHand: { label: 'Right Hand (दायाँ हाथ)', x: 0.155, y: -0.05 },
  upperTorso: { label: 'Upper Torso (ऊपरी धड़/कपड़े)', x: 0.15, y: 0 },
  lowerTorso: { label: 'Lower Torso (निचला धड़)', x: 0, y: -0.035 },
  fullCharacter: { label: 'Full Character (पूरा कैरेक्टर)', x: 0, y: 0.06 },
};

export function loadCustomParts(): CustomRigPart[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomParts(parts: CustomRigPart[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(parts.slice(0, 40)));
  } catch {
    // Storage quota guard for low-memory Android devices
  }
}

export function importPartFile(
  file: File,
  slot: RigJointSlot,
  scale = 1,
): Promise<CustomRigPart> {
  return new Promise((resolve, reject) => {
    const valid = file.type === 'image/png' || file.type === 'image/svg+xml' || /\.(png|svg)$/i.test(file.name);
    if (!valid) {
      reject(new Error('केवल .png या .svg फ़ाइलें समर्थित हैं।'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const pivot = JOINT_PIVOT_PRESETS[slot];
      const part: CustomRigPart = {
        id: `part_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: file.name.replace(/\.(png|svg)$/i, ''),
        slot,
        dataUrl: String(reader.result || ''),
        mimeType: file.type || (file.name.endsWith('.svg') ? 'image/svg+xml' : 'image/png'),
        scale,
        offsetX: pivot.x,
        offsetY: pivot.y,
        createdAt: Date.now(),
      };
      const existing = loadCustomParts();
      saveCustomParts([part, ...existing]);
      resolve(part);
    };
    reader.onerror = () => reject(new Error('फ़ाइल पढ़ने में त्रुटि हुई।'));
    reader.readAsDataURL(file);
  });
}

export function deleteCustomPart(id: string): CustomRigPart[] {
  const next = loadCustomParts().filter((p) => p.id !== id);
  saveCustomParts(next);
  return next;
}
