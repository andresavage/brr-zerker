/** What the API answered for one award request. */
export type AwardResult =
  | { ok: true; coins: number }
  /** `retry`: transient failure (offline, 5xx, token refresh); keep the coins and try again on the next flush. */
  | { ok: false; retry: boolean; coins?: number };

export type SendAward = (amount: number, reason: string) => Promise<AwardResult>;

/**
 * Collects coin awards and sends them in batches (the caller flushes on a timer), split into requests the API
 * accepts (at most `maxPerRequest` each). Transient failures keep the coins for the next flush; rejections
 * (rate cap, bad request) drop them so a bug can't retry forever.
 */
export class CoinBatcher {
  private readonly pending = new Map<string, number>();
  private readonly send: SendAward;
  private readonly onBalance: (coins: number) => void;
  private readonly maxPerRequest: number;
  private inFlight = 0;
  private flushing: Promise<void> | null = null;

  constructor(send: SendAward, onBalance: (coins: number) => void, maxPerRequest = 10) {
    this.send = send;
    this.onBalance = onBalance;
    this.maxPerRequest = maxPerRequest;
  }

  add(amount: number, reason: string) {
    if (!(amount >= 1)) return;
    this.pending.set(reason, (this.pending.get(reason) ?? 0) + Math.floor(amount));
  }

  /** Coins earned but not yet confirmed by the server, including requests in flight (for optimistic display). */
  get pendingTotal() {
    let total = this.inFlight;
    for (const amount of this.pending.values()) total += amount;
    return total;
  }

  /** Removes and returns everything not yet sent (e.g. to keep it as guest coins after the session is lost). */
  drain(): number {
    let total = 0;
    for (const amount of this.pending.values()) total += amount;
    this.pending.clear();
    return total;
  }

  /** Sends everything pending. Concurrent calls share one flush. */
  flush(): Promise<void> {
    this.flushing ??= this.flushOnce().finally(() => (this.flushing = null));
    return this.flushing;
  }

  private async flushOnce() {
    const batch = [...this.pending];
    this.pending.clear();
    for (const [, amount] of batch) this.inFlight += amount;

    for (let i = 0; i < batch.length; i++) {
      const [reason, total] = batch[i];
      let left = total;
      while (left > 0) {
        const chunk = Math.min(left, this.maxPerRequest);
        let result: AwardResult;
        try {
          result = await this.send(chunk, reason);
        } catch {
          result = { ok: false, retry: true };
        }

        if (result.ok) {
          left -= chunk;
          this.inFlight -= chunk;
        } else if (result.retry) {
          // Put back this reason's remainder and everything not yet attempted, for the next flush
          const rest: [string, number][] = [[reason, left], ...batch.slice(i + 1)];
          for (const [r, amount] of rest) {
            this.inFlight -= amount;
            this.add(amount, r);
          }
          if (result.coins !== undefined) this.onBalance(result.coins);
          return;
        } else {
          this.inFlight -= left; // Rejected (e.g. rate cap): drop the rest of this reason
          left = 0;
        }
        if (result.coins !== undefined) this.onBalance(result.coins);
      }
    }
  }
}
