/**
 * Offline ChromaToons-style Multi-Part Sprite Sheet Auto-Slicer & Bone Assembler.
 * Detects separated opaque part islands on a transparent PNG sheet so limbs/heads/torso
 * stop rendering as scattered confetti and snap cleanly to ToonCraft's 12-bone rig.
 */
import type { SpriteSheetCrop } from '../types/studio';

export interface DetectedSheetIsland extends SpriteSheetCrop {
  area: number;
  cx: number;
  cy: number;
  suggestedSlot: 'head' | 'torso' | 'arm' | 'hand' | 'leg' | 'foot' | 'mouth' | 'unknown';
}

export function detectSpriteSheetIslands(
  imageData: ImageData,
  alphaThreshold = 24,
  minPartSize = 18,
): DetectedSheetIsland[] {
  const { width: w, height: h, data } = imageData;
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  const islands: DetectedSheetIsland[] = [];

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const start = y * w + x;
      if (visited[start] || data[start * 4 + 3] <= alphaThreshold) continue;

      let head = 0;
      let tail = 0;
      queue[tail++] = start;
      visited[start] = 1;

      let minX = x;
      let maxX = x;
      let minY = y;
      let maxY = y;
      let area = 0;

      while (head < tail) {
        const idx = queue[head++];
        const px = idx % w;
        const py = (idx - px) / w;
        area++;
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;

        const neighbors = [
          px > 0 ? idx - 1 : -1,
          px + 1 < w ? idx + 1 : -1,
          py > 0 ? idx - w : -1,
          py + 1 < h ? idx + w : -1,
        ];
        for (const n of neighbors) {
          if (n >= 0 && !visited[n] && data[n * 4 + 3] > alphaThreshold) {
            visited[n] = 1;
            queue[tail++] = n;
          }
        }
      }

      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      if (bw < minPartSize || bh < minPartSize) continue;

      const aspect = bh / Math.max(1, bw);
      let suggestedSlot: DetectedSheetIsland['suggestedSlot'] = 'unknown';
      if (area > w * h * 0.015 && aspect >= 1.2) suggestedSlot = 'torso';
      else if (bh > h * 0.06 && aspect >= 0.8 && aspect <= 1.35 && maxY > h * 0.55) suggestedSlot = 'head';
      else if (aspect >= 2.0) suggestedSlot = 'leg';
      else if (aspect >= 1.35 && bw < w * 0.14) suggestedSlot = 'arm';
      else if (bw < w * 0.08 && bh < h * 0.08) suggestedSlot = 'mouth';
      else if (maxY > h * 0.7 && bw > bh) suggestedSlot = 'foot';
      else if (bw < w * 0.12 && bh < h * 0.12) suggestedSlot = 'hand';

      islands.push({
        x: minX,
        y: minY,
        w: bw,
        h: bh,
        area,
        cx: minX + bw / 2,
        cy: minY + bh / 2,
        suggestedSlot,
        keyCheckerboard: false,
      });
    }
  }

  return islands.sort((a, b) => b.area - a.area);
}
