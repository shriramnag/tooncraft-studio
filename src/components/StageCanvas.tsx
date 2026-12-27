import React, { useEffect, useRef, useState } from 'react';
import type {
  AspectRatio,
  AudioClip,
  LayerTransform,
  PerformanceProxyMode,
  PuppetJointKey,
  PuppetJointPoint,
  Scene,
  SkeletalBoneId,
} from '../types/studio';
import {
  computeDynamicCameraTransform,
  getCanvasDimensions,
  interpolateLayerTransform,
} from '../engine/animation';
import { preloadToonCraftCharacterParts } from '../engine/characterAssembler';
import { hitTestScene, renderSceneToCanvas } from '../engine/renderer';
import { getProxyScaleForMode } from '../engine/studioPro';

function worldToLayerLocal(
  wpt: { x: number; y: number },
  tr: LayerTransform,
): { lx: number; ly: number } {
  const rad = (-tr.rotation * Math.PI) / 180;
  const dx = wpt.x - tr.x;
  const dy = wpt.y - tr.y;
  return {
    lx: (dx * Math.cos(rad) - dy * Math.sin(rad)) / tr.scale,
    ly: (dx * Math.sin(rad) + dy * Math.cos(rad)) / tr.scale,
  };
}

interface StageCanvasProps {
  scene: Scene;
  aspectRatio: AspectRatio;
  currentTime: number;
  isPlaying: boolean;
  selectedLayerId: string | null;
  showGrid: boolean;
  proxyMode?: PerformanceProxyMode;
  audioClips: AudioClip[];
  sceneGlobalOffset: number;
  onSelectLayer: (layerId: string | null) => void;
  onChangeLayerTransform: (layerId: string, next: LayerTransform) => void;
  onChangeLayerAutoRigJoint?: (
    layerId: string,
    jointKey: PuppetJointKey,
    next: PuppetJointPoint,
  ) => void;
  onChangeLayerBoneRotation?: (
    layerId: string,
    boneId: SkeletalBoneId,
    deltaDeg: number,
  ) => void;
  onChangeLayerPelvisIK?: (layerId: string, pelvisY: number) => void;
  onChangeWalkPathPoint?: (
    layerId: string,
    point: 'a' | 'b',
    x: number,
    y: number,
  ) => void;
}

type DragState =
  | { mode: 'none' }
  | {
      mode: 'move';
      layerId: string;
      startClientX: number;
      startClientY: number;
      originTransform: LayerTransform;
    }
  | {
      mode: 'scale';
      layerId: string;
      centerX: number;
      centerY: number;
      startDist: number;
      originTransform: LayerTransform;
    }
  | {
      mode: 'rotate';
      layerId: string;
      centerX: number;
      centerY: number;
      startAngle: number;
      originTransform: LayerTransform;
    }
  | {
      mode: 'joint';
      layerId: string;
      jointKey: PuppetJointKey;
      width: number;
      height: number;
      originTransform: LayerTransform;
      flipX: boolean;
    }
  | {
      mode: 'pelvis-ik';
      layerId: string;
      startWorldY: number;
      originPelvisY: number;
      scale: number;
    }
  | {
      mode: 'bone-rotate';
      layerId: string;
      boneId: SkeletalBoneId;
      headX: number;
      headY: number;
      startAngleDeg: number;
      bindDeltaDeg: number;
      originTransform: LayerTransform;
      flipX: boolean;
    }
  | {
      mode: 'walk-point-a' | 'walk-point-b';
      layerId: string;
    };

