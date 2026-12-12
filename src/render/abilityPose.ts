// [abilityanim] Animation curves for the Penguin Belly Slide and the Bear Ground Slam: the pose other players
// see on the model, and the local camera moves. Pure, so they're unit tested.

/** How far the penguin flops forward onto its belly, in radians (about 80°). */
export const SLIDE_PITCH = (80 * Math.PI) / 180;
/** How fast the flop goes down and pops back up (exponential rate, per second). */
export const SLIDE_BLEND_RATE = 16;
/** The local camera's extra drop and roll at full slide, on top of the crouch. */
export const SLIDE_CAMERA = { drop: 0.32, roll: 0.07 };
/** Downward camera lurch when a Ground Slam starts: radians of pitch, seconds. */
export const SLAM_LURCH = { pitch: 0.16, drop: 0.25, time: 0.28 };

/** A pose for the rigged model. Angles are radians about the joints' x axes (the models face +z). */
export interface AbilityPose {
  /** Whole-model tip forward. */
  pitch: number;
  /** Whole-model roll (wobble). */
  roll: number;
  /** Arm swing: negative swings forward and up, positive swings back. */
  armX: number;
  /** Arms spread outward from the body (mirrored per side). */
  armSpread: number;
  /** Leg swing: negative tucks the legs forward, positive kicks them back. */
  legX: number;
  /** Model lift (m) and forward shift (m, along the facing), so the belly sits on the ground under the player. */
  lift: number;
  forward: number;
  /** Squash: 1 is normal; below 1 flattens and widens. */
  squash: number;
}

export const NEUTRAL_POSE: AbilityPose = { pitch: 0, roll: 0, armX: 0, armSpread: 0, legX: 0, lift: 0, forward: 0, squash: 1 };

/** Moves `current` toward `target` at `rate` per second, framerate independent. */
export function approach(current: number, target: number, rate: number, dt: number): number {
  return target + (current - target) * Math.exp(-rate * dt);
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/**
 * Penguin Belly Slide at `blend` (0 standing, 1 flat on the belly). `time` drives the wobble.
 * Flippers sweep back along the body, feet kick up behind, and the model rocks a little side to side.
 */
export function slidePose(blend: number, height: number, time: number): AbilityPose {
  const b = clamp01(blend);
  const pitch = SLIDE_PITCH * b;
  return {
    pitch,
    roll: Math.sin(time * 17) * 0.09 * b,
    armX: 0.55 * b,
    armSpread: 0.35 * b,
    legX: 0.75 * b,
    // Lying down about the feet would put the body ahead of the player: pull it back so the belly is
    // centred on the player, and raise it so the belly rests on the snow instead of sinking in.
    lift: 0.32 * Math.sin(pitch),
    forward: -(height / 2) * Math.sin(pitch) * 0.9,
    squash: 1,
  };
}

/** The Ground Slam as other players see it, from the network flag and the player's vertical speed. */
export type SlamPhase = 'none' | 'dive' | 'impact';

/** A slamming player still falling fast is diving; once the fall stops, it has landed. */
export function slamPhase(slamming: boolean, verticalSpeed: number): SlamPhase {
  if (!slamming) return 'none';
  return verticalSpeed < -4 ? 'dive' : 'impact';
}

/** How hard the slam is "in" at `t` seconds after landing: snaps to 1, holds, then eases back to 0 by `length`. */
export function impactCurve(t: number, length: number): number {
  if (t < 0 || t >= length) return 0;
  const hit = 0.06;
  const hold = 0.2;
  if (t < hit) return smooth(t / hit);
  if (t < hold) return 1;
  return 1 - smooth((t - hold) / (length - hold));
}

/**
 * Bear Ground Slam. Diving (`dive` 0..1 eases in): a tuck with both arms raised overhead.
 * Landing (`impact` from impactCurve): the arms hammer down in front, the body pitches into the ground and squashes.
 */
export function slamPose(dive: number, impact: number): AbilityPose {
  const d = clamp01(dive);
  const i = clamp01(impact);
  const raised = d * (1 - i);
  return {
    pitch: 0.3 * d + 0.42 * i,
    roll: 0,
    // Overhead is about -2.7 rad (swung forward and up); slammed down is about -0.45 (fists at the ground ahead)
    armX: -2.7 * raised - 0.45 * i,
    armSpread: 0.25 * raised + 0.15 * i,
    legX: -0.85 * d * (1 - i) - 0.3 * i,
    lift: 0,
    forward: 0,
    squash: 1 - 0.2 * i,
  };
}

/** Local first-person camera during a belly slide: extra drop below the crouch (m) and a slight roll (rad). */
export function slideCamera(blend: number): { drop: number; roll: number } {
  const b = clamp01(blend);
  return { drop: SLIDE_CAMERA.drop * b, roll: SLIDE_CAMERA.roll * b };
}

/** Local camera lurch `t` seconds after a Ground Slam starts: a quick dip down and back. 0..1. */
export function lurchCurve(t: number): number {
  if (t < 0 || t >= SLAM_LURCH.time) return 0;
  return Math.sin((Math.PI * t) / SLAM_LURCH.time);
}

/** Camera shake from a slam landing `distance` m away: strongest on top of it, gone beyond three radii. */
export function slamShake(distance: number, radius: number): number {
  return Math.max(0, 1 - distance / (radius * 3)) * 0.4;
}
