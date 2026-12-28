import React, { useEffect, useRef, useState } from 'react';
import { OFFLINE_SFX_CATALOG, playOfflineSfx } from '../engine/sfxCatalog';
import {
  VOICE_FILTER_PRESETS,
  previewWithVoiceFilter,
  type VoiceFilterPreset,
} from '../engine/offlineVoiceChanger';
import { Mic, Music, Play, Sliders, Square, Trash2, Upload, Volume2, VolumeX, Wand2 } from 'lucide-react';
import type { AudioClip, AudioMixerState, AudioTrackRole, SfxPresetId } from '../types/studio';
import {
  blobToDataUrl,
  getAudioDurationFromDataUrl,
  previewAudioClip,
  resolveClipTrackRole,
} from '../engine/audio';
import { extractLipSyncData } from '../engine/lipsync';
import { makeId, SFX_CATALOG } from '../engine/library';

interface AudioPanelProps {
  audioClips: AudioClip[];
  audioMixer?: AudioMixerState;
  activeSceneId: string;
  currentTime: number;
  onAddClip: (clip: AudioClip) => void;
  onUpdateClip: (clipId: string, updater: (clip: AudioClip) => AudioClip) => void;
  onDeleteClip: (clipId: string) => void;
  onChangeAudioMixer?: (mixer: AudioMixerState) => void;
  onNotify: (msg: string) => void;
}

const DEFAULT_MIXER: AudioMixerState = {
  voiceVol: 1,
  bgmVol: 0.65,
  sfxVol: 0.85,
  voiceMuted: false,
  bgmMuted: false,
  sfxMuted: false,
  soloTrack: null,
};

