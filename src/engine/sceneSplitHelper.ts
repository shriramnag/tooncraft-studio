/**
 * Pure helper for STPro-style "Split Scene at Playhead".
 */
export interface SplitDurations {
  firstDuration: number;
  secondDuration: number;
  canSplit: boolean;
}

export function computeSplitDurations(
  totalDuration: number,
  playheadTime: number,
  minPartSec = 0.5,
): SplitDurations {
  const safeTotal = Math.max(minPartSec, totalDuration);
  const clampedPlayhead = Math.max(minPartSec, Math.min(safeTotal - minPartSec, playheadTime));
  const canSplit = safeTotal >= minPartSec * 2 && playheadTime > 0.1 && playheadTime < safeTotal - 0.1;

  if (!canSplit) {
    return { firstDuration: safeTotal, secondDuration: 0, canSplit: false };
  }

  return {
    firstDuration: Math.round(clampedPlayhead * 100) / 100,
    secondDuration: Math.round((safeTotal - clampedPlayhead) * 100) / 100,
    canSplit: true,
  };
}
