import * as THREE from 'three';
import { GEO, MAT, limb, pair, part, scarf } from './parts';

/** Classic three-ball snowman: coal eyes, smile and buttons, carrot nose, stick arms. ~1.8 m tall. */
export function createSnowman(color: number): THREE.Group {
  const model = new THREE.Group();

  part(model, GEO.sphere, MAT.snow, [0, 0.44, 0], [0.47, 0.45, 0.47]);
  part(model, GEO.sphere, MAT.snow, [0, 1.06, 0], 0.35);
  part(model, GEO.sphere, MAT.snow, [0, 1.55, 0], 0.26);

  // Carrot nose, pointing forward and a little down
  part(model, GEO.cone, MAT.carrot, [0, 1.54, -0.38], [0.065, 0.3, 0.065], [-Math.PI / 2 - 0.1, 0, 0]);

  // Coal buttons down the front
  for (const [y, z] of [
    [1.14, -0.33],
    [0.98, -0.34],
    [0.62, -0.42],
  ]) {
    part(model, GEO.ball, MAT.coal, [0, y, z], 0.045);
  }

  pair((side) => {
    part(model, GEO.ball, MAT.coal, [0.09 * side, 1.62, -0.225], 0.04);
    // Coal smile
    part(model, GEO.ball, MAT.coal, [0.045 * side, 1.44, -0.235], 0.022);
    part(model, GEO.ball, MAT.coal, [0.1 * side, 1.47, -0.22], 0.022);

    // Stick arms angled up and out, with a twig near the end
    const arm = limb(model, [0.3 * side, 1.12, 0], { axis: 'x', amount: 0.5 * side });
    const stick = new THREE.Group();
    stick.rotation.z = -1.0 * side;
    arm.add(stick);
    part(stick, GEO.cylinder, MAT.stick, [0, 0.3, 0], [0.025, 0.6, 0.025]);
    part(stick, GEO.cylinder, MAT.stick, [0.07 * side, 0.52, 0], [0.018, 0.2, 0.018], [0, 0, -0.7 * side]);
    part(stick, GEO.cylinder, MAT.stick, [-0.05 * side, 0.56, 0], [0.018, 0.16, 0.018], [0, 0, 0.6 * side]);
  });

  scarf(model, color, 1.33, 0.25, 0.32);
  return model;
}
