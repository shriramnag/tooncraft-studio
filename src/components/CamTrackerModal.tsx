import React, { useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, Square, Video, X } from 'lucide-react';
import type { CharacterLayer, CharacterRigOffsets, VisemeShape } from '../types/studio';

interface CamTrackerModalProps {
  character: CharacterLayer;
  onUpdateRig: (layerId: string, rig: CharacterRigOffsets) => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

const MEDIAPIPE_WASM_URL =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm';
const HAND_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';
const FACE_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task';

export const CamTrackerModal: React.FC<CamTrackerModalProps> = ({
  character,
  onUpdateRig,
  onClose,
  onNotify,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const overlayRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);

  const [status, setStatus] = useState<'idle' | 'loading' | 'running' | 'error'>('idle');
  const [statusText, setStatusText] = useState(
    'Uses free local MediaPipe AI (Hand + Face) via your front camera.',
  );
  const [telemetry, setTelemetry] = useState('Waiting to start...');

  const stopCamera = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const startTracking = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus('error');
      setStatusText('Camera access is not available in this browser.');
      return;
    }

    stopCamera();
    setStatus('loading');
    setStatusText('Loading MediaPipe AI Hand & Face models...');

    try {
      const [{ FaceLandmarker, FilesetResolver, HandLandmarker }, { Face }] = await Promise.all([
        import('@mediapipe/tasks-vision'),
        import('kalidokit'),
      ]);

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 360 } },
        audio: false,
      });
      streamRef.current = stream;

      const video = videoRef.current;
      if (!video) throw new Error('Video preview unavailable');
      video.srcObject = stream;
      await video.play();

      const vision = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_URL);
      const [handLandmarker, faceLandmarker] = await Promise.all([
        HandLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: HAND_MODEL_URL, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numHands: 2,
        }),
        FaceLandmarker.createFromOptions(vision, {
          baseOptions: { modelAssetPath: FACE_MODEL_URL, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numFaces: 1,
        }),
      ]);

      setStatus('running');
      setStatusText('Tracking active! Move your hands, head, eyes, and mouth.');
      onNotify(`AI Cam Track active for ${character.name}`);

      let lastVideoTime = -1;
      const tick = () => {
        if (!streamRef.current || !videoRef.current) return;
        const vid = videoRef.current;
        if (vid.readyState >= 2 && vid.currentTime !== lastVideoTime) {
          lastVideoTime = vid.currentTime;
          const nowMs = performance.now();
          const handRes = handLandmarker.detectForVideo(vid, nowMs);
          const faceRes = faceLandmarker.detectForVideo(vid, nowMs);

          let headAngle = 0;
          let blink = false;
          let liveViseme: VisemeShape = 'rest';
          let leftArmAngle = 0;
          let rightArmAngle = 0;

          if (faceRes.faceLandmarks?.[0]) {
            const solved = Face.solve(faceRes.faceLandmarks[0], {
              runtime: 'mediapipe',
              video: vid,
            });
            if (solved) {
              headAngle = Math.max(-35, Math.min(35, Math.round(-(solved.head.degrees?.z ?? 0) * 0.9)));
              blink = (solved.eye.l < 0.25 && solved.eye.r < 0.25);
              const shape = solved.mouth.shape;
              const best = (
                [
                  ['A', shape.A],
                  ['E', shape.E],
                  ['I', shape.I],
                  ['O', shape.O],
                  ['U', shape.U],
                ] as Array<[VisemeShape, number]>
              ).sort((a, b) => b[1] - a[1])[0];
              if (best && best[1] > 0.18) {
                liveViseme = best[0];
              }
            }
          }

          const overlay = overlayRef.current;
          const octx = overlay?.getContext('2d');
          if (overlay && octx) {
            overlay.width = vid.videoWidth || 480;
            overlay.height = vid.videoHeight || 360;
            octx.clearRect(0, 0, overlay.width, overlay.height);
            octx.fillStyle = '#38bdf8';
            handRes.landmarks?.forEach((hand) => {
              hand.forEach((pt) => {
                octx.beginPath();
                octx.arc((1 - pt.x) * overlay.width, pt.y * overlay.height, 4, 0, Math.PI * 2);
                octx.fill();
              });
            });
          }

          // Map hand Y/angle positions to character left/right arms
          handRes.landmarks?.forEach((hand, i) => {
            const wrist = hand[0];
            const middleTip = hand[12];
            if (!wrist || !middleTip) return;
            // Elevation & lateral spread -> arm angle
            const angleDeg = Math.round(
              Math.max(-135, Math.min(135, (0.75 - wrist.y) * 160)),
            );
            const label = handRes.handednesses?.[i]?.[0]?.categoryName;
            if (label === 'Left') {
              rightArmAngle = -angleDeg;
            } else {
              leftArmAngle = angleDeg;
            }
          });

          onUpdateRig(character.id, {
            headAngle,
            leftArmAngle,
            rightArmAngle,
            blink,
            liveViseme,
          });
          setTelemetry(
            `Head: ${headAngle}° | L-Arm: ${leftArmAngle}° | R-Arm: ${rightArmAngle}° | Mouth: ${liveViseme}`,
          );
        }

        rafRef.current = requestAnimationFrame(tick);
      };

      rafRef.current = requestAnimationFrame(tick);
    } catch (err) {
      stopCamera();
      setStatus('error');
      setStatusText(
        err instanceof Error
          ? err.message
          : 'Could not start AI Camera Tracker. Check camera permission & internet.',
      );
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="AI Hand and Face Tracker">
      <div className="modal-card">
        <div className="section-between">
          <div className="section-title">
            <Camera size={17} style={{ color: '#38bdf8' }} />
            <span>AI Hand &amp; Face Cam ({character.name})</span>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={() => {
              stopCamera();
              onClose();
            }}
            aria-label="Close tracker"
          >
            <X size={18} />
          </button>
        </div>

        <div className="cam-preview-box">
          <video ref={videoRef} playsInline muted className="cam-video" />
          <canvas ref={overlayRef} className="cam-overlay" />
          {status !== 'running' && (
            <div className="cam-placeholder">
              <Video size={28} />
              <span>{statusText}</span>
            </div>
          )}
        </div>

        <div className="kf-pill">{telemetry}</div>

        <div className="chip-row">
          {status !== 'running' ? (
            <button
              type="button"
              className="btn btn-primary"
              disabled={status === 'loading'}
              onClick={startTracking}
            >
              <Camera size={15} />
              <span>{status === 'loading' ? 'Loading AI...' : 'Start AI Tracking'}</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                stopCamera();
                setStatus('idle');
                setStatusText('Tracking paused. Pose saved on character!');
              }}
            >
              <Square size={15} /> Stop &amp; Keep Pose
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              onUpdateRig(character.id, {
                headAngle: 0,
                leftArmAngle: 0,
                rightArmAngle: 0,
                blink: false,
                liveViseme: 'rest',
              });
              onNotify('Reset character joint pose');
            }}
          >
            <RefreshCw size={14} /> Reset Joints
          </button>
        </div>
      </div>
    </div>
  );
};