export const StageCanvas: React.FC<StageCanvasProps> = ({
  scene,
  aspectRatio,
  currentTime,
  isPlaying,
  selectedLayerId,
  showGrid,
  proxyMode = 'fast-preview',
  audioClips,
  sceneGlobalOffset,
  onSelectLayer,
  onChangeLayerTransform,
  onChangeLayerAutoRigJoint,
  onChangeLayerBoneRotation,
  onChangeLayerPelvisIK,
  onChangeWalkPathPoint,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRef = useRef<DragState>({ mode: 'none' });
  const [redrawTick, setRedrawTick] = useState(0);
  const { width, height } = getCanvasDimensions(aspectRatio);
  const proxyScale = getProxyScaleForMode(proxyMode);
  const bufferWidth = Math.round(width * proxyScale);
  const bufferHeight = Math.round(height * proxyScale);

  useEffect(() => {
    preloadToonCraftCharacterParts(() => setRedrawTick((t) => t + 1));
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    ctx.save();
    ctx.scale(proxyScale, proxyScale);
    renderSceneToCanvas(ctx, scene, width, height, {
      time: currentTime,
      isPlaying,
      selectedLayerId,
      showSelection: !isPlaying,
      audioClips,
      sceneGlobalOffset,
      proxyScale,
      onAssetLoad: () => setRedrawTick((t) => t + 1),
    });

    if (showGrid && !isPlaying) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
      ctx.lineWidth = 1.5;
      for (let i = 1; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo((width / 3) * i, 0);
        ctx.lineTo((width / 3) * i, height);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(0, (height / 3) * i);
        ctx.lineTo(width, (height / 3) * i);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }, [
    scene,
    width,
    height,
    proxyScale,
    currentTime,
    isPlaying,
    selectedLayerId,
    showGrid,
    audioClips,
    sceneGlobalOffset,
    redrawTick,
  ]);

  const clientToCanvas = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((clientX - rect.left) / Math.max(1, rect.width)) * width,
      y: ((clientY - rect.top) / Math.max(1, rect.height)) * height,
    };
  };

  const canvasToWorld = (cx: number, cy: number) => {
    const cam = computeDynamicCameraTransform(
      scene,
      currentTime,
      false,
      audioClips,
      sceneGlobalOffset,
      width,
      height,
    );
    return {
      x: (cx - width / 2 + cam.panX * width) / cam.zoom + width / 2,
      y: (cy - height / 2 + cam.panY * height) / cam.zoom + height / 2,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (isPlaying) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const pt = clientToCanvas(e.clientX, e.clientY);
    const hit = hitTestScene(
      ctx,
      scene,
      pt.x,
      pt.y,
      currentTime,
      selectedLayerId,
      width,
      height,
      audioClips,
      sceneGlobalOffset,
    );

    if (hit.type === 'none') {
      onSelectLayer(null);
      return;
    }

    const layer = scene.layers.find((l) => l.id === hit.layerId);
    if (!layer) return;

    onSelectLayer(layer.id);
    const tr = interpolateLayerTransform(layer, currentTime);
    const wpt = canvasToWorld(pt.x, pt.y);
    canvas.setPointerCapture(e.pointerId);

    if (hit.type === 'move') {
      dragRef.current = {
        mode: 'move',
        layerId: layer.id,
        startClientX: wpt.x,
        startClientY: wpt.y,
        originTransform: tr,
      };
    } else if (hit.type === 'scale') {
      dragRef.current = {
        mode: 'scale',
        layerId: layer.id,
        centerX: tr.x,
        centerY: tr.y,
        startDist: Math.max(15, Math.hypot(wpt.x - tr.x, wpt.y - tr.y)),
        originTransform: tr,
      };
    } else if (hit.type === 'rotate') {
      dragRef.current = {
        mode: 'rotate',
        layerId: layer.id,
        centerX: tr.x,
        centerY: tr.y,
        startAngle: (Math.atan2(wpt.y - tr.y, wpt.x - tr.x) * 180) / Math.PI,
        originTransform: tr,
      };
    } else if (hit.type === 'joint') {
      dragRef.current = {
        mode: 'joint',
        layerId: layer.id,
        jointKey: hit.jointKey,
        width: hit.width,
        height: hit.height,
        originTransform: tr,
        flipX: layer.flipX,
      };
    } else if (hit.type === 'pelvis-ik') {
      dragRef.current = {
        mode: 'pelvis-ik',
        layerId: layer.id,
        startWorldY: wpt.y,
        originPelvisY: hit.originPelvisY,
        scale: tr.scale,
      };
    } else if (hit.type === 'bone-rotate') {
      const { lx, ly } = worldToLayerLocal(wpt, tr);
      const startAngleDeg = (Math.atan2(ly - hit.headY, lx - hit.headX) * 180) / Math.PI;
      dragRef.current = {
        mode: 'bone-rotate',
        layerId: layer.id,
        boneId: hit.boneId,
        headX: hit.headX,
        headY: hit.headY,
        startAngleDeg,
        bindDeltaDeg: hit.bindDeltaDeg,
        originTransform: tr,
        flipX: layer.flipX,
      };
      onChangeLayerBoneRotation?.(layer.id, hit.boneId, hit.bindDeltaDeg);
    } else if (hit.type === 'walk-point-a' || hit.type === 'walk-point-b') {
      dragRef.current = {
        mode: hit.type,
        layerId: layer.id,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const drag = dragRef.current;
    if (drag.mode === 'none') return;
    const pt = clientToCanvas(e.clientX, e.clientY);
    const wpt = canvasToWorld(pt.x, pt.y);

    if (drag.mode === 'move') {
      const dx = wpt.x - drag.startClientX;
      const dy = wpt.y - drag.startClientY;
      onChangeLayerTransform(drag.layerId, {
        ...drag.originTransform,
        x: Math.round(drag.originTransform.x + dx),
        y: Math.round(drag.originTransform.y + dy),
      });
    } else if (drag.mode === 'scale') {
      const dist = Math.max(15, Math.hypot(wpt.x - drag.centerX, wpt.y - drag.centerY));
      const ratio = dist / drag.startDist;
      const nextScale = Math.max(0.25, Math.min(3.5, Math.round(drag.originTransform.scale * ratio * 100) / 100));
      onChangeLayerTransform(drag.layerId, {
        ...drag.originTransform,
        scale: nextScale,
      });
    } else if (drag.mode === 'rotate') {
      const angle = (Math.atan2(wpt.y - drag.centerY, wpt.x - drag.centerX) * 180) / Math.PI;
      const delta = angle - drag.startAngle;
      onChangeLayerTransform(drag.layerId, {
        ...drag.originTransform,
        rotation: Math.round(drag.originTransform.rotation + delta),
      });
    } else if (drag.mode === 'joint' && onChangeLayerAutoRigJoint) {
      const { lx, ly } = worldToLayerLocal(wpt, drag.originTransform);
      const sx = drag.flipX ? -1 : 1;
      const nx = Math.max(-0.48, Math.min(0.48, Math.round((lx / (drag.width * sx)) * 1000) / 1000));
      const ny = Math.max(-0.48, Math.min(0.48, Math.round((ly / drag.height) * 1000) / 1000));
      onChangeLayerAutoRigJoint(drag.layerId, drag.jointKey, { x: nx, y: ny });
    } else if (drag.mode === 'pelvis-ik' && onChangeLayerPelvisIK) {
      const dyLocal = (wpt.y - drag.startWorldY) / Math.max(0.25, drag.scale);
      const nextPelvisY = Math.max(-18, Math.min(72, Math.round(drag.originPelvisY + dyLocal)));
      onChangeLayerPelvisIK(drag.layerId, nextPelvisY);
    } else if (drag.mode === 'bone-rotate' && onChangeLayerBoneRotation) {
      const { lx, ly } = worldToLayerLocal(wpt, drag.originTransform);
      const angleDeg = (Math.atan2(ly - drag.headY, lx - drag.headX) * 180) / Math.PI;
      const rawDelta = ((angleDeg - drag.startAngleDeg + 540) % 360) - 180;
      const signed = drag.flipX ? -rawDelta : rawDelta;
      const clamped = Math.max(-175, Math.min(175, Math.round(drag.bindDeltaDeg + signed)));
      onChangeLayerBoneRotation(drag.layerId, drag.boneId, clamped);
    } else if (
      (drag.mode === 'walk-point-a' || drag.mode === 'walk-point-b') &&
      onChangeWalkPathPoint
    ) {
      onChangeWalkPathPoint(
        drag.layerId,
        drag.mode === 'walk-point-a' ? 'a' : 'b',
        Math.round(wpt.x),
        Math.round(wpt.y),
      );
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current.mode !== 'none') {
      dragRef.current = { mode: 'none' };
      try {
        canvasRef.current?.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if already released
      }
    }
  };

  return (
    <div className="stage-wrapper">
      <canvas
        ref={canvasRef}
        width={bufferWidth}
        height={bufferHeight}
        className="stage-canvas"
        style={{ aspectRatio: `${width} / ${height}` }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      />
    </div>
  );
};
