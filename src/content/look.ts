import type { Look } from '../render/characters';
import type { Loadout } from '../ui/loadout';
import { CHARACTERS } from './characters';
import { HATS, NECKS } from './cosmetics';

/** What other players need to draw you: the active character from your loadout. */
export function lookFromLoadout(loadout: Loadout): Look {
  return { character: loadout.character, skin: loadout.skins[loadout.character], hat: loadout.hat, neck: loadout.neck };
}

/** Validates a look received from another player, falling back to defaults for anything unknown. */
export function parseLook(raw: unknown): Look {
  const look = (raw && typeof raw === 'object' ? raw : {}) as Partial<Record<keyof Look, unknown>>;
  const character = CHARACTERS.find((c) => c.id === look.character) ?? CHARACTERS[0];
  const skin = character.skins.find((s) => s.id === look.skin) ?? character.skins[0];
  return {
    character: character.id,
    skin: skin.id,
    hat: HATS.find((h) => h.id === look.hat)?.id ?? 'none',
    neck: NECKS.find((n) => n.id === look.neck)?.id ?? 'none',
  };
}
