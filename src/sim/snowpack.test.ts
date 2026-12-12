import { describe, expect, it } from 'vitest';
import { COMBAT, Combat, hitDamage } from './combat';
import { TICK } from './constants';
import { packScale, SNOWPACK, Snowpack } from './snowpack';

function tickFor(target: { tick(dt: number): boolean }, seconds: number) {
  let fired = false;
  for (let t = 0; t < seconds - 1e-9; t += TICK) fired = target.tick(TICK) || fired;
  return fired;
}

function snowman(maxHealth = 100) {
  const combat = new Combat();
  combat.setCharacter(maxHealth, true);
  return combat;
}

describe('Snowpack', () => {
  it('stacks up to the cap, and hits at the cap only refresh the timer', () => {
    const pack = new Snowpack();
    for (let i = 1; i <= SNOWPACK.maxStacks; i++) {
      expect(pack.add()).toBe(true);
      expect(pack.stacks).toBe(i);
    }
    tickFor(pack, 1);
    expect(pack.add()).toBe(false);
    expect(pack.stacks).toBe(SNOWPACK.maxStacks);
    expect(pack.remaining).toBe(SNOWPACK.duration);
  });

  it('refreshes the timer on each hit, then drops every stack at once', () => {
    const pack = new Snowpack();
    pack.add();
    tickFor(pack, SNOWPACK.duration - 1);
    pack.add();
    expect(tickFor(pack, SNOWPACK.duration - 0.5)).toBe(false);
    expect(pack.stacks).toBe(2);
    expect(tickFor(pack, 1)).toBe(true);
    expect(pack.stacks).toBe(0);
    expect(pack.fraction).toBe(0);
  });

  it('scales damage and size per stack', () => {
    const pack = new Snowpack();
    expect(pack.damageMultiplier).toBe(1);
    pack.add();
    pack.add();
    expect(pack.damageMultiplier).toBeCloseTo(1.12);
    expect(packScale(0)).toBe(1);
    expect(packScale(5)).toBeCloseTo(1.25);
    expect(packScale(99)).toBeCloseTo(1.25);
  });
});

describe('Combat with Pack It On', () => {
  it('applies the damage first, then adds a stack and its temporary health', () => {
    const combat = snowman();
    expect(combat.takeHit(20)).toBe('hurt');
    expect(combat.snowpack.stacks).toBe(1);
    expect(combat.health).toBe(100 - 20 + SNOWPACK.healthPerStack);
  });

  it('lets temporary health go over max, up to max + 50', () => {
    const combat = snowman();
    for (let i = 0; i < 8; i++) combat.takeHit(COMBAT.minHitDamage);
    expect(combat.snowpack.stacks).toBe(SNOWPACK.maxStacks);
    // 5 stacks × (+10 − 5), then 3 hits at the cap that only deal damage
    expect(combat.health).toBe(100 + 5 * 5 - 3 * 5);

    const tank = snowman();
    tank.health = tank.maxHealth + 45;
    tank.takeHit(COMBAT.minHitDamage);
    tank.takeHit(COMBAT.minHitDamage);
    expect(tank.health).toBe(tank.overhealCap);
    expect(tank.overhealCap).toBe(150);
  });

  it('removes the temporary health when the stacks expire', () => {
    const combat = snowman();
    for (let i = 0; i < 3; i++) combat.takeHit(COMBAT.minHitDamage);
    expect(combat.health).toBe(115);
    tickFor(combat, SNOWPACK.duration + TICK);
    expect(combat.snowpack.stacks).toBe(0);
    expect(combat.health).toBe(100);

    // Below max, expiry doesn't take anything away
    const hurt = snowman();
    hurt.takeHit(40);
    tickFor(hurt, SNOWPACK.duration + TICK);
    expect(hurt.health).toBe(70);
  });

  it('boosts snowball damage dealt by 6% per stack', () => {
    const combat = snowman();
    expect(combat.snowballDamage).toBe(COMBAT.snowballDamage);
    for (let i = 0; i < 5; i++) combat.takeHit(10);
    expect(combat.snowballDamage).toBeCloseTo(COMBAT.snowballDamage * 1.3);
  });

  it('gains no stacks from the freezing hit or while frozen, and respawns clean', () => {
    const combat = snowman();
    combat.takeHit(50);
    expect(combat.takeHit(80)).toBe('frozen');
    expect(combat.snowpack.stacks).toBe(0);
    expect(combat.takeHit(20)).toBe('ignored');
    expect(combat.snowpack.stacks).toBe(0);
    tickFor(combat, COMBAT.freezeTime + TICK);
    expect(combat.health).toBe(100);
    expect(combat.snowpack.stacks).toBe(0);
  });

  it('gains no stacks while spawn protected', () => {
    const combat = snowman();
    combat.protectedFor = COMBAT.spawnProtection;
    expect(combat.takeHit(20)).toBe('ignored');
    expect(combat.snowpack.stacks).toBe(0);
  });

  it('only stacks for the Snowman', () => {
    const combat = new Combat();
    combat.setCharacter(90, false);
    combat.takeHit(20);
    expect(combat.snowpack.stacks).toBe(0);
    expect(combat.health).toBe(70);
  });
});

describe('Character stats', () => {
  it('uses the character max health, keeps the health fraction on a switch, and respawns at the new max', () => {
    const combat = new Combat();
    combat.setCharacter(120, false);
    expect(combat.health).toBe(120);
    combat.takeHit(60);
    combat.setCharacter(90, false);
    expect(combat.health).toBe(45);
    combat.takeHit(60);
    tickFor(combat, COMBAT.freezeTime + TICK);
    expect(combat.health).toBe(90);
  });
});

describe('hitDamage', () => {
  it('falls back to the base damage for older clients and clamps the rest', () => {
    expect(hitDamage(undefined)).toBe(COMBAT.snowballDamage);
    expect(hitDamage('lots')).toBe(COMBAT.snowballDamage);
    expect(hitDamage(Number.NaN)).toBe(COMBAT.snowballDamage);
    expect(hitDamage(21.2)).toBe(21.2);
    expect(hitDamage(1)).toBe(COMBAT.minHitDamage);
    expect(hitDamage(9999)).toBe(COMBAT.maxHitDamage);
  });
});
