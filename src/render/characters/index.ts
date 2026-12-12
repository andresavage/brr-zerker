import type * as THREE from 'three';
import type { CharacterKind } from '../../sim/characters';
import { mergeByMaterial } from './parts';
import { createPenguin } from './penguin';
import { createPolarBear } from './polarBear';
import { createSnowman } from './snowman';

export type { CharacterKind } from '../../sim/characters';
export { disposeModel } from './parts';

/** How a character moves when walking. Angles in radians, distances in meters. */
export interface Gait {
  /** Meters traveled per full step cycle (left + right). */
  stride: number;
  /** Side-to-side rock (the penguin waddle). */
  roll: number;
  /** Hop height at each step. */
  bounce: number;
  /** Forward lean at full speed. */
  lean: number;
}

export interface CharacterInfo {
  /** Top of the head, for placing the name tag. */
  height: number;
  gait: Gait;
}

export const CHARACTERS: Record<CharacterKind, CharacterInfo> = {
  penguin: { height: 1.46, gait: { stride: 1.1, roll: 0.2, bounce: 0.05, lean: 0.12 } },
  polarBear: { height: 1.87, gait: { stride: 2.2, roll: 0.06, bounce: 0.05, lean: 0.14 } },
  snowman: { height: 1.81, gait: { stride: 1.8, roll: 0.1, bounce: 0.1, lean: 0.1 } },
};

const BUILDERS: Record<CharacterKind, (color: number) => THREE.Group> = {
  penguin: createPenguin,
  polarBear: createPolarBear,
  snowman: createSnowman,
};

/**
 * A low-poly character model built from primitives, wearing a scarf in `color`. Faces -Z with its feet at y = 0.
 * Limbs that swing while walking are groups with `userData.swing` (see `Swing` in ./parts).
 */
export function createCharacterModel(kind: CharacterKind, color: number): THREE.Group {
  const model = BUILDERS[kind](color);
  model.name = kind;
  mergeByMaterial(model);
  return model;
}
