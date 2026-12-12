// Pure helpers for positional sound and footsteps. No Web Audio here, so they're unit-tested.

/** Full volume inside this distance, in meters. */
export const NEAR_DISTANCE = 2;
/** Silent from this distance on. */
export const FAR_DISTANCE = 45;
/** Meters walked per footstep. */
export const STRIDE = 2;
/** Slower than this (m/s) counts as standing still. */
export const MIN_STEP_SPEED = 1.5;
/** Landings slower than this (m/s) make no sound; LOUD_LANDING and up are full volume. */
export const SOFT_LANDING = 4;
export const LOUD_LANDING = 22;

/**
 * Volume for a sound this far from the listener: 1 up close, inverse-distance rolloff after that,
 * faded to exactly 0 at FAR_DISTANCE so distant sounds can be skipped entirely.
 */
export function distanceGain(distance: number, near = NEAR_DISTANCE, far = FAR_DISTANCE): number {
  if (!(distance > near)) return 1;
  if (distance >= far) return 0;
  const rolloff = near / distance;
  const fade = 1 - (distance - near) / (far - near);
  return rolloff * fade;
}

/**
 * Left/right pan (-1..1) for a sound at offset (dx, dz) from a listener facing `yaw`
 * (yaw 0 faces -Z, as the camera does). Never fully one-sided, which sounds unnatural on headphones.
 */
export function stereoPan(dx: number, dz: number, yaw: number, width = 0.8): number {
  const length = Math.hypot(dx, dz);
  if (length < 1e-3) return 0;
  // The camera's right vector for this yaw is (cos yaw, 0, -sin yaw)
  const right = (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / length;
  return Math.max(-1, Math.min(1, right)) * width;
}

/** Volume (0..1) of a landing at this downward speed in m/s. */
export function landingGain(impactSpeed: number): number {
  if (impactSpeed <= SOFT_LANDING) return 0;
  return Math.min(1, (impactSpeed - SOFT_LANDING) / (LOUD_LANDING - SOFT_LANDING));
}

/** Counts distance walked on the ground and says when the next footstep falls. */
export class FootstepCadence {
  private walked = STRIDE / 2;

  /**
   * Feed one tick of movement. Returns true when a step lands. Leaving the ground or stopping resets the
   * stride, so the first step after landing comes half a stride later instead of on top of the landing sound.
   */
  update(distance: number, dt: number, grounded: boolean): boolean {
    if (!grounded || dt <= 0 || distance / dt < MIN_STEP_SPEED) {
      this.walked = STRIDE / 2;
      return false;
    }
    this.walked += distance;
    if (this.walked < STRIDE) return false;
    this.walked %= STRIDE;
    return true;
  }
}

/** Mute flag in localStorage. Storage can throw (private windows, blocked site data), so failures are ignored. */
export const MUTED_KEY = 'brr.muted';
export const VOLUME_KEY = 'brr.volume';

export function readSetting(storage: () => Storage, key: string): string | null {
  try {
    return storage().getItem(key);
  } catch {
    return null;
  }
}

export function writeSetting(storage: () => Storage, key: string, value: string) {
  try {
    storage().setItem(key, value);
  } catch {
    // Not remembered; still applies for this visit
  }
}
