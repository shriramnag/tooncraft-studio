/**
 * Pose Copy-Paste clipboard & 3 ready-made Indian story starter templates.
 */
import type { CharacterExpression, CharacterPose, HandGesturePose } from '../types/studio';

export interface SavedCharacterPose {
  pose: CharacterPose;
  expression: CharacterExpression;
  handPose?: HandGesturePose;
  savedAt: number;
}

const POSE_CLIPBOARD_KEY = 'tooncraft_pose_clipboard_v1';

export function copyPoseToClipboard(pose: SavedCharacterPose): void {
  try {
    localStorage.setItem(POSE_CLIPBOARD_KEY, JSON.stringify(pose));
  } catch {
    // Ignore quota errors on low-memory devices
  }
}

export function readPoseFromClipboard(): SavedCharacterPose | null {
  try {
    const raw = localStorage.getItem(POSE_CLIPBOARD_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as SavedCharacterPose;
  } catch {
    return null;
  }
}

export interface StoryTemplatePreset {
  id: string;
  name: string;
  description: string;
  backgroundUrl: string;
  mood: 'day' | 'sunset' | 'night';
  recommendedSfx: string;
}

export const STORY_STARTER_TEMPLATES: StoryTemplatePreset[] = [
  {
    id: 'village-morning',
    name: 'गाँव की सुबह (Village Morning)',
    description: 'नीला आसमान, उड़ते बादल और किसान की कहानी।',
    backgroundUrl: '/assets/tooncraft_studio/library/backgrounds/sky_blue_clouds.svg',
    mood: 'day',
    recommendedSfx: 'chime',
  },
  {
    id: 'haunted-haveli',
    name: 'भूतिया बंद कमरा (Haunted Room)',
    description: 'रात का डरावना कमरा, कोहरा और भूत ईको।',
    backgroundUrl: '/assets/tooncraft_studio/library/backgrounds/room_horror_locked.svg',
    mood: 'night',
    recommendedSfx: 'riser',
  },
  {
    id: 'bedroom-drama',
    name: 'घर की कहानी (Bedroom Drama)',
    description: 'डिटेल्ड बेडरूम, पीला लैंप और डायलॉग।',
    backgroundUrl: '/assets/tooncraft_studio/library/backgrounds/room_bedroom.svg',
    mood: 'sunset',
    recommendedSfx: 'whoosh',
  },
];
