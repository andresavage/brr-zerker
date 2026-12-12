/** One tick of player intent, independent of the device that produced it. */
export interface InputFrame {
  /** Strafe, -1 (left) to 1 (right). */
  moveX: number;
  /** Forward/back, -1 (back) to 1 (forward). */
  moveZ: number;
  jump: boolean;
  crouch: boolean;
  /** Dodge requested this tick, as a local direction on the same axes as moveX/moveZ. */
  dodge: { x: number; z: number } | null;
  fire: boolean;
  /** Character ability pressed this tick (E / touch button). Optional so older frame builders still type-check. */
  ability?: boolean;
  yaw: number;
  pitch: number;
}
