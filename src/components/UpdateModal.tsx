import React, { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { ArrowDownToLine, CheckCircle2, RefreshCw, Sparkles, X } from 'lucide-react';
import {
  installAndroidApkUpdate,
  type UpdateCheckResult,
} from '../engine/updater';

interface UpdateModalProps {
  updateInfo: UpdateCheckResult;
  onRefreshCheck: () => Promise<void>;
  onDismiss: () => void;
  onNotify: (msg: string) => void;
}

export const UpdateModal: React.FC<UpdateModalProps> = ({
  updateInfo,
  onRefreshCheck,
  onDismiss,
  onNotify,
}) => {
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [checking, setChecking] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const isNative = Capacitor.isNativePlatform();

  const handleInstall = async () => {
    if (!updateInfo.apkUrl) {
      window.open(updateInfo.releaseHtmlUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    if (!isNative) {
      window.open(updateInfo.apkUrl, '_blank', 'noopener,noreferrer');
      onNotify('Opening APK download...');
      return;
    }

    setErrorMsg(null);
    setStatusMsg('Downloading latest APK...');
    setDownloading(true);
    setProgress(0);

    try {
      const result = await installAndroidApkUpdate(updateInfo.apkUrl, (pct) => {
        setProgress(pct);
      });
      if (result === 'permission_required') {
        setStatusMsg(
          'Please enable "Allow from this source" in Android Settings, then tap Update Now again.',
        );
      } else {
        setStatusMsg('Installer opened! Tap "Update" to install without losing your projects.');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not download update.');
      setStatusMsg(null);
    } finally {
      setDownloading(false);
    }
  };

  const handleRecheck = async () => {
    setChecking(true);
    setErrorMsg(null);
    try {
      await onRefreshCheck();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Update check failed.');
    } finally {
      setChecking(false);
    }
  };

  const sizeMb = updateInfo.apkSizeBytes
    ? `${(updateInfo.apkSizeBytes / (1024 * 1024)).toFixed(1)} MB`
    : '';

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="App Update">
      <div className="modal-card">
        <div className="section-between">
          <div className="section-title">
            <Sparkles size={17} style={{ color: '#38bdf8' }} />
            <span>{updateInfo.hasUpdate ? 'New Update Available!' : 'App Version Status'}</span>
          </div>
          <button type="button" className="icon-btn" onClick={onDismiss} aria-label="Close update popup">
            <X size={18} />
          </button>
        </div>

        <div className="tool-section">
          <div className="section-between">
            <span className="muted-note">
              Installed: <strong>v{updateInfo.currentVersionName}</strong> (build {updateInfo.currentVersionCode})
            </span>
            <span className="kf-pill">
              Latest: {updateInfo.tagName} {sizeMb ? `• ${sizeMb}` : ''}
            </span>
          </div>

          {updateInfo.hasUpdate ? (
            <>
              <p style={{ margin: 0, fontSize: '0.86rem' }}>
                <strong>{updateInfo.releaseName}</strong>
              </p>
              <p className="muted-note" style={{ whiteSpace: 'pre-line' }}>
                {updateInfo.notes}
              </p>
            </>
          ) : (
            <div className="chip-row">
              <CheckCircle2 size={16} style={{ color: '#22c55e' }} />
              <span style={{ fontSize: '0.85rem' }}>You are running the latest version!</span>
            </div>
          )}

          {downloading && (
            <div className="progress-track">
              <div className="progress-fill" style={{ width: `${progress}%` }} />
            </div>
          )}

          {statusMsg && <div className="kf-pill">{statusMsg}</div>}
          {errorMsg && <div className="inline-error">{errorMsg}</div>}
        </div>

        <div className="chip-row">
          {updateInfo.hasUpdate && (
            <button
              type="button"
              className="btn btn-primary"
              disabled={downloading}
              onClick={handleInstall}
            >
              <ArrowDownToLine size={15} />
              <span>{downloading ? `Downloading (${progress}%)` : 'Update Now (1-Click)'}</span>
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            disabled={checking || downloading}
            onClick={handleRecheck}
          >
            <RefreshCw size={14} /> <span>{checking ? 'Checking...' : 'Check Again'}</span>
          </button>
          <button type="button" className="btn btn-secondary" onClick={onDismiss}>
            Later
          </button>
        </div>
      </div>
    </div>
  );
};
