import * as THREE from 'three';
import type { Snowball } from '../sim/snowballs';

const MAX_SNOWBALLS = 256;
const RADIUS = 0.15;

/** Draws every snowball in one instanced draw call. */
export class SnowballView {
  private readonly mesh: THREE.InstancedMesh;
  private readonly matrix = new THREE.Matrix4();

  constructor(scene: THREE.Scene) {
    this.mesh = new THREE.InstancedMesh(
      new THREE.SphereGeometry(RADIUS, 12, 8),
      new THREE.MeshLambertMaterial({ color: 0xffffff }),
      MAX_SNOWBALLS,
    );
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    scene.add(this.mesh);
  }

  /** `ahead` extrapolates positions by that many seconds, to smooth motion between simulation ticks. */
  sync(snowballs: readonly Snowball[], ahead: number) {
    const count = Math.min(snowballs.length, MAX_SNOWBALLS);
    for (let i = 0; i < count; i++) {
      const { position, velocity } = snowballs[i];
      this.matrix.makeTranslation(
        position.x + velocity.x * ahead,
        position.y + velocity.y * ahead,
        position.z + velocity.z * ahead,
      );
      this.mesh.setMatrixAt(i, this.matrix);
    }
    this.mesh.count = count;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
