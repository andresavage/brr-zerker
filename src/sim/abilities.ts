// Active character abilities (SPEC §6), used with the ability key (E / touch button).
import type { Vector3 } from 'three';

export type AbilityKind = 'slide' | 'slam';

export const ABILITY = {
  /** Penguin Belly Slide: a fast, low-friction slide on the belly. Can throw while sliding. */
  slide: { name: 'Belly Slide', cooldown: 6, time: 0.9, speed: 15, friction: 0.15 },
  /** Polar Bear Ground Slam: used in the air, slams down and hits everyone near the landing point. */
  slam: { name: 'Ground Slam', cooldown: 10, speed: 28, radius: 4.5, damage: 30, push: 14, impactTime: 0.45 }, // [abilityanim] push (m/s), impactTime (s the landing pose is shown)
} as const;

export function abilityFor(characterId: string): AbilityKind | null {
  if (characterId === 'penguin') return 'slide';
  if (characterId === 'bear') return 'slam';
  return null;
}

/** Push direction for a slam landing at `center` hitting a player at `target` (both feet positions), or null if out of range. */
export function slamHit(center: Vector3, target: Vector3): [number, number, number] | null {
  const dx = target.x - center.x;
  const dz = target.z - center.z;
  const dy = target.y - center.y;
  if (dx * dx + dy * dy + dz * dz > ABILITY.slam.radius ** 2) return null;
  const length = Math.hypot(dx, dz);
  // Someone standing right on the landing point gets pushed along any direction
  return length > 0.01 ? [dx / length, 0, dz / length] : [1, 0, 0];
}
