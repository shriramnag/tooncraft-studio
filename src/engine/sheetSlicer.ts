import type { SpriteSheetCrop } from '../types/studio';

const slicedCache = new Map<string, HTMLCanvasElement>();
const sheetLoading = new Map<string, HTMLImageElement>();

function isNeutralCheckerGray(r: number, g: number, b: number): boolean {
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  // Checkerboard tiles in character sheets are mid-gray (#60..#b5) with low saturation.
  // Keeps bright white dhoti/dog coat (>195) and dark ink outlines (<65) intact.
  return maxC - minC <= 18 && maxC >= 70 && minC <= 185;
}

/**
 * Slices a character sprite from a reference sheet and keys out the checkerboard
 * background via perimeter flood-fill so crisp white clothes and outlines stay solid.
 */
export function getSlicedSheetCanvas(
  src: string,
  crop: SpriteSheetCrop,
  onLoad?: () => void,
): HTMLCanvasElement | null {
  if (typeof document === 'undefined' || typeof Image === 'undefined') return null;
  const cacheKey = `${src}:${crop.x},${crop.y},${crop.w},${crop.h}:${Boolean(crop.keyCheckerboard)}`;
  const cached = slicedCache.get(cacheKey);
  if (cached) return cached;

  let img = sheetLoading.get(src);
  if (!img) {
    img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      onLoad?.();
    };
    img.src = src;
    sheetLoading.set(src, img);
  }
  if (!img.complete || img.naturalWidth <= 0) return null;

  const sx = Math.max(0, Math.min(img.naturalWidth - 1, crop.x));
  const sy = Math.max(0, Math.min(img.naturalHeight - 1, crop.y));
  const sw = Math.max(1, Math.min(img.naturalWidth - sx, crop.w));
  const sh = Math.max(1, Math.min(img.naturalHeight - sy, crop.h));

  const canvas = document.createElement('canvas');
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

  if (crop.keyCheckerboard !== false) {
    const imgData = ctx.getImageData(0, 0, sw, sh);
    const data = imgData.data;
    const visited = new Uint8Array(sw * sh);
    const queue = new Int32Array(sw * sh);
    let head = 0;
    let tail = 0;

    const pushIfBg = (x: number, y: number) => {
      const idx = y * sw + x;
      if (visited[idx]) return;
      const p = idx * 4;
      if (isNeutralCheckerGray(data[p], data[p + 1], data[p + 2])) {
        visited[idx] = 1;
        queue[tail++] = idx;
      }
    };

    for (let x = 0; x < sw; x++) {
      pushIfBg(x, 0);
      pushIfBg(x, sh - 1);
    }
    for (let y = 0; y < sh; y++) {
      pushIfBg(0, y);
      pushIfBg(sw - 1, y);
    }

    while (head < tail) {
      const idx = queue[head++];
      data[idx * 4 + 3] = 0;
      const x = idx % sw;
      const y = (idx - x) / sw;
      if (x > 0) pushIfBg(x - 1, y);
      if (x + 1 < sw) pushIfBg(x + 1, y);
      if (y > 0) pushIfBg(x, y - 1);
      if (y + 1 < sh) pushIfBg(x, y + 1);
    }
    ctx.putImageData(imgData, 0, 0);
  }

  slicedCache.set(cacheKey, canvas);
  return canvas;
}

export type CustomAssetKind = 'character' | 'prop' | 'background';

export interface CustomGeneratedAsset {
  id: string;
  folderKey: string;
  kind: CustomAssetKind;
  name: string;
  src: string;
  naturalWidth: number;
  naturalHeight: number;
  autoRig?: boolean;
}

const CUSTOM_ASSETS_STORAGE_KEY = 'cinecode_studio_custom_assets_v1';

