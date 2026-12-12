import type { Vector3 } from 'three';
import type { Look } from '../render/characters';
import type { WeaponId } from '../content/pickups';
import { WEAPON_ORDER } from '../content/weapons';

/** A player's movement state, sent ~30 times a second over the fast channel. */
export interface PlayerState {
  /** Sender's performance.now() when the state was taken. */
  time: number;
  position: [number, number, number];
  velocity: [number, number, number];
  yaw: number;
  pitch: number;
  /** [abilityanim] Penguin Belly Slide in progress (bit 10); false from older clients. */
  bellySliding: boolean;
  /** [abilityanim] Bear Ground Slam: diving or just landed (bit 11); false from older clients. */
  slamming: boolean;
  /** [melee] Mitten Smack swing (bit 12), set for ~0.25 s after a smack; false from older clients. */
  meleeing: boolean;
  crouching: boolean;
  frozen: boolean;
  health: number;
  /** Snowman Snowpack stacks, 0 for everyone else (and from older clients). */
  stacks: number;
  /** [powerups] Whiteout: draw near-invisible. */
  invisible: boolean;
  /** [powerups] Brr-zerk: triple damage, shown as a red glow. */
  brrzerk: boolean;
  /** [viewmodel] Weapon in hand, drawn on their model. Older clients send nothing there: a Snowball. */
  weapon?: WeaponId;
}

export interface Hello {
  name: string;
  /** Untrusted on receipt: validate with parseLook (older clients don't send it). */
  look: Look;
}

export interface ThrowEvent {
  origin: [number, number, number];
  aim: [number, number, number];
  /** [weapons] Untrusted: parse with parseWeapon. Older clients omit it (a Snowball). */
  weapon?: string;
  /** [weapons] Seeds the pellet spread so everyone sees the same shot. */
  seed?: number;
}

/** Sent by the thrower: the thrower's view decides what was hit. */
export interface HitEvent {
  target: string;
  /** Snowball travel direction, for knockback. */
  direction: [number, number, number];
  /** Damage set by the thrower (Snowpack bonus included). Untrusted: clamp with hitDamage; older clients omit it. */
  damage?: number;
  /** [weapons] Push strength in m/s. Untrusted: clamp with hitKnockback; older clients omit it. */
  knockback?: number;
}

/** Sent by whoever grabbed a pickup: the index into the map's pickups list. */
export interface PickupEvent {
  index: number;
}

/** Sent to a player who just joined: seconds until each map pickup is back (0 = there now). */
export interface PickupSyncEvent {
  left: number[];
}

/** Sent by a player who just got frozen, naming who froze them. */
export interface FreezeEvent {
  by: string;
}

const STATE_FLOATS = 11;
const CROUCHING = 1;
const FROZEN = 2;
/** Snowpack stacks live in bits 2-4 of the flags float; older clients send 0 there. */
const STACKS_SHIFT = 2;
const STACKS_MASK = 0b111;
/** [powerups] Power-up flags, above the stacks bits; older clients send 0 there. */
const INVISIBLE = 1 << 5;
const BRRZERK = 1 << 6;
// [abilityanim] Ability animation flags. Bits 7-9 hold the weapon in hand; older clients send 0 here.
const BELLY_SLIDING = 1 << 10;
const SLAMMING = 1 << 11;

/** [abilityanim] Sets the ability animation bits on an encoded state packet (whatever else encodeState packs). */
export function withAbilityFlags(state: Float32Array<ArrayBuffer>, bellySliding: boolean, slamming: boolean) {
  state[9] = state[9] | (bellySliding ? BELLY_SLIDING : 0) | (slamming ? SLAMMING : 0);
  return state;
}

/** [abilityanim] Reads the ability animation bits from the flags float. */
export function abilityFlags(flags: number) {
  return { bellySliding: (flags & BELLY_SLIDING) !== 0, slamming: (flags & SLAMMING) !== 0 };
}

// [melee] Mitten Smack swing. Bits 0-11 are taken (crouch, frozen, stacks, invisible, brrzerk, weapon, slide, slam)
const MELEE = 1 << 12;

/** [melee] Sets the Mitten Smack bit on an encoded state packet (whatever else encodeState packs). */
export function withMeleeFlag(state: Float32Array<ArrayBuffer>, meleeing: boolean) {
  state[9] = state[9] | (meleeing ? MELEE : 0);
  return state;
}

/** [melee] Reads the Mitten Smack bit from the flags float; older clients never set it. */
export function meleeFlag(flags: number) {
  return (flags & MELEE) !== 0;
}

/** [viewmodel] Held weapon: its WEAPON_ORDER index in bits 7-9. Bits 10-11 belong to ability animations. */
const WEAPON_SHIFT = 7;
const WEAPON_MASK = 0b111;

/** [viewmodel] A weapon's slot index for the state packet; anything unknown is the Snowball (0). */
export function weaponBits(weapon: WeaponId | undefined): number {
  const index = weapon ? WEAPON_ORDER.indexOf(weapon) : 0;
  return (Math.max(0, index) & WEAPON_MASK) << WEAPON_SHIFT;
}

/** [viewmodel] The held weapon from a flags value. Old packets (0) and out-of-range indexes are the Snowball. */
export function weaponFromFlags(flags: number): WeaponId {
  return WEAPON_ORDER[(flags >> WEAPON_SHIFT) & WEAPON_MASK] ?? 'snowball';
}

export function encodeState(
  time: number,
  position: Vector3,
  velocity: Vector3,
  yaw: number,
  pitch: number,
  crouching: boolean,
  frozen: boolean,
  health: number,
  stacks = 0,
  invisible = false, // [powerups]
  brrzerk = false, // [powerups]
  weapon: WeaponId = 'snowball', // [viewmodel]
): Float32Array<ArrayBuffer> {
  const packed = (Math.max(0, Math.min(STACKS_MASK, Math.round(stacks))) & STACKS_MASK) << STACKS_SHIFT;
  return new Float32Array([
    time,
    position.x,
    position.y,
    position.z,
    velocity.x,
    velocity.y,
    velocity.z,
    yaw,
    pitch,
    (crouching ? CROUCHING : 0) | (frozen ? FROZEN : 0) | packed | (invisible ? INVISIBLE : 0) | (brrzerk ? BRRZERK : 0) | weaponBits(weapon),
    health,
  ]);
}

export function decodeState(data: unknown): PlayerState | null {
  let floats: Float32Array;
  if (data instanceof ArrayBuffer) floats = new Float32Array(data);
  else if (ArrayBuffer.isView(data)) floats = new Float32Array(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength));
  else return null;
  if (floats.length !== STATE_FLOATS || floats.some((n) => !Number.isFinite(n))) return null;
  return {
    time: floats[0],
    position: [floats[1], floats[2], floats[3]],
    velocity: [floats[4], floats[5], floats[6]],
    yaw: floats[7],
    pitch: floats[8],
    ...abilityFlags(floats[9]), // [abilityanim]
    meleeing: meleeFlag(floats[9]), // [melee]
    crouching: (floats[9] & CROUCHING) !== 0,
    frozen: (floats[9] & FROZEN) !== 0,
    health: floats[10],
    stacks: (floats[9] >> STACKS_SHIFT) & STACKS_MASK,
    invisible: (floats[9] & INVISIBLE) !== 0,
    brrzerk: (floats[9] & BRRZERK) !== 0,
    weapon: weaponFromFlags(floats[9]), // [viewmodel]
  };
}
