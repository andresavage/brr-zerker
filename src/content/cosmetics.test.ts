import { describe, expect, it } from 'vitest';
import { CHARACTER_KINDS } from '../sim/characters';
import { CARDS } from './characters';
import { HATS, NECKS, parseOutfit } from './cosmetics';

describe('parseOutfit', () => {
  it('keeps a valid outfit as is', () => {
    expect(parseOutfit('flint', { skin: 'snowfox', hat: 'viking', neck: 'chain' })).toEqual({
      skin: 'snowfox',
      hat: 'viking',
      neck: 'chain',
    });
  });

  it('falls back to the first skin and no cosmetics for anything unknown', () => {
    for (const value of [undefined, null, '', 42, [], { skin: 'gold', hat: 'crown', neck: { x: 1 } }]) {
      expect(parseOutfit('penguin', value)).toEqual({ skin: 'classic', hat: 'none', neck: 'none' });
    }
  });

  it("rejects another character's skin", () => {
    expect(parseOutfit('penguin', { skin: 'grizzly' }).skin).toBe('classic');
  });

  it('has skins for every character, and ids are unique', () => {
    for (const kind of CHARACTER_KINDS) {
      const ids = CARDS[kind].skins.map((s) => s.id);
      expect(ids.length).toBeGreaterThan(0);
      expect(new Set(ids).size).toBe(ids.length);
    }
    expect(new Set(HATS.map((h) => h.id)).size).toBe(HATS.length);
    expect(new Set(NECKS.map((n) => n.id)).size).toBe(NECKS.length);
  });
});