export const AudioPanel: React.FC<AudioPanelProps> = ({
  audioClips,
  audioMixer = DEFAULT_MIXER,
  activeSceneId,
  currentTime,
  onAddClip,
  onUpdateClip,
  onDeleteClip,
  onChangeAudioMixer,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const stopPreviewRef = useRef<(() => void) | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);

  useEffect(() => {
    if (!isRecording) return;
    const id = window.setInterval(() => {
      setRecordSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  useEffect(() => {
    return () => {
      stopPreviewRef.current?.();
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const handleAddSfx = (presetId: SfxPresetId, name: string, duration: number) => {
    const clip: AudioClip = {
      id: makeId('aud'),
      name,
      sourceKind: 'sfx',
      trackRole: 'sfx',
      sceneId: activeSceneId,
      startTime: Math.round(currentTime * 10) / 10,
      duration,
      volume: 0.75,
      muted: false,
      sfxPreset: presetId,
    };
    onAddClip(clip);
    stopPreviewRef.current?.();
    stopPreviewRef.current = previewAudioClip(clip);
    onNotify(`Added SFX "${name}" at ${clip.startTime}s`);
  };

  const handleUploadAudio = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await blobToDataUrl(file);
      const duration = await getAudioDurationFromDataUrl(dataUrl);
      const { mouthEnvelope, visemeEnvelope } = await extractLipSyncData(dataUrl);
      onAddClip({
        id: makeId('aud'),
        name: file.name.replace(/\.[^.]+$/, ''),
        sourceKind: 'upload',
        trackRole: 'bgm',
        sceneId: null,
        startTime: 0,
        duration,
        volume: 0.85,
        muted: false,
        dataUrl,
        mouthEnvelope,
        visemeEnvelope,
      });
      onNotify(
        mouthEnvelope.length > 0
          ? `Imported "${file.name}" with viseme lip-sync`
          : `Imported audio "${file.name}"`,
      );
    } catch {
      onNotify('Could not read audio file.');
    }
  };

  const startVoiceover = async () => {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      onNotify('Microphone recording is unavailable in this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const recorder = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      const startAt = Math.round(currentTime * 10) / 10;
      const targetSceneId = activeSceneId;

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };
      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        setIsRecording(false);
        const blob = new Blob(chunks, { type: recorder.mimeType || 'audio/webm' });
        const dataUrl = await blobToDataUrl(blob);
        const duration = await getAudioDurationFromDataUrl(dataUrl);
        const { mouthEnvelope, visemeEnvelope } = await extractLipSyncData(dataUrl);
        onAddClip({
          id: makeId('vo'),
          name: `Voiceover ${audioClips.length + 1}`,
          sourceKind: 'recording',
          trackRole: 'voice',
          sceneId: targetSceneId,
          startTime: startAt,
          duration,
          volume: 1,
          muted: false,
          dataUrl,
          mouthEnvelope,
          visemeEnvelope,
        });
        onNotify(
          mouthEnvelope.length > 0
            ? `Saved voiceover (${duration.toFixed(1)}s) + viseme lip-sync`
            : `Saved voiceover (${duration.toFixed(1)}s)`,
        );
      };

      recorderRef.current = recorder;
      setRecordSeconds(0);
      setIsRecording(true);
      recorder.start();
    } catch {
      onNotify('Microphone permission denied or unavailable.');
    }
  };

  const stopVoiceover = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  return (
    <div className="panel-scroll">
      {onChangeAudioMixer && (
        <section className="tool-section">
          <div className="section-title">
            <Sliders size={16} /> <span>Multi-Track Audio Mixer (Voice · BGM · SFX)</span>
          </div>
          <div className="slider-grid">
            {(
              [
                { role: 'voice', label: 'Voice / Dialog', volKey: 'voiceVol', muteKey: 'voiceMuted' },
                { role: 'bgm', label: 'BGM / Music', volKey: 'bgmVol', muteKey: 'bgmMuted' },
                { role: 'sfx', label: 'SFX / Horror', volKey: 'sfxVol', muteKey: 'sfxMuted' },
              ] as const
            ).map((ch) => {
              const vol = audioMixer[ch.volKey];
              const muted = Boolean(audioMixer[ch.muteKey]);
              const solo = audioMixer.soloTrack === ch.role;
              const count = audioClips.filter((c) => resolveClipTrackRole(c) === ch.role).length;
              return (
                <div
                  key={ch.role}
                  style={{
                    padding: 8,
                    borderRadius: 8,
                    background: '#0f172a',
                    border: '1px solid #334155',
                  }}
                >
                  <div className="section-between" style={{ marginBottom: 4 }}>
                    <span style={{ fontSize: 11, fontWeight: 700 }}>
                      {ch.label} ({count})
                    </span>
                    <div className="chip-row" style={{ gap: 4 }}>
                      <button
                        type="button"
                        className={`cat-pill ${muted ? 'active' : ''}`}
                        style={{ padding: '2px 6px', fontSize: 10 }}
                        onClick={() =>
                          onChangeAudioMixer({ ...audioMixer, [ch.muteKey]: !muted })
                        }
                      >
                        M
                      </button>
                      <button
                        type="button"
                        className={`cat-pill ${solo ? 'active' : ''}`}
                        style={{ padding: '2px 6px', fontSize: 10 }}
                        onClick={() =>
                          onChangeAudioMixer({
                            ...audioMixer,
                            soloTrack: solo ? null : ch.role,
                          })
                        }
                      >
                        S
                      </button>
                    </div>
                  </div>
                  <label className="slider-field">
                    <span>Level ({Math.round(vol * 100)}%)</span>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={vol}
                      onChange={(e) =>
                        onChangeAudioMixer({
                          ...audioMixer,
                          [ch.volKey]: parseFloat(e.target.value),
                        })
                      }
                    />
                  </label>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section className="tool-section">
        <div className="section-title">
          <Mic size={16} /> <span>Voiceover &amp; Music</span>
        </div>
        <div className="chip-row">
          {!isRecording ? (
            <button type="button" className="btn btn-primary" onClick={startVoiceover}>
              <Mic size={15} /> Record Voiceover
            </button>
          ) : (
            <button type="button" className="btn btn-danger" onClick={stopVoiceover}>
              <Square size={15} /> Stop Recording ({recordSeconds}s)
            </button>
          )}
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={15} /> Import Audio
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            hidden
            onChange={handleUploadAudio}
          />
        </div>
      </section>

      <section className="tool-section">
        <div className="section-title">
          <Wand2 size={16} /> <span>Built-in Cartoon SFX</span>
        </div>
        <div className="chip-row">
          {SFX_CATALOG.map((sfx) => (
            <button
              key={sfx.id}
              type="button"
              className="btn btn-secondary"
              onClick={() => handleAddSfx(sfx.id, sfx.name, sfx.duration)}
            >
              + {sfx.name}
            </button>
          ))}
        </div>
        <div className="section-title" style={{ marginTop: 12 }}>
          <Music size={14} /> <span>OpenMontage Offline SFX (MP3)</span>
        </div>
        <div className="sfx-grid">
          {OFFLINE_SFX_CATALOG.map((sfx) => (
            <div key={sfx.id} style={{ display: 'flex', gap: 4 }}>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ flex: 1 }}
                onClick={() => void playOfflineSfx(sfx.url, 0.85)}
              >
                ▶ {sfx.label}
              </button>
              <button
                type="button"
                className="btn btn-primary small"
                title={`Add ${sfx.label} to timeline`}
                onClick={() => {
                  onAddClip({
                    id: `sfx_${sfx.id}_${Date.now()}`,
                    name: `${sfx.label} (MP3)`,
                    sourceKind: 'upload',
                    trackRole: 'sfx',
                    sceneId: activeSceneId,
                    dataUrl: sfx.url,
                    startTime: Math.round(currentTime * 100) / 100,
                    duration: sfx.durationHint,
                    volume: 0.85,
                    muted: false,
                  });
                  onNotify(`Added SFX "${sfx.label}" to timeline`);
                }}
              >
                +
              </button>
            </div>
          ))}
        </div>
      </section>

      <section className="tool-section">
        <div className="section-title">
          <Music size={14} /> <span>Offline Voice Changer &amp; Ghost Echo</span>
        </div>
        <div className="sfx-grid">
          {VOICE_FILTER_PRESETS.map((vf) => (
            <button
              key={vf.id}
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                const target = audioClips.find((c) => Boolean(c.dataUrl));
                if (!target?.dataUrl) return;
                stopPreviewRef.current?.();
                void previewWithVoiceFilter(target.dataUrl, vf.id as VoiceFilterPreset, target.volume).then(
                  (stop) => {
                    stopPreviewRef.current = stop;
                  },
                );
              }}
            >
              {vf.label}
            </button>
          ))}
        </div>
      </section>

      <section className="tool-section">
        <div className="section-title">
          <Music size={16} /> <span>Audio Clips ({audioClips.length})</span>
        </div>
        {audioClips.length === 0 ? (
          <p className="muted-note">No audio clips added yet.</p>
        ) : (
          <div className="audio-list">
            {audioClips.map((clip) => (
              <div key={clip.id} className="audio-row">
                <div className="audio-row-top">
                  <div>
                    <strong>{clip.name}</strong>
                    <span className="audio-meta">
                      {clip.sourceKind.toUpperCase()} • starts {clip.startTime.toFixed(1)}s • {clip.duration.toFixed(1)}s
                      {clip.mouthEnvelope && clip.mouthEnvelope.length > 0 ? ' • Lip-Sync Ready' : ''}
                    </span>
                  </div>
                  <div className="icon-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      title="Preview clip"
                      onClick={() => {
                        stopPreviewRef.current?.();
                        stopPreviewRef.current = previewAudioClip(clip);
                      }}
                    >
                      <Play size={14} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      title={clip.muted ? 'Unmute' : 'Mute'}
                      onClick={() =>
                        onUpdateClip(clip.id, (prev) => ({ ...prev, muted: !prev.muted }))
                      }
                    >
                      {clip.muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      title="Delete clip"
                      onClick={() => onDeleteClip(clip.id)}
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                <div className="slider-grid">
                  <label className="slider-field">
                    <span>Start ({clip.startTime.toFixed(1)}s)</span>
                    <input
                      type="range"
                      min="0"
                      max="15"
                      step="0.1"
                      value={clip.startTime}
                      onChange={(e) =>
                        onUpdateClip(clip.id, (prev) => ({
                          ...prev,
                          startTime: parseFloat(e.target.value),
                        }))
                      }
                    />
                  </label>
                  <label className="slider-field">
                    <span>Volume ({Math.round(clip.volume * 100)}%)</span>
                    <input
                      type="range"
                      min="0"
                      max="1"
                      step="0.05"
                      value={clip.volume}
                      onChange={(e) =>
                        onUpdateClip(clip.id, (prev) => ({
                          ...prev,
                          volume: parseFloat(e.target.value),
                        }))
                      }
                    />
                  </label>
                  <label className="select-field">
                    <span>Mixer Track</span>
                    <select
                      value={resolveClipTrackRole(clip)}
                      onChange={(e) =>
                        onUpdateClip(clip.id, (prev) => ({
                          ...prev,
                          trackRole: e.target.value as AudioTrackRole,
                        }))
                      }
                    >
                      <option value="voice">Voice</option>
                      <option value="bgm">BGM</option>
                      <option value="sfx">SFX</option>
                    </select>
                  </label>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
