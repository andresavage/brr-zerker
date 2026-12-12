import * as THREE from 'three';
import { GEO, MAT, limb, pair, part, scarf } from './parts';

/** Big, chunky polar bear standing upright: cream fur, black nose and eyes, round ears. ~1.85 m tall. */
export function createPolarBear(color: number): THREE.Group {
  const model = new THREE.Group();

  // Barrel body with a lighter belly
  part(model, GEO.sphere, MAT.fur, [0, 0.9, 0.02], [0.5, 0.56, 0.44]);
  part(model, GEO.sphere, MAT.furLight, [0, 0.82, -0.12], [0.38, 0.42, 0.34]);

  // Head, muzzle, nose and eyes
  part(model, GEO.sphere, MAT.fur, [0, 1.57, -0.02], [0.3, 0.28, 0.29]);
  part(model, GEO.sphere, MAT.furLight, [0, 1.5, -0.27], [0.15, 0.12, 0.18]);
  part(model, GEO.sphere, MAT.black, [0, 1.54, -0.43], [0.065, 0.05, 0.045]);

  pair((side) => {
    part(model, GEO.ball, MAT.black, [0.115 * side, 1.65, -0.262], [0.04, 0.045, 0.03]);
    part(model, GEO.ball, MAT.white, [0.125 * side, 1.665, -0.285], 0.012);

    // Round ears with a darker inside
    part(model, GEO.sphere, MAT.fur, [0.2 * side, 1.78, 0], [0.09, 0.09, 0.06]);
    part(model, GEO.sphere, MAT.furShade, [0.2 * side, 1.77, -0.035], [0.055, 0.055, 0.03]);

    // Thick arms hanging from the shoulders, with paws
    const arm = limb(model, [0.44 * side, 1.25, 0], { axis: 'x', amount: -0.45 * side });
    part(arm, GEO.sphere, MAT.fur, [0.06 * side, -0.25, -0.02], [0.14, 0.32, 0.15], [0, 0, 0.18 * side]);
    part(arm, GEO.sphere, MAT.furShade, [0.12 * side, -0.53, -0.06], [0.11, 0.08, 0.11]);

    // Stubby legs with big flat feet
    const leg = limb(model, [0.22 * side, 0.45, 0.02], { axis: 'x', amount: 0.5 * side });
    part(leg, GEO.sphere, MAT.fur, [0, -0.2, 0], [0.17, 0.26, 0.18]);
    part(leg, GEO.sphere, MAT.fur, [0, -0.39, -0.08], [0.16, 0.07, 0.24]);
  });

  // Stubby tail
  part(model, GEO.ball, MAT.fur, [0, 0.62, 0.45], 0.08);

  scarf(model, color, 1.37, 0.31, 0.32);
  return model;
}
