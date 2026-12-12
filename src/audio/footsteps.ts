import { FootstepCadence } from './math';
import type { Point, Sfx } from './sfx';

/** A remote player moving further than this in one tick teleported (respawn), so it isn't a step. */
const TELEPORT_DISTANCE = 2;
/** Remote players don't send a grounded flag; rising or falling faster than this (m/s) counts as airborne. */
const AIRBORNE_SPEED = 1.5;

interface Tracked {
  cadence: FootstepCadence;
  x: number;
  y: number;
  z: number;
  seen: number;
}

/** Footstep sounds: ours from the player's grounded state, other players' guessed from their movement. */
export class Footsteps {
  private readonly sfx: Sfx;
  private readonly local = new FootstepCadence();
  private readonly remotes = new Map<string, Tracked>();
  private generation = 0;

  constructor(sfx: Sfx) {
    this.sfx = sfx;
  }

  /** Call once per tick after the local player moved. */
  tickLocal(velocity: Point, grounded: boolean, onIce: boolean, dt: number) {
    const distance = Math.hypot(velocity.x, velocity.z) * dt;
    if (this.local.update(distance, dt, grounded)) this.sfx.footstep(undefined, onIce);
  }

  /** Call once per tick with every remote player's current (feet) position. */
  tickRemotes(players: Iterable<{ remote: { id: string; position: Point; visible: boolean } }>, dt: number) {
    const generation = ++this.generation;
    for (const { remote } of players) {
      if (!remote.visible) continue;
      const { x, y, z } = remote.position;
      const tracked = this.remotes.get(remote.id);
      if (!tracked) {
        this.remotes.set(remote.id, { cadence: new FootstepCadence(), x, y, z, seen: generation });
        continue;
      }
      const distance = Math.hypot(x - tracked.x, z - tracked.z);
      const grounded = Math.abs(y - tracked.y) / dt < AIRBORNE_SPEED && distance < TELEPORT_DISTANCE;
      if (tracked.cadence.update(distance, dt, grounded)) this.sfx.footstep(remote.position);
      tracked.x = x;
      tracked.y = y;
      tracked.z = z;
      tracked.seen = generation;
    }
    // Forget players who left
    for (const [id, tracked] of this.remotes) if (tracked.seen !== generation) this.remotes.delete(id);
  }
}
