export const TICK_RATE = 60;
export const TICK = 1 / TICK_RATE;

/** Movement tuning in meters and seconds. Starting values from docs/SPEC.md §4. */
export const MOVE = {
  runSpeed: 10,
  crouchSpeed: 4,
  groundAccel: 10,
  friction: 6,
  /** Below this speed friction acts as if moving this fast, so slow drift stops crisply (Quake's pm_stopspeed). */
  stopSpeed: 3,
  airAccel: 10,
  /** Target speed cap for air acceleration (Quake 1 / Half-Life style). This is what makes air strafing gain speed. */
  airSpeedCap: 1,
  gravity: 25,
  jumpSpeed: 8.5,
  dodgeSpeed: 15,
  dodgeUpSpeed: 4,
  dodgeCooldown: 0.35,
  /** How long after touching a wall an airborne dodge still counts as a wall dodge. */
  wallDodgeWindow: 0.15,
  slideMinSpeed: 8,
  slideTime: 0.6,
  slideFriction: 0.5,
  iceFriction: 0.3,
  iceAccel: 2,
} as const;

export const PLAYER = {
  radius: 0.4,
  height: 1.8,
  eyeHeight: 1.6,
  crouchEyeHeight: 1.0,
  /** How fast the eye moves between standing and crouched height, in m/s. */
  eyeSpeed: 6,
} as const;
