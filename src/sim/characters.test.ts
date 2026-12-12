import { describe, expect, it } from 'vitest';
import { CHARACTER_KINDS, parseCharacterKind } from './characters';

describe('parseCharacterKind', () => {
  it('accepts every known character', () => {
    for (const kind of CHARACTER_KINDS) expect(parseCharacterKind(kind)).toBe(kind);
  });

  it('falls back to the snowman for anything else from the network', () => {
    for (const value of [undefined, null, '', 'yeti', 'Penguin', 'toString', 42, {}, ['penguin']]) {
      expect(parseCharacterKind(value)).toBe('snowman');
    }
  });
});
