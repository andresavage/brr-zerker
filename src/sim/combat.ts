export const COMBAT = {
  maxHealth: 100,
  snowballDamage: 20,
  /** Horizontal push from a hit, in m/s. */
  knockbackSpeed: 7,
  /** Minimum upward speed after a hit, so the push isn't eaten by ground friction. */
  knockbackLift: 3,
  freezeTime: 2,
  spawnProtection: 1.5,
} as const;

export type HitResult = 'ignored' | 'hurt' | 'frozen';

/** The local player's health and freeze state. Each player owns their own health; throwers only report hits. */
export class Combat {
  health: number = COMBAT.maxHealth;
  frozenFor = 0;
  protectedFor = 0;

  get frozen() {
    return this.frozenFor > 0;
  }

  takeHit(damage: number): HitResult {
    if (this.frozen || this.protectedFor > 0) return 'ignored';
    this.health = Math.max(0, this.health - damage);
    if (this.health > 0) return 'hurt';
    this.frozenFor = COMBAT.freezeTime;
    return 'frozen';
  }

  /** Returns true on the tick a freeze ends, when the player should respawn. */
  tick(dt: number): boolean {
    this.protectedFor = Math.max(0, this.protectedFor - dt);
    if (!this.frozen) return false;
    this.frozenFor = Math.max(0, this.frozenFor - dt);
    if (this.frozen) return false;
    this.health = COMBAT.maxHealth;
    this.protectedFor = COMBAT.spawnProtection;
    return true;
  }

  /** Throwing gives up spawn protection. */
  onFire() {
    this.protectedFor = 0;
  }
}
