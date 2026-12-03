import { describe, expect, it } from 'vitest';
import {
  getCanvasDimensions,
  getProjectTotalDuration,
  interpolateLayerTransform,
  removeKeyframeAt,
  resolveSceneAtGlobalTime,
  upsertKeyframe,
} from './animation';
import { createEmptyScene, createStarterProject } from './library';
import { parseProjectJson } from './storage';

describe('animation engine', () => {
  it('returns baseTransform when no keyframes exist', () => {
    const base = { x: 100, y: 200, scale: 1.5, rotation: 15, opacity: 0.8 };
    const result = interpolateLayerTransform({ baseTransform: base, keyframes: [] }, 2);
    expect(result).toEqual(base);
  });

  it('interpolates linearly between two keyframes', () => {
    const result = interpolateLayerTransform(
      {
        baseTransform: { x: 0, y: 0, scale: 1, rotation: 0, opacity: 1 },
        keyframes: [
          { id: 'k1', time: 0, x: 100, y: 200, scale: 1, rotation: 0, opacity: 0, easing: 'linear' },
          { id: 'k2', time: 2, x: 300, y: 400, scale: 2, rotation: 90, opacity: 1, easing: 'linear' },
        ],
      },
      1,
    );
    expect(result).toEqual({
      x: 200,
      y: 300,
      scale: 1.5,
      rotation: 45,
      opacity: 0.5,
    });
  });

  it('upserts nearby keyframe and removes by id', () => {
    const initial = [
      { id: 'k1', time: 1.0, x: 10, y: 20, scale: 1, rotation: 0, opacity: 1, easing: 'linear' as const },
    ];
    const updated = upsertKeyframe(initial, {
      id: 'k-new',
      time: 1.02,
      x: 50,
      y: 60,
      scale: 1.2,
      rotation: 10,
      opacity: 0.9,
      easing: 'easeInOut',
    });
    expect(updated).toHaveLength(1);
    expect(updated[0].id).toBe('k1');
    expect(updated[0].x).toBe(50);

    const added = upsertKeyframe(updated, {
      id: 'k2',
      time: 2.5,
      x: 80,
      y: 90,
      scale: 1,
      rotation: 0,
      opacity: 1,
      easing: 'linear',
    });
    expect(added).toHaveLength(2);
    expect(removeKeyframeAt(added, 'k1')).toHaveLength(1);
  });

  it('resolves global time across multiple scenes', () => {
    const s1 = { ...createEmptyScene(1), duration: 3 };
    const s2 = { ...createEmptyScene(2), duration: 5 };
    expect(getProjectTotalDuration([s1, s2])).toBe(8);

    const atStart = resolveSceneAtGlobalTime([s1, s2], 1.5);
    expect(atStart?.sceneIndex).toBe(0);
    expect(atStart?.localTime).toBe(1.5);

    const atSecond = resolveSceneAtGlobalTime([s1, s2], 4.25);
    expect(atSecond?.sceneIndex).toBe(1);
    expect(atSecond?.localTime).toBeCloseTo(1.25);
  });

  it('returns standard dimensions for aspect ratios', () => {
    expect(getCanvasDimensions('16:9')).toEqual({ width: 1280, height: 720 });
    expect(getCanvasDimensions('9:16')).toEqual({ width: 720, height: 1280 });
    expect(getCanvasDimensions('1:1')).toEqual({ width: 1080, height: 1080 });
  });

  it('validates exported project JSON roundtrip', () => {
    const starter = createStarterProject();
    const roundtripped = parseProjectJson(JSON.stringify(starter));
    expect(roundtripped.title).toBe(starter.title);
    expect(roundtripped.scenes.length).toBeGreaterThan(0);

    expect(() => parseProjectJson('{"title":"bad"}')).toThrow();
  });
});
