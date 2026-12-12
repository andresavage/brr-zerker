// Snowman passive "Pack It On" (SPEC §6): every hit taken adds a Snowpack stack.

export const SNOWPACK = {
  maxStacks: 5,
  /** Temporary health per stack, removed (health clamped back to max) when the stacks expire. */
  healthPerStack: 10,
  /** Extra snowball damage dealt per stack. */
  damagePerStack: 0.06,
  /** Seconds the stacks last; each new hit refreshes the timer. */
  duration: 4,
  /** Visible growth per stack, so a buffed Snowman is a bigger target. */
  growthPerStack: 0.05,
} as const;

/** Model scale for a player with this many stacks. */
export function packScale(stacks: number): number {
  return 1 + SNOWPACK.growthPerStack * Math.max(0, Math.min(SNOWPACK.maxStacks, stacks));
}

/** Stack count and timer. Health is owned by Combat; this only tracks the buff. */
export class Snowpack {
  stacks = 0;
  /** Seconds until all stacks drop. */
  remaining = 0;

  /** Multiplier on snowball damage dealt. */
  get damageMultiplier(): number {
    return 1 + SNOWPACK.damagePerStack * this.stacks;
  }

  /** Timer bar fill, 1 just after a hit down to 0 at expiry. */
  get fraction(): number {
    return this.stacks > 0 ? this.remaining / SNOWPACK.duration : 0;
  }

  /** A hit landed: refresh the timer and add a stack. Returns true if a new stack was gained (false at the cap). */
  add(): boolean {
    this.remaining = SNOWPACK.duration;
    if (this.stacks >= SNOWPACK.maxStacks) return false;
    this.stacks++;
    return true;
  }

  /** Returns true on the tick the stacks expire. */
  tick(dt: number): boolean {
    if (this.stacks === 0) return false;
    this.remaining = Math.max(0, this.remaining - dt);
    if (this.remaining > 0) return false;
    this.stacks = 0;
    return true;
  }

  clear() {
    this.stacks = 0;
    this.remaining = 0;
  }
}
