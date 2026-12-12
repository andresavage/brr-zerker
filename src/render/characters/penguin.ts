import * as THREE from 'three';
import type { Skin } from '../../content/characters';
import { GEO, MAT, SHAPES, furRing, limb, pair, part, rig, rigScarf, sternEyes, tint, type Built } from './parts';

const LEATHER = '#4a3020';

/** Scrappy raider penguin: fur-pelt collar, snowball bandolier, swept-back crest plumes. ~1.45 m tall. */
export function createPenguin(color: number, s: Skin): Built {
  const model = new THREE.Group();
  const g = rig(model, 0.95);
  const body = tint(s.body);
  const accent = tint(s.accent);

  part(g, GEO.sphere, body, [0, 0.78, 0], [0.525, 0.75, 0.475]);
  part(g, GEO.sphere, tint(s.belly), [0, 0.7, 0.17], [0.4, 0.56, 0.3]);
  sternEyes(g, { y: 1.26, z: 0.42, spread: 0.14, r: 0.04, brow: body, whites: true });
  part(g, GEO.cone, accent, [0, 1.14, 0.52], [0.1, 0.3, 0.06], [Math.PI / 2, 0, 0]);

  pair((side) => {
    // Crest plumes swept back from the brows
    part(g, GEO.cone, accent, [side * 0.24, 1.38, 0.14], [0.045, 0.32, 0.045], [-1.15, 0, side * -0.55]);

    // Flippers held out, flapping as it runs
    const flipper = limb(g, [side * 0.48, 1.02, 0.02], { axis: 'z', amount: 0.35 * side });
    part(flipper, GEO.sphere, body, [side * 0.08, -0.24, 0], [0.068, 0.255, 0.145], [0, 0, side * 0.5]);

    const foot = limb(g, [side * 0.18, 0.22, 0], { axis: 'x', amount: 0.45 * side });
    part(foot, GEO.sphere, accent, [0, -0.17, 0.12], [0.16, 0.064, 0.256]);
  });

  // Bandolier across the chest with spare snowballs
  const sash = new THREE.Group();
  sash.position.set(0, 0.82, 0.01);
  sash.rotation.z = 0.55;
  sash.scale.set(1.04, 1, 0.94);
  g.add(sash);
  part(sash, SHAPES.strap, tint(LEATHER), [0, 0, 0], [0.5, 0.5, 0.5], [Math.PI / 2, 0, 0]);
  for (const t of [-0.45, 0, 0.45]) part(sash, GEO.ball, MAT.snow, [Math.sin(t) * 0.55, 0, Math.cos(t) * 0.55], 0.065);

  // Heavy fur pelt round the shoulders
  const fur = tint(s.fur);
  furRing(g, { y: 0.88, radius: 0.56, count: 14, size: 0.13, material: fur, seed: 11, squash: 0.8 });
  furRing(g, { y: 0.79, radius: 0.58, count: 12, size: 0.11, material: fur, seed: 12, squash: 0.8 });

  rigScarf(g, color, 0.98, 0.52, 0.47, 0.28);
  return { model, rig: g, head: { pos: [0, 1.5, 0], w: 0.66 }, chest: { pos: [0, 0.8, 0.08], w: 1.08 } };
}
