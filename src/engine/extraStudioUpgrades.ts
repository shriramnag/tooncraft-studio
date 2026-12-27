/**
 * Extra offline studio upgrades:
 * - 5 new indoor room backgrounds
 * - 1 external moving village bus prop
 * - Registration for existing cow_goat.svg animal
 * - 4 lightweight OpenMontage CSS transition definitions
 */
export interface ExtraAssetEntry {
  id: string;
  name: string;
  category: 'room-bg' | 'vehicle-prop' | 'animal-svg';
  url: string;
}

export const EXTRA_STUDIO_ASSETS: ExtraAssetEntry[] = [
  { id: 'room-bedroom', name: 'बेडरूम (Bedroom)', category: 'room-bg', url: '/assets/tooncraft_studio/library/backgrounds/room_bedroom.svg' },
  { id: 'room-living', name: 'लिविंग रूम (Living Room)', category: 'room-bg', url: '/assets/tooncraft_studio/library/backgrounds/room_living_room.svg' },
  { id: 'room-kitchen', name: 'रसोईघर (Kitchen)', category: 'room-bg', url: '/assets/tooncraft_studio/library/backgrounds/room_kitchen.svg' },
  { id: 'room-hut', name: 'झोपड़ी के अंदर (Hut Interior)', category: 'room-bg', url: '/assets/tooncraft_studio/library/backgrounds/room_hut_interior.svg' },
  { id: 'room-horror', name: 'हॉरर बंद कमरा (Horror Room)', category: 'room-bg', url: '/assets/tooncraft_studio/library/backgrounds/room_horror_locked.svg' },
  { id: 'village-bus', name: 'गाँव की बस (Village Bus)', category: 'vehicle-prop', url: '/assets/tooncraft_studio/props/village_bus.svg' },
  { id: 'cow-goat', name: 'गाय / बकरी (Cow Goat SVG)', category: 'animal-svg', url: '/assets/tooncraft_studio/characters/animals/cow_goat.svg' },
];

export type SceneCssTransition = 'none' | 'css-blur' | 'css-dissolve' | 'css-scale' | 'css-light';

export const OPEN_MONTAGE_TRANSITIONS: { id: SceneCssTransition; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'css-blur', label: 'Blur' },
  { id: 'css-dissolve', label: 'Dissolve' },
  { id: 'css-scale', label: 'Scale' },
  { id: 'css-light', label: 'Light' },
];
