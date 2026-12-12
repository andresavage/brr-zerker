// Cosmetic slots shared across characters (SPEC §10).
// Everything is free for now; unlocks come with progression.
// Every character already wears a scarf in the player's colour, so neck items sit on the chest.

import type { CharacterKind } from '../sim/characters';
import { CARDS } from './characters';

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
  { id: 'teeth', name: 'Fangs' },
  { id: 'chain', name: 'Chain' },
];

/** What a player is wearing on top of their character. Sent to other players. */
export interface Outfit {
  skin: string;
  hat: string;
  neck: string;
}

export const NO_OUTFIT: Outfit = { skin: '', hat: 'none', neck: 'none' };

const known = (items: CosmeticItem[], id: unknown) =>
  typeof id === 'string' && items.some((item) => item.id === id) ? id : 'none';

/** Validates an outfit from the network or storage. Unknown parts fall back to the defaults. */
export function parseOutfit(kind: CharacterKind, value: unknown): Outfit {
  const raw = (typeof value === 'object' && value) || {};
  const { skin, hat, neck } = raw as Record<string, unknown>;
  const skins = CARDS[kind].skins;
  return {
    skin: typeof skin === 'string' && skins.some((s) => s.id === skin) ? skin : skins[0].id,
    hat: known(HATS, hat),
    neck: known(NECKS, neck),
  };
}