export function loadCustomStudioAssets(): CustomGeneratedAsset[] {
  if (typeof localStorage === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CUSTOM_ASSETS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCustomStudioAsset(asset: CustomGeneratedAsset): CustomGeneratedAsset[] {
  const existing = loadCustomStudioAssets();
  const next = [asset, ...existing.filter((a) => a.id !== asset.id)].slice(0, 60);
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(CUSTOM_ASSETS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota overflow gracefully
    }
  }
  return next;
}

function escapeXml(str: string): string {
  return str.replace(/[<>&'"]/g, (c) =>
    ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' }[c] ?? c),
  );
}

/**
 * Built-in offline 2D Cartoon Vector SVG generator matching CineCode-AI ink outline & cel-shading style.
 */
export function generateCustomStudioSvgAsset(
  kind: CustomAssetKind,
  prompt: string,
  primaryHex = '#ea580c',
  accentHex = '#facc15',
): { src: string; width: number; height: number } {
  const lower = prompt.toLowerCase();
  const isHorror = /ghost|chudail|bhoot|dark|haunt|horror|night|skull/.test(lower);
  const main = isHorror ? '#64748b' : primaryHex;
  const trim = isHorror ? '#ef4444' : accentHex;
  const skin = isHorror ? '#cbd5e1' : '#d6976c';
  const safeLabel = escapeXml(prompt.trim().slice(0, 22) || 'Custom Asset');

  let width = 280;
  let height = 340;
  let inner = '';

  if (kind === 'character') {
    inner = `
      <rect x="86" y="136" width="108" height="92" rx="20" fill="${main}" stroke="#18181b" stroke-width="5"/>
      <rect x="86" y="198" width="108" height="14" fill="${trim}" stroke="#18181b" stroke-width="4"/>
      <rect x="94" y="226" width="38" height="86" rx="12" fill="#334155" stroke="#18181b" stroke-width="5"/>
      <rect x="148" y="226" width="38" height="86" rx="12" fill="#334155" stroke="#18181b" stroke-width="5"/>
      <rect x="50" y="142" width="34" height="82" rx="14" fill="${main}" stroke="#18181b" stroke-width="5"/>
      <rect x="196" y="142" width="34" height="82" rx="14" fill="${main}" stroke="#18181b" stroke-width="5"/>
      <circle cx="140" cy="84" r="46" fill="${skin}" stroke="#18181b" stroke-width="5"/>
      <circle cx="122" cy="78" r="7" fill="${isHorror ? '#ffffff' : '#18181b'}"/>
      <circle cx="158" cy="78" r="7" fill="${isHorror ? '#ffffff' : '#18181b'}"/>
      <path d="M122 104 Q140 ${isHorror ? '92' : '116'} 158 104" fill="none" stroke="#18181b" stroke-width="4.5" stroke-linecap="round"/>
      <path d="M94 74 Q140 24 186 74 Z" fill="#1e293b" stroke="#18181b" stroke-width="4"/>
    `;
  } else if (kind === 'prop') {
    width = 240;
    height = 240;
    inner = `
      <circle cx="120" cy="120" r="76" fill="rgba(15,23,42,0.06)"/>
      <rect x="108" y="88" width="24" height="118" rx="8" fill="#92400e" stroke="#18181b" stroke-width="5"/>
      <path d="M62 72 Q120 34 178 72 L162 98 Q120 78 78 98 Z" fill="${main}" stroke="#18181b" stroke-width="5"/>
      <circle cx="120" cy="64" r="16" fill="${trim}" stroke="#18181b" stroke-width="4"/>
    `;
  } else {
    width = 1280;
    height = 720;
    inner = `
      <rect width="1280" height="420" fill="${isHorror ? '#090d16' : '#7dd3fc'}"/>
      <circle cx="1040" cy="130" r="68" fill="${isHorror ? '#fef9c3' : trim}"/>
      <rect y="390" width="1280" height="330" fill="${isHorror ? '#1e293b' : '#65a30d'}"/>
      <path d="M160 720 Q480 540 1120 620 L1280 720 Z" fill="${isHorror ? '#334155' : '#d99b52'}"/>
      <polygon points="180,410 340,280 500,410" fill="${main}" stroke="#18181b" stroke-width="6"/>
      <rect x="210" y="410" width="260" height="150" fill="#b48a64" stroke="#18181b" stroke-width="6"/>
      <rect x="820" y="210" width="64" height="280" fill="#78350f" stroke="#18181b" stroke-width="6"/>
      <circle cx="852" cy="180" r="140" fill="${isHorror ? '#064e3b' : '#22c55e'}" stroke="#18181b" stroke-width="6"/>
      <text x="40" y="680" font-size="24" font-family="sans-serif" fill="rgba(255,255,255,0.45)">CineCode-AI: ${safeLabel}</text>
    `;
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" data-brand="CineCode-AI" data-collection="Gaon Story">${inner}</svg>`;
  return {
    src: `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`,
    width,
    height,
  };
}
