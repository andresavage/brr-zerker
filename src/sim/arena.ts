import RAPIER from '@dimforge/rapier3d-compat';
import { Euler, Quaternion, type Vector3 } from 'three';
import type { JumpPad, MapData } from '../content/maps/types';

const euler = new Euler();
const quaternion = new Quaternion();

/** The Rapier collision world for a map, plus lookups for its special zones. */
export class Arena {
  readonly world: RAPIER.World;
  readonly map: MapData;

  constructor(map: MapData) {
    this.map = map;
    // Nothing is a simulated rigid body; Rapier is only used for collision queries
    this.world = new RAPIER.World({ x: 0, y: 0, z: 0 });
    for (const block of map.blocks) {
      const [hx, hy, hz] = block.size.map((s) => s / 2);
      const desc = RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(...block.pos);
      if (block.rot) {
        quaternion.setFromEuler(euler.set(...block.rot));
        desc.setRotation({ x: quaternion.x, y: quaternion.y, z: quaternion.z, w: quaternion.w });
      }
      this.world.createCollider(desc);
    }
    for (const dome of map.domes) {
      this.world.createCollider(RAPIER.ColliderDesc.ball(dome.radius).setTranslation(...dome.pos));
    }
    this.step();
  }

  /** Refresh the broad phase so queries see colliders where they are now. Call once per tick. */
  step() {
    this.world.step();
  }

  isOnIce(feet: Vector3): boolean {
    return this.map.ice.some(
      ({ min, max }) => feet.x >= min[0] && feet.x <= max[0] && feet.z >= min[1] && feet.z <= max[1],
    );
  }

  jumpPadAt(feet: Vector3): JumpPad | undefined {
    return this.map.jumpPads.find(
      (pad) =>
        Math.hypot(feet.x - pad.pos[0], feet.z - pad.pos[2]) <= pad.radius && Math.abs(feet.y - pad.pos[1]) < 0.3,
    );
  }
}
