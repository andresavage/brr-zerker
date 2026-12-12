// [viewmodel] Animation curves for the first-person weapon and the weapon on other players. Pure, so unit tested.

import type { WeaponId } from '../content/pickups';

export interface RecoilProfile {
  /** Metres the weapon kicks back towards the camera at full recoil. */
  kick: number;
  /** Radians the muzzle tips up at full recoil. */
  rise: number;
  /** Random shake per frame at full recoil, metres (rapid-fire jitter). */
  jitter: number;
  /** How fast it settles back, 1/s. */
  recover: number;
}

/** Recoil per weapon: the Avalanche bucks, the Flurry buzzes. Throwables use the throw swing instead. */
export const RECOIL: Record<WeaponId, RecoilProfile> = {
  snowball: { kick: 0.03, rise: 0.05, jitter: 0, recover: 12 },
  slushgun: { kick: 0.09, rise: 0.24, jitter: 0, recover: 7 },
  flurry: { kick: 0.025, rise: 0.035, jitter: 0.008, recover: 24 },
  icicle: { kick: 0.08, rise: 0.14, jitter: 0, recover: 6 },
  avalanche: { kick: 0.18, rise: 0.42, jitter: 0.01, recover: 4 },
  snowbomb: { kick: 0.04, rise: 0.08, jitter: 0, recover: 10 },
};

/** Weapons thrown by hand: they get the wind-up and throw swing. */
export const isThrown = (id: WeaponId) => id === 'snowball' || id === 'snowbomb';

const smooth = (t: number) => {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
};

/** Time for the recoil to reach full strength after a shot, seconds. */
const RECOIL_ATTACK = 0.03;

/** Recoil strength 0..1, `t` seconds after a shot: snaps up, then settles back at `recover` per second. */
export function recoilCurve(t: number, recover: number): number {
  if (!(t >= 0)) return 0;
  if (t < RECOIL_ATTACK) return t / RECOIL_ATTACK;
  return Math.exp(-(t - RECOIL_ATTACK) * recover);
}

/** Weapon switch: lower the old weapon, then raise the new one. */
export const SWITCH_TIME = 0.25;

/** `lower` is 0 (in hand) to 1 (out of view); `showNew` says which weapon to draw. */
export function switchPose(t: number): { lower: number; showNew: boolean } {
  if (!(t >= 0) || t >= SWITCH_TIME) return { lower: 0, showNew: true };
  const half = SWITCH_TIME / 2;
  if (t < half) return { lower: smooth(t / half), showNew: false };
  return { lower: smooth(1 - (t - half) / half), showNew: true };
}

/** Snowball throw: wind back, swing forward (the ball leaves at release), a fresh ball comes back up. */
export const THROW_TIME = 0.34;
const WIND_UP = 0.08;
const RELEASE = 0.17;

/**
 * Arm pose `t` seconds into a throw. `reach` is -1 (wound back) to 1 (arm out in front), `lift` is up (+) or
 * down (-) as a fraction of the swing, and `ball` says whether a ball is in the hand.
 */
export function throwPose(t: number): { reach: number; lift: number; ball: boolean } {
  if (!(t >= 0) || t >= THROW_TIME) return { reach: 0, lift: 0, ball: true };
  if (t < WIND_UP) {
    const k = smooth(t / WIND_UP);
    return { reach: -k, lift: 0.6 * k, ball: true };
  }
  if (t < RELEASE) {
    const k = smooth((t - WIND_UP) / (RELEASE - WIND_UP));
    return { reach: -1 + 2 * k, lift: 0.6 - 1.4 * k, ball: k < 0.55 };
  }
  const k = smooth((t - RELEASE) / (THROW_TIME - RELEASE));
  return { reach: 1 - k, lift: -0.8 * (1 - k), ball: k > 0.3 };
}

/** Walk bob for the held weapon: a figure-eight, two dips per stride. `walk` is 0 (still) to 1 (full speed). */
export function walkBob(phase: number, walk: number): { x: number; y: number } {
  return { x: Math.cos(phase) * 0.014 * walk, y: -Math.abs(Math.sin(phase)) * 0.018 * walk };
}

/** Furthest the weapon trails behind fast mouse look, metres. */
export const MAX_SWAY = 0.035;

/**
 * Where the weapon trails to while turning, from the look speed in rad/s (yaw + = turning left, pitch + = up).
 * It lags behind the turn: turning left pushes it right, looking up pushes it down.
 */
export function swayTarget(yawRate: number, pitchRate: number): { x: number; y: number } {
  const clamp = (v: number) => Math.max(-MAX_SWAY, Math.min(MAX_SWAY, v));
  return { x: clamp(yawRate * 0.006), y: clamp(-pitchRate * 0.006) };
}

/** Shortest signed difference between two angles, for look speed across the ±π wrap. */
export function angleDelta(from: number, to: number): number {
  const d = (to - from) % (Math.PI * 2);
  return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d;
}

/** [melee] Mitten Smack: jab out fast, hold a beat, pull back while the weapon comes back up. */
export const MELEE_TIME = 0.34;
const JAB_OUT = 0.07;
const JAB_HOLD = 0.12;

/**
 * [melee] Pose `t` seconds into a smack. `jab` is 0 (fist out of view) to 1 (fully out at the crosshair);
 * `dip` is how far the held weapon is lowered aside, 0..1.
 */
export function meleePose(t: number): { jab: number; dip: number } {
  if (!(t >= 0) || t >= MELEE_TIME) return { jab: 0, dip: 0 };
  const dip = t < 0.05 ? smooth(t / 0.05) : t < 0.2 ? 1 : smooth(1 - (t - 0.2) / (MELEE_TIME - 0.2));
  if (t < JAB_OUT) return { jab: smooth(t / JAB_OUT), dip };
  if (t < JAB_HOLD) return { jab: 1, dip };
  return { jab: smooth(1 - (t - JAB_HOLD) / (MELEE_TIME - JAB_HOLD)), dip };
}
