import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { abilityFlags, decodeState, encodeState, meleeFlag, weaponBits, weaponFromFlags, withAbilityFlags, withMeleeFlag } from './protocol';
import { WEAPON_ORDER } from '../content/weapons';

const zero = new Vector3();

describe('state packet', () => {
  it('round-trips Snowpack stacks next to the crouch and frozen flags', () => {
    const state = decodeState(encodeState(1, zero, zero, 0, 0, true, false, 125, 5))!;
    expect(state.stacks).toBe(5);
    expect(state.crouching).toBe(true);
    expect(state.frozen).toBe(false);
    expect(state.health).toBe(125);
  });

  it('reads packets from older clients as zero stacks', () => {
    const old = encodeState(1, zero, zero, 0, 0, true, true, 50);
    old[9] = 3; // crouching | frozen, nothing else
    expect(decodeState(old)).toMatchObject({ crouching: true, frozen: true, stacks: 0 });
  });

  it('clamps the stack count to what fits', () => {
    expect(decodeState(encodeState(1, zero, zero, 0, 0, false, false, 100, 99))!.stacks).toBe(7);
    expect(decodeState(encodeState(1, zero, zero, 0, 0, false, false, 100, -2))!.stacks).toBe(0);
  });

  // [powerups]
  it('round-trips the Whiteout and Brr-zerk flags without disturbing stacks', () => {
    const state = decodeState(encodeState(1, zero, zero, 0, 0, true, false, 100, 7, true, true))!;
    expect(state).toMatchObject({ crouching: true, stacks: 7, invisible: true, brrzerk: true });
    const plain = decodeState(encodeState(1, zero, zero, 0, 0, false, false, 100, 3))!;
    expect(plain).toMatchObject({ stacks: 3, invisible: false, brrzerk: false });
  });

  // [viewmodel]
  it('round-trips every held weapon in bits 7-9 without disturbing the other flags', () => {
    for (const weapon of WEAPON_ORDER) {
      const state = decodeState(encodeState(1, zero, zero, 0, 0, true, true, 100, 7, true, true, weapon))!;
      expect(state).toMatchObject({ weapon, crouching: true, frozen: true, stacks: 7, invisible: true, brrzerk: true });
    }
    const plain = decodeState(encodeState(1, zero, zero, 0, 0, false, false, 100, 0, false, false, 'avalanche'))!;
    expect(plain).toMatchObject({ weapon: 'avalanche', crouching: false, stacks: 0, invisible: false, brrzerk: false });
  });

  it('reads packets from older clients as holding the Snowball', () => {
    const old = encodeState(1, zero, zero, 0, 0, false, false, 100);
    old[9] = 3 | (3 << 2) | (1 << 6); // crouch, frozen, 3 stacks, Brr-zerk: no weapon bits
    expect(decodeState(old)).toMatchObject({ weapon: 'snowball', stacks: 3, brrzerk: true });
    expect(decodeState(encodeState(1, zero, zero, 0, 0, false, false, 100))!.weapon).toBe('snowball');
  });

  it('keeps the weapon out of bits 10-11 (ability animations), and reads it back with them set', () => {
    expect(weaponBits('snowbomb')).toBe(5 << 7);
    for (const weapon of WEAPON_ORDER) expect(weaponBits(weapon) & ~(0b111 << 7)).toBe(0);
    expect(weaponFromFlags(weaponBits('icicle') | (3 << 10) | 0b1111111)).toBe('icicle');
  });

  it('treats an out-of-range weapon index as the Snowball', () => {
    expect(weaponFromFlags(6 << 7)).toBe('snowball');
    expect(weaponFromFlags(7 << 7)).toBe('snowball');
  });
});

// [abilityanim]
describe('ability animation flags', () => {
  it('round-trips belly sliding and slamming without disturbing the other flags', () => {
    const packet = withAbilityFlags(encodeState(1, zero, zero, 0, 0, true, false, 90, 3, true, true), true, false);
    expect(decodeState(packet)).toMatchObject({
      bellySliding: true,
      slamming: false,
      crouching: true,
      frozen: false,
      stacks: 3,
      invisible: true,
      brrzerk: true,
      health: 90,
    });
    const slam = decodeState(withAbilityFlags(encodeState(1, zero, zero, 0, 0, false, false, 100), false, true))!;
    expect(slam).toMatchObject({ bellySliding: false, slamming: true, crouching: false, stacks: 0 });
  });

  it('uses bits 10 and 11, leaving bits 7-9 (the weapon) alone', () => {
    const packet = encodeState(1, zero, zero, 0, 0, false, false, 100);
    packet[9] = 0b111 << 7;
    withAbilityFlags(packet, true, true);
    expect(packet[9]).toBe((0b111 << 7) | (1 << 10) | (1 << 11));
    expect(abilityFlags(1 << 10)).toEqual({ bellySliding: true, slamming: false });
    expect(abilityFlags(1 << 11)).toEqual({ bellySliding: false, slamming: true });
    expect(abilityFlags(0b111 << 7)).toEqual({ bellySliding: false, slamming: false });
  });

  it('reads packets from older clients as neither', () => {
    const old = encodeState(1, zero, zero, 0, 0, true, true, 50, 7, true, true);
    expect(decodeState(old)).toMatchObject({ bellySliding: false, slamming: false });
  });
});

// [melee]
describe('Mitten Smack flag (bit 12)', () => {
  it('round-trips without disturbing the other flags', () => {
    const packet = withMeleeFlag(
      withAbilityFlags(encodeState(1, zero, zero, 0, 0, true, false, 90, 3, true, true, 'avalanche'), true, true),
      true,
    );
    expect(decodeState(packet)).toMatchObject({
      meleeing: true,
      bellySliding: true,
      slamming: true,
      crouching: true,
      frozen: false,
      stacks: 3,
      invisible: true,
      brrzerk: true,
      weapon: 'avalanche',
      health: 90,
    });
    const off = decodeState(withMeleeFlag(encodeState(1, zero, zero, 0, 0, false, false, 100), false))!;
    expect(off.meleeing).toBe(false);
  });

  it('uses bit 12 only', () => {
    const packet = encodeState(1, zero, zero, 0, 0, false, false, 100);
    packet[9] = 0b111111111111; // bits 0-11, all already in use
    withMeleeFlag(packet, true);
    expect(packet[9]).toBe(0b1111111111111);
    expect(meleeFlag(1 << 12)).toBe(true);
    expect(meleeFlag(0b111111111111)).toBe(false);
    expect(abilityFlags(1 << 12)).toEqual({ bellySliding: false, slamming: false });
    expect(weaponFromFlags(1 << 12)).toBe('snowball');
  });

  it('reads packets from older clients as not swinging', () => {
    const old = encodeState(1, zero, zero, 0, 0, true, true, 50, 7, true, true, 'snowbomb');
    old[9] = old[9] | (1 << 10) | (1 << 11);
    expect(decodeState(old)).toMatchObject({ meleeing: false, bellySliding: true, slamming: true });
  });
});
