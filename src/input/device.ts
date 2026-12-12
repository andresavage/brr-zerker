import type { InputFrame } from '../sim/input';

export const PITCH_LIMIT = Math.PI / 2 - 0.01;

export const clampPitch = (pitch: number) => Math.max(-PITCH_LIMIT, Math.min(PITCH_LIMIT, pitch));

/** Anything that turns a player's hands into input frames: keyboard + mouse, touch screen, later a gamepad. */
export interface InputDevice {
  /** Latest look angles, read every rendered frame so the camera never waits for a tick. */
  yaw: number;
  pitch: number;
  /** One tick of input. Consumes one-shot actions (dodge, fire), so call it once per simulation tick. */
  sample(): InputFrame;
  /** Start play from a click or tap handler: pointer lock on desktop, controls on touch. */
  activate(): void;
  /** Play started (true) or paused (false): pointer lock on desktop, the tap-to-play overlay on touch. */
  onActiveChange?: (active: boolean) => void;
}
