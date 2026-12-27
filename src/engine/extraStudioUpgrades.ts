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
  { id: 'sky-blue-clouds', name: 'नीला आसमान + बादल (Blue Sky Clouds)', category: 'room-bg', url: '/assets/tooncraft_studio/library/backgrounds/sky_blue_clouds.svg' },
  { id: 'pack-bus-stand', name: 'बस स्टैंड (Bus Stand)', category: 'room-bg', url: '/assets/tooncraft_studio/library/backgrounds/pack_bus_stand.svg' },
  { id: 'pack-railway', name: 'रेलवे स्टेशन (Railway Station)', category: 'room-bg', url: '/assets/tooncraft_studio/library/backgrounds/pack_railway_station.svg' },
  { id: 'pack-fort', name: 'भारतीय किला (Indian Fort)', category: 'room-bg', url: '/assets/tooncraft_studio/library/backgrounds/pack_indian_fort.svg' },
  { id: 'pack-palace', name: 'शाही महल (Royal Palace)', category: 'room-bg', url: '/assets/tooncraft_studio/library/backgrounds/pack_royal_palace.svg' },
  { id: 'village-bus', name: 'गाँव की बस (Village Bus)', category: 'vehicle-prop', url: '/assets/tooncraft_studio/props/village_bus.svg' },
  { id: 'bullet-bike', name: 'बुलेट मोटरसाइकिल (Bullet)', category: 'vehicle-prop', url: '/assets/tooncraft_studio/props/bullet_motorcycle.svg' },
  { id: 'village-tractor', name: 'ट्रैक्टर (Tractor)', category: 'vehicle-prop', url: '/assets/tooncraft_studio/props/village_tractor.svg' },
  { id: 'chair-table', name: 'कुर्सी व टेबल (Chair & Table)', category: 'vehicle-prop', url: '/assets/tooncraft_studio/props/chair_table_set.svg' },
  { id: 'spade-fawda', name: 'फावड़ा / कुदाल (Spade)', category: 'vehicle-prop', url: '/assets/tooncraft_studio/props/spade_fawda.svg' },
  { id: 'lion-full', name: 'शेर (Lion)', category: 'animal-svg', url: '/assets/tooncraft_studio/characters/animals/lion_full.svg' },
  { id: 'bear-full', name: 'भालू (Bear)', category: 'animal-svg', url: '/assets/tooncraft_studio/characters/animals/bear_full.svg' },
  { id: 'cheetah-full', name: 'चीता (Cheetah)', category: 'animal-svg', url: '/assets/tooncraft_studio/characters/animals/cheetah_full.svg' },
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
