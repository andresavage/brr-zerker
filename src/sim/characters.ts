/** Playable characters (docs/SPEC.md §6). Gameplay differences come later; for now this is the shared id. */
export const CHARACTER_KINDS = ['penguin', 'polarBear', 'snowman', 'flint', 'pelt', 'ridge'] as const;

export type CharacterKind = (typeof CHARACTER_KINDS)[number];

export const DEFAULT_CHARACTER: CharacterKind = 'snowman';

export function isCharacterKind(value: unknown): value is CharacterKind {
  return typeof value === 'string' && (CHARACTER_KINDS as readonly string[]).includes(value);
}

/** Validates a character id from the network or storage, falling back to the snowman. */
export function parseCharacterKind(value: unknown): CharacterKind {
  return isCharacterKind(value) ? value : DEFAULT_CHARACTER;
}
