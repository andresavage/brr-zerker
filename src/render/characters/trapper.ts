import * as THREE from 'three';
import type { Skin } from '../../content/characters';
import { GEO, LUMPS, SHAPES, furRing, limb, pair, part, rig, rigScarf, sternEyes, tint, type Built } from './parts';

/** What makes each fur trapper look different. */
export interface TrapperLook {
  tone: string; // skin
  hair: string;
  cut: 'buzz' | 'swept' | 'bun';
  beard: 'full' | 'goatee' | 'short';
  shades?: boolean;
  bulk: number; // 1 = average build
}

export const TRAPPERS = {
  flint: { tone: '#8a5a3c', hair: '#17110d', cut: 'buzz', beard: 'full', shades: true, bulk: 1.12 },
  pelt: { tone: '#c48d68', hair: '#2a1c12', cut: 'swept', beard: 'goatee', bulk: 1 },
  ridge: { tone: '#5c3a26', hair: '#100b08', cut: 'bun', beard: 'short', bulk: 0.94 },
} satisfies Record<string, TrapperLook>;

/** Fur trapper in a long fur coat with a huge collar, fur cuffs and hem. ~1.85 m tall. */
export function createTrapper(color: number, s: Skin, look: TrapperLook): Built {
  const model = new THREE.Group();
  const g = rig(model, 0.88);
  const coat = tint(s.body);
  const fur = tint(s.fur);
  const skin = tint(look.tone);
  const hair = tint(look.hair);
  const b = look.bulk;

  pair((side) => {
    const leg = limb(g, [side * 0.19, 0.68, 0], { axis: 'x', amount: 0.5 * side });
    part(leg, GEO.sphere, tint('#2c313b'), [0, -0.22, 0], [0.13, 0.3, 0.13]);
    part(leg, GEO.box, tint(s.accent), [0, -0.57, 0.05], [0.26, 0.22, 0.42]);

    // Coat sleeves, fur cuffs, bare hands
    const arm = limb(g, [side * 0.5 * b, 1.5, 0.02], { axis: 'x', amount: -0.45 * side });
    part(arm, GEO.sphere, coat, [side * 0.06, -0.3, 0], [0.15 * b, 0.4, 0.15 * b], [0, 0, side * 0.2]);
    part(arm, LUMPS.fur[side > 0 ? 0 : 1], fur, [side * 0.12, -0.63, 0.03], [0.2, 0.11, 0.2]);
    part(arm, GEO.ball, skin, [side * 0.14, -0.74, 0.04], 0.1);

    part(g, GEO.ball, skin, [side * 0.24, 1.86, 0.01], 0.055);
  });

  // Long coat flaring to the knees, shirt showing down the front
  part(g, SHAPES.coat, coat, [0, 1.02, 0], [0.62 * b, 1.15, 0.62 * b]);
  part(g, GEO.box, tint(s.belly), [0, 1.22, 0.47 * b], [0.2, 0.7, 0.04], [-0.17, 0, 0]);
  furRing(g, { y: 0.48, radius: 0.62 * b, count: 18, size: 0.12, material: fur, seed: 51, squash: 0.85 });
  pair((side) => {
    for (let y = 0.6; y < 1.45; y += 0.14) {
      const r = (0.62 - ((y - 0.45) / 1.15) * 0.2) * b;
      part(g, LUMPS.fur[Math.round(y * 10) % 5], fur, [side * 0.14, y, r * 0.96], 0.085);
    }
  });

  // The collar: two big layers of fur up to the jaw
  furRing(g, { y: 1.5, radius: 0.4 * b, count: 16, size: 0.17, material: fur, seed: 52, squash: 0.8 });
  furRing(g, { y: 1.38, radius: 0.52 * b, count: 18, size: 0.18, material: fur, seed: 53, squash: 0.85 });

  // Head and face
  part(g, GEO.sphere, skin, [0, 1.86, 0.03], [0.24, 0.265, 0.25]);
  part(g, GEO.ball, skin, [0, 1.84, 0.27], [0.05, 0.055, 0.05]);
  sternEyes(g, { y: 1.9, z: 0.24, spread: 0.09, r: 0.028, brow: hair });
  if (look.shades) part(g, GEO.box, tint('#0b0b0d'), [0, 1.9, 0.265], [0.4, 0.075, 0.04]);

  part(g, SHAPES.dome, hair, [0, 1.88, 0.01], 0.262, [-0.2, 0, 0]);
  if (look.cut === 'swept') part(g, LUMPS.snow[0], hair, [0, 2.1, 0.12], [0.18, 0.08, 0.13]);
  if (look.cut === 'bun') part(g, LUMPS.snow[1], hair, [0, 2.04, -0.22], 0.1);
  if (look.beard === 'full') part(g, LUMPS.snow[2], hair, [0, 1.72, 0.12], [0.23, 0.19, 0.17]);
  if (look.beard === 'short') part(g, LUMPS.snow[2], hair, [0, 1.74, 0.1], [0.2, 0.11, 0.15]);
  if (look.beard === 'goatee') part(g, LUMPS.snow[0], hair, [0, 1.68, 0.22], [0.07, 0.1, 0.056]);

  // Player-colour scarf at the throat, just above the collar
  rigScarf(g, color, 1.6, 0.37, 0.35, 0.42);
  return {
    model,
    rig: g,
    head: { pos: [0, 2.12, 0.03], w: 0.56 },
    chest: { pos: [0, 1.24, 0.14], w: 0.86 * b },
  };
}
