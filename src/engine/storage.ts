import type { StudioProject } from '../types/studio';
import { createStarterProject } from './library';

const STORAGE_KEY = 'tooncraft-studio:project:v1';

export function isValidProject(value: unknown): value is StudioProject {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<StudioProject>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.title === 'string' &&
    Array.isArray(candidate.scenes) &&
    candidate.scenes.length > 0 &&
    Array.isArray(candidate.audioClips)
  );
}

export function loadStoredProject(): StudioProject {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createStarterProject();
    const parsed: unknown = JSON.parse(raw);
    if (isValidProject(parsed)) {
      return parsed;
    }
  } catch {
    // Fallback cleanly if storage is empty or corrupted
  }
  return createStarterProject();
}

export function saveStoredProject(project: StudioProject): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    return true;
  } catch {
    return false;
  }
}

export function parseProjectJson(raw: string): StudioProject {
  const parsed: unknown = JSON.parse(raw);
  if (!isValidProject(parsed)) {
    throw new Error('Invalid ToonCraft project file: missing scenes or metadata.');
  }
  return parsed;
}
