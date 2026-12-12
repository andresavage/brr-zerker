import type * as THREE from 'three';
import { getSkin, type Skin } from '../../content/characters';
import type { Outfit } from '../../content/cosmetics';
import type { CharacterKind } from '../../sim/characters';
import { mergeByMaterial, type Anchor, type Built } from './parts';
import { createPenguin } from './penguin';
import { createPolarBear } from './polarBear';
import { createSnowman } from './snowman';
import { createTrapper, TRAPPERS } from './trapper';
import { createChestItem, createHat } from './wearables';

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

const TRAPPER_GAIT: Gait = { stride: 1.9, roll: 0.06, bounce: 0.05, lean: 0.12 };

export const CHARACTERS: Record<CharacterKind, CharacterInfo> = {
  penguin: { height: 1.46, gait: { stride: 1.1, roll: 0.2, bounce: 0.05, lean: 0.12 } },
  polarBear: { height: 1.87, gait: { stride: 2.2, roll: 0.06, bounce: 0.05, lean: 0.14 } },
  snowman: { height: 1.81, gait: { stride: 1.8, roll: 0.1, bounce: 0.1, lean: 0.1 } },
  flint: { height: 1.87, gait: TRAPPER_GAIT },
  pelt: { height: 1.87, gait: TRAPPER_GAIT },
  ridge: { height: 1.87, gait: TRAPPER_GAIT },
};

const BUILDERS: Record<CharacterKind, (color: number, skin: Skin) => Built> = {
  penguin: createPenguin,
  polarBear: createPolarBear,
  snowman: createSnowman,
  flint: (color, skin) => createTrapper(color, skin, TRAPPERS.flint),
  pelt: (color, skin) => createTrapper(color, skin, TRAPPERS.pelt),
  ridge: (color, skin) => createTrapper(color, skin, TRAPPERS.ridge),
};

function wear(rig: THREE.Group, item: THREE.Group | null, at: Anchor) {
  if (!item) return;
  item.position.set(...at.pos);
  item.scale.setScalar(at.w);
  rig.add(item);
}

/**
 * A low-poly character model built from primitives, wearing a scarf in `color` plus the outfit's skin and
 * cosmetics. Faces -Z with its feet at y = 0. Limbs that swing while walking are groups with `userData.swing`
 * (see `Swing` in ./parts).
 */
export function createCharacterModel(kind: CharacterKind, color: number, outfit?: Partial<Outfit>): THREE.Group {
  const built = BUILDERS[kind](color, getSkin(kind, outfit?.skin));
  wear(built.rig, createHat(outfit?.hat ?? 'none'), built.head);
  wear(built.rig, createChestItem(outfit?.neck ?? 'none'), built.chest);
  const { model } = built;
  model.name = kind;
  mergeByMaterial(model);
  return model;
}
