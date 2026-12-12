import RAPIER from '@dimforge/rapier3d-compat';
import { Vector3 } from 'three';
import type { Arena } from './arena';

const SPEED = 30;
const GRAVITY = 12;
const MAX_AGE = 4;

export interface Snowball {
  position: Vector3;
  velocity: Vector3;
  age: number;
  /** The thrower's collider, which the ball ignores. Null if the thrower already left. */
  owner: RAPIER.Collider | null;
  /** Thrown by the local player. Only the thrower's own simulation decides hits. */
  mine: boolean;
}

const direction = new Vector3();
/** [fx] Impact point and surface normal handed to onHit. Reused every hit, so copy them if you keep them. */
const hitPoint = new Vector3();
const hitNormal = new Vector3();

/** Snowballs in flight. Each tick casts a ray along the path travelled, so fast balls can't tunnel through walls. */
export class Snowballs {
  readonly active: Snowball[] = [];
  private readonly arena: Arena;
  private readonly ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 });

  constructor(arena: Arena) {
    this.arena = arena;
  }

  throw(origin: Vector3, aim: Vector3, owner: RAPIER.Collider | null, mine: boolean) {
    this.active.push({
      position: origin.clone(),
      velocity: aim.clone().normalize().multiplyScalar(SPEED),
      age: 0,
      owner,
      mine,
    });
  }

  tick(dt: number, onHit?: (ball: Snowball, collider: RAPIER.Collider, point: Vector3, normal: Vector3) => void) {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const ball = this.active[i];
      ball.velocity.y -= GRAVITY * dt;
      ball.age += dt;
      const distance = ball.velocity.length() * dt;
      direction.copy(ball.velocity).normalize();
      this.ray.origin = ball.position;
      this.ray.dir = direction;
      const hit = this.arena.world.castRayAndGetNormal(
        this.ray,
        distance,
        true,
        undefined,
        undefined,
        ball.owner ?? undefined,
      );
      if (hit) {
        // [fx] where it hit and which way the surface faces, for splats
        hitPoint.copy(ball.position).addScaledVector(direction, hit.timeOfImpact);
        hitNormal.set(hit.normal.x, hit.normal.y, hit.normal.z);
        if (hitNormal.lengthSq() < 0.5) hitNormal.copy(direction).negate();
        onHit?.(ball, hit.collider, hitPoint, hitNormal);
      }
      if (hit || ball.age > MAX_AGE) {
        this.active.splice(i, 1);
        continue;
      }
      ball.position.addScaledVector(direction, distance);
    }
  }
}
