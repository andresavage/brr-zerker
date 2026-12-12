// [melee] Mitten Smack: a quick shove with a snow-packed mitten (Q / middle mouse / the Smack button).
// Works with any weapon in hand and uses no ammo. The attacker decides hits, like throws. Pure, so unit tested.
import { PLAYER } from './constants';

export const MELEE = {
  name: 'Mitten Smack',
  /** Reach from the eye to the target's surface, metres. */
  range: 2.3,
  /** Full cone angle in front of the eye, degrees. */
  cone: 70,
  /** Before Snowpack and Brr-zerk, which scale it like a throw. */
  damage: 25,
  /** Outward shove, m/s. The victim's hit handler adds lift from it (0.6 × push above 10 m/s). */
  knockback: 12,
  /** Seconds between smacks. */
  cooldown: 0.6,
  /** A press this close to the end of the cooldown still goes off when it ends, seconds. */
  buffer: 0.15,
  /** How long other players see the jab (state flag bit 12), seconds. */
  showTime: 0.25,
} as const;

interface V3 {
  x: number;
  y: number;
  z: number;
}

/** Heights up a standing target, from the feet, that a smack can land on: legs, chest, head. */
const AIM_HEIGHTS = [0.35, 0.9, 1.45] as const;

export interface MeleeCandidate {
  /** Point on the target's axis to check line of sight to. */
  point: [number, number, number];
  /** Angle off the look direction, radians. */
  angle: number;
  /** Eye to the target's surface, metres. */
  distance: number;
}

/**
 * Points on a target (feet at `feet`) that a smack from `eye` looking along `forward` (unit) can reach: within
 * MELEE.range of the eye (to the body's surface) and inside the cone. Best first (smallest angle). Empty = miss.
 */
export function meleeCandidates(eye: V3, forward: V3, feet: V3, height: number = PLAYER.height): MeleeCandidate[] {
  const half = ((MELEE.cone / 2) * Math.PI) / 180;
  const scale = height / PLAYER.height;
  const out: MeleeCandidate[] = [];
  for (const h of AIM_HEIGHTS) {
    const px = feet.x;
    const py = feet.y + h * scale;
    const pz = feet.z;
    const dx = px - eye.x;
    const dy = py - eye.y;
    const dz = pz - eye.z;
    const length = Math.hypot(dx, dy, dz);
    const distance = Math.max(0, length - PLAYER.radius);
    if (distance > MELEE.range) continue;
    // Standing inside them counts as dead ahead
    const angle = length < 1e-6 ? 0 : Math.acos(Math.max(-1, Math.min(1, (dx * forward.x + dy * forward.y + dz * forward.z) / length)));
    // Up close the body fills more of the view: allow its radius on top of the cone
    const slack = length > PLAYER.radius ? Math.asin(PLAYER.radius / length) : Math.PI / 2;
    if (angle > half + slack * 0.5) continue;
    out.push({ point: [px, py, pz], angle, distance });
  }
  return out.sort((a, b) => a.angle - b.angle);
}

/** Shove direction: horizontally away from the attacker; along their look if standing on top of each other. */
export function meleePush(from: V3, to: V3, forward: V3): [number, number, number] {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const length = Math.hypot(dx, dz);
  if (length > 0.05) return [dx / length, 0, dz / length];
  const f = Math.hypot(forward.x, forward.z) || 1;
  return [forward.x / f, 0, forward.z / f];
}

/** Cooldown, a short press buffer, and how long the swing is shown to others. */
export class MeleeTimer {
  /** Seconds until the next smack is allowed. */
  cooldown = 0;
  /** Seconds left of the swing flag others see. */
  shown = 0;
  private buffered = 0;

  get ready() {
    return this.cooldown <= 0;
  }

  get swinging() {
    return this.shown > 0;
  }

  /** 0 just after a smack to 1 when ready again, for a cooldown indicator. */
  get fraction() {
    return 1 - this.cooldown / MELEE.cooldown;
  }

  /**
   * One tick. `pressed`: melee pressed this tick. `allowed`: not frozen, not held by the match.
   * Returns true when a smack goes off this tick.
   */
  update(dt: number, pressed: boolean, allowed: boolean): boolean {
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.shown = Math.max(0, this.shown - dt);
    this.buffered = Math.max(0, this.buffered - dt);
    if (!allowed) {
      this.buffered = 0;
      return false;
    }
    if (pressed && this.cooldown <= MELEE.buffer) this.buffered = MELEE.buffer;
    if (this.buffered <= 0 || this.cooldown > 0) return false;
    this.buffered = 0;
    this.cooldown = MELEE.cooldown;
    this.shown = MELEE.showTime;
    return true;
  }

  reset() {
    this.cooldown = this.shown = this.buffered = 0;
  }
}
