// Walk-cycle maths for other players' models. Pure, so it's unit tested.
//
// Phase runs 0 → 2π per stride (two footfalls). At phase 0 and π the legs pass each other
// under the body, which is when the hop is highest; at ±π/2 the legs are fully apart.

/** Meters covered per full cycle (two steps). Players run at up to 10 m/s, so keep it long. */
export const STRIDE = 2.6;
export const LEG_SWING = 0.7;
export const ARM_SWING = 0.55;
/** Arms sway out a little with the idle breathing. */
export const IDLE_ARM_SWAY = 0.06;

/** Advances the walk phase by the distance moved this frame, wrapped to [0, 2π). */
export function advancePhase(phase: number, distance: number, stride = STRIDE): number {
  const next = phase + (distance / stride) * Math.PI * 2;
  return ((next % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
}

/**
 * Forward/back swing for a limb, in radians about its joint's x axis.
 * Left and right legs alternate; each arm swings opposite the leg on its own side.
 * `walk` is 0 (standing) to 1 (full speed).
 */
export function limbSwing(kind: 'leg' | 'arm', side: number, phase: number, walk: number): number {
  const legSign = side > 0 ? 1 : -1;
  const swing = Math.sin(phase) * walk;
  return kind === 'leg' ? legSign * swing * LEG_SWING : -legSign * swing * ARM_SWING;
}

/** Splits a world-space horizontal velocity into the player's own forward and rightward speed at `yaw`. */
export function localVelocity(vx: number, vz: number, yaw: number) {
  // The game looks down -z at yaw 0: forward = (-sin yaw, -cos yaw), right = (cos yaw, -sin yaw)
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  return { forward: -vx * sin - vz * cos, right: vx * cos - vz * sin };
}
