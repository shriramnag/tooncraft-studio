/**
 * Dynamic Animated Subtitle & Caption evaluator (Pop / Typewriter / Shake / Fade).
 */
export type SubtitleAnimStyle = 'static' | 'pop' | 'typewriter' | 'shake' | 'fade';

export interface AnimatedSubtitleState {
  visibleText: string;
  scale: number;
  opacity: number;
  offsetX: number;
  offsetY: number;
}

export function evaluateAnimatedSubtitle(
  fullText: string,
  style: SubtitleAnimStyle,
  elapsedSec: number,
  durationSec: number,
): AnimatedSubtitleState {
  const t = Math.max(0, elapsedSec);
  const dur = Math.max(0.1, durationSec);
  if (style === 'static') {
    return { visibleText: fullText, scale: 1, opacity: 1, offsetX: 0, offsetY: 0 };
  }
  if (style === 'typewriter') {
    const ratio = Math.min(1, t / Math.min(dur * 0.85, Math.max(0.4, fullText.length * 0.055)));
    const count = Math.ceil(fullText.length * ratio);
    return { visibleText: fullText.slice(0, count), scale: 1, opacity: 1, offsetX: 0, offsetY: 0 };
  }
  if (style === 'pop') {
    const p = Math.min(1, t / 0.25);
    const scale = p < 0.7 ? 0.4 + (p / 0.7) * 0.75 : 1.15 - ((p - 0.7) / 0.3) * 0.15;
    return { visibleText: fullText, scale, opacity: p, offsetX: 0, offsetY: 0 };
  }
  if (style === 'shake') {
    return {
      visibleText: fullText,
      scale: 1,
      opacity: 1,
      offsetX: Math.sin(t * 52) * 3.5,
      offsetY: Math.cos(t * 47) * 2.2,
    };
  }
  // fade
  const fadeIn = Math.min(1, t / 0.3);
  const fadeOut = Math.min(1, Math.max(0, (dur - t) / 0.3));
  return { visibleText: fullText, scale: 1, opacity: Math.min(fadeIn, fadeOut), offsetX: 0, offsetY: 0 };
}
