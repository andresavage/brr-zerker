/** Pure math behind the touch controls, kept free of the DOM so it can be unit tested. */

export interface Axes {
  x: number;
  z: number;
}

/** Fraction of the stick's travel that reads as zero, so a resting thumb doesn't drift. */
export const STICK_DEAD_ZONE = 0.15;
/** Stick deflection below which a dodge falls back to forward. */
export const DODGE_STICK_THRESHOLD = 0.3;

/**
 * Thumb offset from where it landed (screen pixels, y down) to move axes: x is strafe right, z is forward.
 * Magnitude ramps from 0 at the dead zone to 1 at full travel, keeping the thumb's direction.
 */
export function stickAxes(dx: number, dy: number, radius: number, deadZone = STICK_DEAD_ZONE): Axes {
  const length = Math.hypot(dx, dy);
  const dead = radius * deadZone;
  if (length <= dead || radius <= 0) return { x: 0, z: 0 };
  const magnitude = Math.min(1, (length - dead) / (radius - dead));
  // `+ 0` turns -0 into 0, so an exact axis reads cleanly
  return { x: (dx / length) * magnitude + 0, z: (-dy / length) * magnitude + 0 };
}

/**
 * Floating stick: when the thumb travels past the rim, drag the stick's center along behind it,
 * so reversing direction responds at once instead of first crossing a long dead stretch.
 */
export function followCenter(
  center: { x: number; y: number },
  thumb: { x: number; y: number },
  radius: number,
): { x: number; y: number } {
  const dx = thumb.x - center.x;
  const dy = thumb.y - center.y;
  const length = Math.hypot(dx, dy);
  if (length <= radius) return center;
  const scale = (length - radius) / length;
  return { x: center.x + dx * scale, y: center.y + dy * scale };
}

/** Dodge along the stick when it's pushed, otherwise forward (like Shift with no direction held). */
export function dodgeDirection(stick: Axes, threshold = DODGE_STICK_THRESHOLD): Axes {
  const length = Math.hypot(stick.x, stick.z);
  if (length < threshold) return { x: 0, z: 1 };
  return { x: stick.x / length, z: stick.z / length };
}

/** Radians of turn for a full swipe across the screen's height. */
export const LOOK_PER_SCREEN_HEIGHT = 2;

/** Finger drag (pixels) to look change (radians), scaled to the screen so phones and tablets feel alike. */
export function lookDelta(dx: number, dy: number, screenHeight: number): { yaw: number; pitch: number } {
  const perPixel = LOOK_PER_SCREEN_HEIGHT / Math.max(screenHeight, 1);
  return { yaw: -dx * perPixel, pitch: -dy * perPixel };
}
