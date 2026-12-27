import React, { useRef, useState } from 'react';
import { Camera, Download, FileJson, RotateCcw, Upload, Video, X } from 'lucide-react';
import type { ExportFormatId, ExportPresetId, Scene, StudioProject } from '../types/studio';
import {
  exportProjectJsonFile,
  exportProjectWebmVideo,
  exportSceneSnapshotPng,
  triggerBlobDownload,
  type VideoExportResult,
} from '../engine/exporter';
import { parseProjectJson } from '../engine/storage';

const EXPORT_PRESETS: Array<{ id: ExportPresetId; label: string; desc: string }> = [
  { id: '720p-fast', label: '720p Fast', desc: 'Fast 4GB RAM render' },
  { id: '1080p-hd', label: '1080p HD', desc: 'YouTube Full HD' },
  { id: '4k-uhd', label: '4K Ultra HD', desc: '2160p Sharp Export' },
];

interface ExportModalProps {
  project: StudioProject;
  activeScene: Scene;
  currentTime: number;
  onImportProject: (project: StudioProject) => void;
  onResetProject: () => void;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({
  project,
  activeScene,
  currentTime,
  onImportProject,
  onResetProject,
  onClose,
  onNotify,
}) => {
  const importInputRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [videoResult, setVideoResult] = useState<VideoExportResult | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [presetId, setPresetId] = useState<ExportPresetId>('1080p-hd');
  const [format, setFormat] = useState<ExportFormatId>('mp4');

  const handleRenderVideo = async () => {
    setErrorMsg(null);
    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
      setVideoUrl(null);
    }
    setVideoResult(null);
    setExporting(true);
    setProgress(0);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const result = await exportProjectWebmVideo(project, setProgress, controller.signal, {
        presetId,
        format,
      });
      const url = URL.createObjectURL(result.blob);
      setVideoResult(result);
      setVideoUrl(url);
      onNotify(`Render complete (${result.width}x${result.height} .${result.fileExt})`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Video export failed.';
      setErrorMsg(msg);
    } finally {
      setExporting(false);
      abortRef.current = null;
    }
  };

  const handleCancelRender = () => {
    abortRef.current?.abort();
  };

  const handleDownloadVideo = () => {
    if (!videoResult) return;
    const safeName = project.title.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'tooncraft';
    triggerBlobDownload(videoResult.blob, `${safeName}-${presetId}.${videoResult.fileExt}`);
  };

  const handleSnapshot = async () => {
    try {
      await exportSceneSnapshotPng(
        activeScene,
        project.aspectRatio,
        currentTime,
        `${activeScene.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`,
      );
      onNotify('Downloaded PNG frame snapshot');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Snapshot failed');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const loaded = parseProjectJson(text);
      onImportProject(loaded);
      onNotify(`Loaded project "${loaded.title}"`);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid project JSON file.');
    }
  };

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Export and Project Tools">
      <div className="modal-card">
        <div className="section-between">
          <h3>Export &amp; Project Backup</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close export modal">
            <X size={18} />
          </button>
        </div>

        <div className="tool-section">
          <div className="section-title">
            <Video size={16} /> <span>One-Tap MP4 / 4K Local Export</span>
          </div>
          <p className="muted-note">
            Renders all {project.scenes.length} scene(s) locally with mixed Voice/BGM/SFX audio.
          </p>
          <div className="chip-row" style={{ marginBottom: 8 }}>
            {EXPORT_PRESETS.map((p) => (
              <button
                key={p.id}
                type="button"
                className={`cat-pill ${presetId === p.id ? 'active' : ''}`}
                title={p.desc}
                onClick={() => setPresetId(p.id)}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="chip-row" style={{ marginBottom: 8 }}>
            <span style={{ fontSize: 11, color: '#94a3b8' }}>Format:</span>
            <button
              type="button"
              className={`cat-pill ${format === 'mp4' ? 'active' : ''}`}
              onClick={() => setFormat('mp4')}
            >
              MP4 (H.264 / Auto Fallback)
            </button>
            <button
              type="button"
              className={`cat-pill ${format === 'webm' ? 'active' : ''}`}
              onClick={() => setFormat('webm')}
            >
              WebM (VP9)
            </button>
          </div>
          <div className="chip-row">
            {!exporting ? (
              <button type="button" className="btn btn-primary" onClick={handleRenderVideo}>
                <Video size={15} /> Export {presetId === '4k-uhd' ? '4K' : presetId === '1080p-hd' ? '1080p' : '720p'} {format.toUpperCase()}
              </button>
            ) : (
              <button type="button" className="btn btn-danger" onClick={handleCancelRender}>
                Cancel ({progress}%)
              </button>
            )}
            <button type="button" className="btn btn-secondary" onClick={handleSnapshot}>
              <Camera size={15} /> PNG Frame Snapshot
            </button>
          </div>
          {exporting && (
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${progress}%` }} />
            </div>
          )}
          {videoUrl && videoResult && (
            <div className="export-preview">
              <video src={videoUrl} controls playsInline className="export-video" />
              <button type="button" className="btn btn-primary" onClick={handleDownloadVideo}>
                <Download size={15} /> Download .{videoResult.fileExt.toUpperCase()} ({videoResult.width}×{videoResult.height} · {(videoResult.blob.size / 1024).toFixed(0)} KB)
              </button>
            </div>
          )}
        </div>

        <div className="tool-section">
          <div className="section-title">
            <FileJson size={16} /> <span>Project File (.tooncraft.json)</span>
          </div>
          <div className="chip-row">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                exportProjectJsonFile(project);
                onNotify('Exported .tooncraft.json project');
              }}
            >
              <Download size={15} /> Save Project JSON
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => importInputRef.current?.click()}
            >
              <Upload size={15} /> Load Project JSON
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={handleImportFile}
            />
          </div>
        </div>

        <div className="tool-section">
          {!confirmReset ? (
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => setConfirmReset(true)}
            >
              <RotateCcw size={15} /> Reset to Starter Demo
            </button>
          ) : (
            <div className="chip-row">
              <span className="muted-note">Replace current project?</span>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => {
                  onResetProject();
                  setConfirmReset(false);
                  onClose();
                }}
              >
                Yes, Reset
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setConfirmReset(false)}
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        {errorMsg && <div className="inline-error">{errorMsg}</div>}
      </div>
    </div>
  );
};
