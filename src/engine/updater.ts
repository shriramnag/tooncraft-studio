import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';

export const GITHUB_REPO = 'shriramnag/tooncraft-studio';

export interface InstalledAppVersion {
  versionCode: number;
  versionName: string;
  isNativeAndroid: boolean;
}

export interface GitHubReleaseAsset {
  name: string;
  browser_download_url: string;
  size: number;
}

export interface GitHubReleasePayload {
  tag_name: string;
  name?: string;
  body?: string;
  html_url: string;
  published_at?: string;
  assets?: GitHubReleaseAsset[];
}

export interface UpdateCheckResult {
  hasUpdate: boolean;
  currentVersionCode: number;
  currentVersionName: string;
  remoteVersionCode: number;
  tagName: string;
  releaseName: string;
  notes: string;
  apkUrl: string | null;
  apkSizeBytes: number;
  releaseHtmlUrl: string;
}

interface AppUpdaterPlugin {
  getAppVersion(): Promise<{ versionCode: number; versionName: string; packageName: string }>;
  downloadAndInstall(options: { url: string }): Promise<{ status: 'installing' | 'permission_required' }>;
  addListener(
    eventName: 'downloadProgress',
    listenerFunc: (data: { percent: number }) => void,
  ): Promise<PluginListenerHandle>;
}

const AppUpdater = registerPlugin<AppUpdaterPlugin>('AppUpdater');

export function parseReleaseVersionCode(tagName: string, body = ''): number {
  const bodyMatch = body.match(/Version\s*Code:\s*(\d+)/i);
  if (bodyMatch) {
    return parseInt(bodyMatch[1], 10);
  }
  const tagParts = tagName.replace(/^v/i, '').split('.');
  const lastNum = parseInt(tagParts[tagParts.length - 1] ?? '', 10);
  return Number.isFinite(lastNum) ? lastNum : 0;
}

export function evaluateReleaseUpdate(
  release: GitHubReleasePayload,
  current: InstalledAppVersion,
): UpdateCheckResult {
  const remoteVersionCode = parseReleaseVersionCode(release.tag_name, release.body ?? '');
  const apkAsset = release.assets?.find((a) => a.name.toLowerCase().endsWith('.apk')) ?? null;
  const hasUpdate = remoteVersionCode > current.versionCode && Boolean(apkAsset);

  return {
    hasUpdate,
    currentVersionCode: current.versionCode,
    currentVersionName: current.versionName,
    remoteVersionCode,
    tagName: release.tag_name,
    releaseName: release.name || release.tag_name,
    notes: release.body?.trim() || 'New features and improvements.',
    apkUrl: apkAsset?.browser_download_url ?? null,
    apkSizeBytes: apkAsset?.size ?? 0,
    releaseHtmlUrl: release.html_url,
  };
}

export async function getInstalledAppVersion(): Promise<InstalledAppVersion> {
  const fallbackCode = Number(import.meta.env.VITE_APP_VERSION_CODE || 1);
  const fallbackName = String(import.meta.env.VITE_APP_VERSION_NAME || '1.0.0');

  if (Capacitor.isNativePlatform()) {
    try {
      const info = await AppUpdater.getAppVersion();
      return {
        versionCode: Number(info.versionCode) || fallbackCode,
        versionName: info.versionName || fallbackName,
        isNativeAndroid: true,
      };
    } catch {
      return {
        versionCode: fallbackCode,
        versionName: fallbackName,
        isNativeAndroid: true,
      };
    }
  }

  return {
    versionCode: fallbackCode,
    versionName: fallbackName,
    isNativeAndroid: false,
  };
}

export async function checkForGitHubUpdate(): Promise<UpdateCheckResult> {
  const current = await getInstalledAppVersion();
  const resp = await fetch(`https://api.github.com/repos/${GITHUB_REPO}/releases/latest`, {
    headers: {
      Accept: 'application/vnd.github+json',
    },
    cache: 'no-store',
  });

  if (!resp.ok) {
    if (resp.status === 404) {
      return {
        hasUpdate: false,
        currentVersionCode: current.versionCode,
        currentVersionName: current.versionName,
        remoteVersionCode: current.versionCode,
        tagName: `v${current.versionName}`,
        releaseName: 'Up to date',
        notes: 'No published GitHub releases yet.',
        apkUrl: null,
        apkSizeBytes: 0,
        releaseHtmlUrl: `https://github.com/${GITHUB_REPO}/releases`,
      };
    }
    throw new Error(`GitHub update check failed (HTTP ${resp.status})`);
  }

  const release = (await resp.json()) as GitHubReleasePayload;
  return evaluateReleaseUpdate(release, current);
}

export async function installAndroidApkUpdate(
  apkUrl: string,
  onProgress: (percent: number) => void,
): Promise<'installing' | 'permission_required'> {
  const listener = await AppUpdater.addListener('downloadProgress', (data) => {
    onProgress(data.percent);
  });
  try {
    const res = await AppUpdater.downloadAndInstall({ url: apkUrl });
    return res.status;
  } finally {
    await listener.remove();
  }
}
