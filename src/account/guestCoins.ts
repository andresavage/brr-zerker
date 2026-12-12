const KEY = 'brr-zerker.guestCoins.v1';

let cached: number | null = null;

function read(): number {
  try {
    const value = Number(localStorage.getItem(KEY));
    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  } catch {
    return 0; // Storage unavailable (blocked, private mode quirks)
  }
}

function write(total: number) {
  try {
    if (total > 0) localStorage.setItem(KEY, String(total));
    else localStorage.removeItem(KEY);
  } catch {
    // Storage unavailable: the count still lives in memory for this session
  }
}

/** Coins earned while not logged in. Kept in this browser only, until a login claims them. */
export const guestCoins = {
  get(): number {
    cached ??= read();
    return cached;
  },

  add(amount: number): number {
    cached = guestCoins.get() + Math.max(0, Math.floor(amount));
    write(cached);
    return cached;
  },

  clear() {
    cached = 0;
    write(0);
  },
};
