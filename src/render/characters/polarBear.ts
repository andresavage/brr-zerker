import * as THREE from 'three';
import type { Skin } from '../../content/characters';
import { GEO, LUMPS, MAT, SHAPES, furRing, limb, pair, part, rig, rigScarf, sternEyes, tint, type Built } from './parts';

const ICE = '#cfe9f7';

/** Hulking polar bear warrior: wolf-pelt mantle and cape, ice pauldron, a scar. ~1.85 m tall. */
export function createPolarBear(color: number, s: Skin): Built {
  const model = new THREE.Group();
  const g = rig(model, 0.85);
  const body = tint(s.body);
  const belly = tint(s.belly);
  const fur = tint(s.fur);
  const ice = tint(ICE);

  part(g, GEO.sphere, body, [0, 1.05, 0], [0.7, 0.735, 0.595]);
  part(g, GEO.sphere, belly, [0, 0.98, 0.25], [0.52, 0.546, 0.364]);
  part(g, SHAPES.strap, tint(s.accent), [0, 0.72, 0.02], [0.64, 0.55, 0.64], [Math.PI / 2, 0, 0]);

  // Head, low-slung and forward
  part(g, GEO.sphere, body, [0, 1.86, 0.14], [0.36, 0.33, 0.34]);
  part(g, GEO.sphere, belly, [0, 1.78, 0.43], [0.18, 0.136, 0.187]);
  part(g, GEO.ball, MAT.black, [0, 1.84, 0.61], [0.084, 0.056, 0.07]);
  sternEyes(g, { y: 1.95, z: 0.43, spread: 0.14, r: 0.042, brow: tint(s.accent) });
  part(g, GEO.box, tint('#b8807a'), [-0.14, 1.95, 0.46], [0.03, 0.24, 0.02], [0, 0, -0.45]);

  pair((side) => {
    part(g, GEO.sphere, body, [side * 0.26, 2.1, 0.06], 0.11);
    part(g, GEO.sphere, belly, [side * 0.26, 2.1, 0.14], 0.06);

    // Big arms and fists
    const arm = limb(g, [side * 0.7, 1.4, 0.04], { axis: 'x', amount: -0.45 * side });
    part(arm, GEO.sphere, body, [side * 0.1, -0.36, 0.04], [0.2, 0.42, 0.2], [0.15, 0, side * 0.28]);
    part(arm, GEO.sphere, body, [side * 0.22, -0.8, 0.1], 0.23);

    const leg = limb(g, [side * 0.3, 0.55, 0], { axis: 'x', amount: 0.5 * side });
    part(leg, GEO.sphere, body, [0, -0.2, 0], [0.21, 0.33, 0.21]);
    part(leg, GEO.sphere, body, [0, -0.44, 0.1], [0.21, 0.115, 0.28]);
  });

  // Ice pauldron with spikes on one shoulder
  part(g, LUMPS.snow[0], ice, [0.66, 1.5, 0], [0.3, 0.15, 0.3], [0, 0, -0.45]);
  for (const [x, y, rz] of [[0.78, 1.7, -0.6], [0.6, 1.74, -0.2], [0.9, 1.58, -1.0]] as const) {
    part(g, GEO.cone, ice, [x, y, 0], [0.06, 0.3, 0.06], [0, 0, rz]);
  }

  // Pelt mantle over the shoulders, cape down the back, shaggy hem
  furRing(g, { y: 1.5, radius: 0.64, count: 16, size: 0.19, material: fur, seed: 21, squash: 0.8 });
  furRing(g, { y: 1.38, radius: 0.72, count: 14, size: 0.17, material: fur, seed: 22, squash: 0.8 });
  part(g, SHAPES.cape, tint(s.fur, true), [0, 0.98, -0.06], [0.68, 0.95, 0.68]);
  furRing(g, { y: 0.52, radius: 0.84, count: 9, size: 0.13, material: fur, seed: 23, arc: 0.48 });

  rigScarf(g, color, 1.64, 0.46, 0.42, 0.34);
  return { model, rig: g, head: { pos: [0, 2.16, 0.12], w: 0.68 }, chest: { pos: [0, 1.38, 0.12], w: 1.15 } };
}
