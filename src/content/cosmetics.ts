// Cosmetic slots shared across characters (SPEC §10).
// Everything is free for now; unlocks come with progression.

export interface CosmeticItem {
  id: string;
  name: string;
}

export const HATS: CosmeticItem[] = [
  { id: 'none', name: 'None' },
  { id: 'beanie', name: 'Beanie' },
  { id: 'ushanka', name: 'Ushanka' },
  { id: 'goggles', name: 'Goggles' },
  { id: 'viking', name: 'Viking' },
];

export const NECKS: CosmeticItem[] = [
  { id: 'none', name: 'None' },
  { id: 'scarf', name: 'Scarf' },
  { id: 'teeth', name: 'Fang cord' },
  { id: 'chain', name: 'Gold chain' },
];
