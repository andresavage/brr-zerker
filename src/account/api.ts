import type { AwardResult } from './coinBatcher';

export interface Profile {
  sub: string;
  name: string;
  coins: number;
  guestClaimed: boolean;
}

export interface Leader {
  rank: number;
  name: string;
  coins: number;
}

/** Thin client for the coins API in server/. `getToken` returns an Auth0 access token for the API audience. */
export class CoinsApi {
  private readonly baseUrl: string;
  private readonly getToken: () => Promise<string>;

  constructor(baseUrl: string, getToken: () => Promise<string>) {
    this.baseUrl = baseUrl;
    this.getToken = getToken;
  }

  async me(name?: string): Promise<Profile> {
    const query = name ? `?name=${encodeURIComponent(name)}` : '';
    const res = await fetch(`${this.baseUrl}/me${query}`, { headers: await this.auth() });
    if (!res.ok) throw new Error(`GET /me failed: ${res.status}`);
    return res.json();
  }

  /** `keepalive` lets the request finish while the page is being hidden or closed. */
  async award(amount: number, reason: string, keepalive = false): Promise<AwardResult & { status?: number }> {
    let res: Response;
    try {
      res = await fetch(`${this.baseUrl}/coins`, {
        method: 'POST',
        headers: { ...(await this.auth()), 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount, reason }),
        keepalive,
      });
    } catch {
      return { ok: false, retry: true }; // offline, or the token could not be refreshed right now
    }
    const body = (await res.json().catch(() => ({}))) as { coins?: number };
    if (res.ok) return { ok: true, coins: body.coins ?? 0, status: res.status };
    return { ok: false, retry: res.status >= 500 || res.status === 401, coins: body.coins, status: res.status };
  }

  async leaderboard(): Promise<Leader[]> {
    const res = await fetch(`${this.baseUrl}/leaderboard`);
    if (!res.ok) throw new Error(`GET /leaderboard failed: ${res.status}`);
    return (await res.json()).leaders;
  }

  private async auth() {
    return { Authorization: `Bearer ${await this.getToken()}` };
  }
}
