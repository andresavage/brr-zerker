import * as THREE from 'three';
import { GEO, MAT, limb, pair, part, scarf } from './parts';

/** Small, round penguin: black back, white belly and face, orange beak and feet, little flippers. ~1.45 m tall. */
export function createPenguin(color: number): THREE.Group {
  const model = new THREE.Group();

  // Body and head, one rounded blob with the belly and face bulging out the front (-Z)
  part(model, GEO.sphere, MAT.black, [0, 0.62, 0.02], [0.44, 0.58, 0.42]);
  part(model, GEO.sphere, MAT.white, [0, 0.56, -0.1], [0.37, 0.48, 0.34]);
  part(model, GEO.sphere, MAT.black, [0, 1.17, 0], 0.29);
  part(model, GEO.sphere, MAT.white, [0, 1.13, -0.1], [0.22, 0.2, 0.21]);

  pair((side) => {
    // Eyes: white with a black pupil, set wide so they read from the side too
    part(model, GEO.ball, MAT.white, [0.1 * side, 1.23, -0.24], [0.065, 0.075, 0.04]);
    part(model, GEO.ball, MAT.coal, [0.1 * side, 1.23, -0.275], [0.035, 0.045, 0.02]);

    const flipper = limb(model, [0.4 * side, 0.92, 0.02], { axis: 'z', amount: 0.35 * side });
    part(flipper, GEO.sphere, MAT.black, [0.05 * side, -0.26, 0], [0.07, 0.3, 0.16], [0, 0, 0.32 * side]);

    const foot = limb(model, [0.16 * side, 0.22, -0.02], { axis: 'x', amount: 0.45 * side });
    part(foot, GEO.sphere, MAT.orange, [0.02 * side, -0.18, -0.12], [0.13, 0.05, 0.2], [0, -0.25 * side, 0]);
  });

  // Beak, pointing forward and slightly down
  part(model, GEO.cone, MAT.orange, [0, 1.11, -0.33], [0.08, 0.2, 0.06], [-Math.PI / 2 - 0.12, 0, 0]);

  // Little tail at the back
  part(model, GEO.cone, MAT.black, [0, 0.16, 0.38], [0.12, 0.2, 0.05], [Math.PI / 2 + 0.6, 0, 0]);

  scarf(model, color, 0.95, 0.3, 0.3);
  return model;
}
