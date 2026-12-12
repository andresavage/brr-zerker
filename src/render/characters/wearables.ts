import * as THREE from 'three';
import { GEO, LUMPS, SHAPES, furRing, pair, part, tint } from './parts';

// Hats and chest items, drawn in the rig frame (front is +Z) for a head or chest 1 unit wide.
// Hats: origin = top of the head. Chest items: origin = neckline centre.
// index.ts places and scales them on each character.

const UPRIGHT: [number, number, number] = [Math.PI / 2, 0, 0];

export function createHat(id: string): THREE.Group | null {
  const g = new THREE.Group();
  switch (id) {
    case 'beanie':
      part(g, SHAPES.dome, tint('#6e2622'), [0, -0.16, 0], [0.54, 0.57, 0.54]);
      part(g, GEO.cylinder, tint('#561c19'), [0, -0.14, 0], [0.56, 0.2, 0.56]);
      part(g, LUMPS.fur[2], tint('#e6dfd2'), [0, 0.42, 0], 0.16);
      break;
    case 'ushanka': {
      const fur = tint('#9a7d5e');
      part(g, SHAPES.dome, tint('#3e2c20'), [0, -0.14, 0], [0.55, 0.47, 0.55]);
      furRing(g, { y: -0.12, radius: 0.55, count: 14, size: 0.16, material: fur, seed: 82, squash: 0.8 });
      pair((side) => part(g, LUMPS.fur[3], fur, [side * 0.55, -0.38, -0.02], [0.11, 0.28, 0.22]));
      break;
    }
    case 'goggles':
      part(g, SHAPES.strap, tint('#2a2522'), [0, -0.18, 0], [0.53, 0.53, 0.53], UPRIGHT);
      pair((side) => {
        part(g, GEO.cylinder, tint('#e2a33a'), [side * 0.17, -0.12, 0.5], [0.15, 0.1, 0.15], [Math.PI / 2 - 0.3, 0, 0]);
        part(g, SHAPES.strap, tint('#5a5f66'), [side * 0.17, -0.12, 0.53], 0.16, [-0.3, 0, 0]);
      });
      break;
    case 'viking': {
      const horn = tint('#ece0c2');
      part(g, SHAPES.dome, tint('#8b959d'), [0, -0.16, 0], 0.56);
      part(g, GEO.cylinder, tint('#b0842c'), [0, -0.12, 0], [0.58, 0.14, 0.58]);
      pair((side) => {
        part(g, GEO.cone, horn, [side * 0.62, 0.08, 0], [0.12, 0.5, 0.12], [0, 0, side * -1.05]);
        part(g, GEO.cone, horn, [side * 0.86, 0.38, 0], [0.07, 0.32, 0.07], [0, 0, side * -0.35]);
      });
      break;
    }
    default:
      return null;
  }
  return g;
}

export function createChestItem(id: string): THREE.Group | null {
  const g = new THREE.Group();
  // Hangs lower at the front than the back
  const drape = new THREE.Group();
  drape.rotation.x = -0.45;
  g.add(drape);
  switch (id) {
    case 'teeth':
      part(drape, SHAPES.strap, tint('#3a2a1e'), [0, 0, 0], [0.5, 0.5, 0.3], UPRIGHT);
      for (const a of [-0.5, -0.25, 0, 0.25, 0.5]) {
        part(drape, GEO.cone, tint('#eee3c8'), [Math.sin(a) * 0.52, -0.08, Math.cos(a) * 0.52], [0.045, 0.18, 0.045], [Math.PI, 0, 0]);
      }
      break;
    case 'chain': {
      const gold = tint('#d4a734');
      part(drape, SHAPES.strap, gold, [0, 0, 0], [0.48, 0.48, 0.6], UPRIGHT);
      part(g, GEO.cylinder, gold, [0, -0.3, 0.5], [0.12, 0.04, 0.12], [Math.PI / 2 + 0.4, 0, 0]);
      break;
    }
    default:
      return null;
  }
  return g;
}
