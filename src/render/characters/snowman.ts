import * as THREE from 'three';
import type { Skin } from '../../content/characters';
import { GEO, LUMPS, furRing, limb, pair, part, rig, rigScarf, tint, type Built } from './parts';

const WOOD = '#4e3220';
const ICE = '#bfe3f7';

/** Packed-snow brute: chiselled snow, coal scowl, ice shards on its back, pelt over the shoulders. ~1.8 m tall. */
export function createSnowman(color: number, s: Skin): Built {
  const model = new THREE.Group();
  const g = rig(model, 0.82);
  const snow = tint(s.body);
  const coal = tint(s.belly);
  const wood = tint(WOOD);
  const ice = tint(ICE);

  part(g, LUMPS.snow[0], snow, [0, 0.58, 0], [0.6, 0.55, 0.6]);
  part(g, LUMPS.snow[1], snow, [0, 1.3, 0], 0.47);
  part(g, LUMPS.snow[2], snow, [0, 1.88, 0.02], 0.32);

  // Coal face: eyes, heavy brows, frown, carrot nose
  pair((side) => {
    part(g, LUMPS.coal, coal, [side * 0.11, 1.93, 0.3], 0.055);
    part(g, LUMPS.coal, coal, [side * 0.11, 2.02, 0.28], [0.11, 0.035, 0.045], [0, 0, side * 0.4]);
  });
  for (let i = -2; i <= 2; i++) {
    part(g, LUMPS.coal, coal, [i * 0.055, 1.74 - Math.abs(i) * 0.018, 0.3 - Math.abs(i) * 0.02], 0.025);
  }
  part(g, GEO.cone, tint(s.accent), [0, 1.86, 0.5], [0.065, 0.42, 0.065], [Math.PI / 2 + 0.1, 0, 0]);
  for (const [y, z] of [[1.42, 0.45], [1.2, 0.46], [0.78, 0.57], [0.52, 0.6]] as const) {
    part(g, LUMPS.coal, coal, [0, y, z], 0.045);
  }

  // Thick branch arms with twigs
  pair((side) => {
    const arm = limb(g, [side * 0.42, 1.38, 0.05], { axis: 'x', amount: 0.5 * side });
    const stick = new THREE.Group();
    stick.rotation.z = side * -0.9;
    arm.add(stick);
    part(stick, GEO.cylinder, wood, [0, 0.4, 0], [0.05, 0.8, 0.05]);
    part(stick, GEO.cylinder, wood, [side * -0.07, 0.62, 0], [0.022, 0.25, 0.022], [0, 0, side * 0.7]);
    part(stick, GEO.cylinder, wood, [side * 0.06, 0.78, 0], [0.022, 0.22, 0.022], [0, 0, side * -0.6]);
  });

  // Ice shards jutting from the back and shoulders
  const shards: [number, number, number, number, number][] = [
    [-0.32, 1.62, -0.22, -0.5, 0.5],
    [0.3, 1.6, -0.24, -0.5, -0.5],
    [0, 1.55, -0.38, -0.8, 0],
    [-0.15, 1.3, -0.44, -1.1, 0.2],
    [0.18, 1.25, -0.44, -1.1, -0.2],
  ];
  for (const [x, y, z, rx, rz] of shards) part(g, GEO.cone, ice, [x, y, z], [0.07, 0.42, 0.07], [rx, 0, rz]);

  furRing(g, { y: 1.5, radius: 0.46, count: 13, size: 0.16, material: tint(s.fur), seed: 31, squash: 0.8 });

  rigScarf(g, color, 1.64, 0.35, 0.35, 0.34);
  return { model, rig: g, head: { pos: [0, 2.16, 0.02], w: 0.62 }, chest: { pos: [0, 1.48, 0.06], w: 0.98 } };
}
