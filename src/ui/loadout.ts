import { parseOutfit, type Outfit } from '../content/cosmetics';
import { CHARACTER_KINDS, type CharacterKind } from '../sim/characters';

const KEY = 'brr-zerker.wardrobe';

/** Everything the player has picked to wear: a skin per character, plus hat and chest item for all of them. */
export interface Wardrobe {
  skins: Partial<Record<CharacterKind, string>>;
  hat: string;
  neck: string;
}

export function outfitFor(wardrobe: Wardrobe, kind: CharacterKind): Outfit {
  return parseOutfit(kind, { skin: wardrobe.skins[kind], hat: wardrobe.hat, neck: wardrobe.neck });
}

/** Saved wardrobe, cleaned so old or hand-edited saves can't break anything. */
export function loadWardrobe(): Wardrobe {
  let raw: Partial<Wardrobe> = {};
  try {
    raw = JSON.parse(localStorage.getItem(KEY) || '{}') ?? {};
  } catch {
    // Storage blocked or corrupt; start fresh
  }
  const wardrobe: Wardrobe = { skins: {}, hat: 'none', neck: 'none' };
  for (const kind of CHARACTER_KINDS) {
    const outfit = parseOutfit(kind, { skin: raw.skins?.[kind], hat: raw.hat, neck: raw.neck });
    wardrobe.skins[kind] = outfit.skin;
    wardrobe.hat = outfit.hat;
    wardrobe.neck = outfit.neck;
  }
  return wardrobe;
}

export function saveWardrobe(wardrobe: Wardrobe) {
  try {
    localStorage.setItem(KEY, JSON.stringify(wardrobe));
  } catch {
    // Storage blocked; choices last for this visit only
  }
}
