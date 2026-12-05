import type {
  SkeletalBoneNode,
  SkeletalSlotTexture,
  SpriteSheetCrop,
} from '../types/studio';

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
  bones?: SkeletalBoneNode[];
  slots?: SkeletalSlotTexture[];
}

const CUSTOM_ASSETS_STORAGE_KEY = 'tooncraft_studio_custom_assets_v1';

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
