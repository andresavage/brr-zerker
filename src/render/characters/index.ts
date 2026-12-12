import * as THREE from 'three';
import { getCharacter, getSkin, type CharacterId, type Skin } from '../../content/characters';
import type { Anchor, Built } from './parts';
import { buildPenguin } from './penguin';
import { buildBear } from './bear';
import { buildSnowman } from './snowman';
import { buildTrapper, TRAPPERS } from './trapper';
import { buildHat, buildNeck } from './wearables';

export interface Look {
  character: CharacterId;
  skin: string;
  hat: string;
  neck: string;
}

const BUILDERS: Record<CharacterId, (s: Skin) => Built> = {
  penguin: buildPenguin,
  bear: buildBear,
  snowman: buildSnowman,
  flint: (s) => buildTrapper(s, TRAPPERS.flint),
  pelt: (s) => buildTrapper(s, TRAPPERS.pelt),
  ridge: (s) => buildTrapper(s, TRAPPERS.ridge),
};

function attach(root: THREE.Group, item: THREE.Group | null, at: Anchor) {
  if (!item) return;
  item.position.set(...at.pos);
  item.scale.setScalar(at.w);
  root.add(item);
}

/** A complete character model wearing the given skin and cosmetics. */
export function buildCharacter(look: Look): THREE.Group {
  const skin = getSkin(getCharacter(look.character), look.skin);
  const built = BUILDERS[look.character](skin);
  attach(built.root, buildHat(look.hat), built.head);
  attach(built.root, buildNeck(look.neck), built.neck);
  return built.root;
}

/** Free a model's geometry. Materials are shared and stay alive. */
export function disposeCharacter(model: THREE.Object3D) {
  model.traverse((o) => {
    if (o instanceof THREE.Mesh) o.geometry.dispose();
  });
}
