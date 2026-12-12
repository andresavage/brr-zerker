import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type CryptoKey } from 'jose';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp, MAX_COINS_PER_MINUTE } from './app.ts';
import { createVerifier } from './auth.ts';
import { openDatabase, Store } from './db.ts';

const ISSUER = 'https://test-tenant.example.auth0.com/';
const AUDIENCE = 'https://api.brr-zerker.test';
const ORIGIN = 'http://localhost:5173';

let privateKey: CryptoKey;
let verify: ReturnType<typeof createVerifier>;

beforeAll(async () => {
  // A local key pair stands in for Auth0's signing key, so tests never touch the network
  const pair = await generateKeyPair('RS256');
  privateKey = pair.privateKey;
  const jwk = { ...(await exportJWK(pair.publicKey)), kid: 'test-key', alg: 'RS256', use: 'sig' };
  verify = createVerifier({ issuer: ISSUER, audience: AUDIENCE, keys: createLocalJWKSet({ keys: [jwk] }) });
});

function token(sub: string, overrides: { issuer?: string; audience?: string; key?: CryptoKey } = {}) {
  return new SignJWT({ scope: 'openid profile email' })
    .setProtectedHeader({ alg: 'RS256', kid: 'test-key' })
    .setSubject(sub)
    .setIssuer(overrides.issuer ?? ISSUER)
    .setAudience(overrides.audience ?? AUDIENCE)
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(overrides.key ?? privateKey);
}

let clock: number;
let app: ReturnType<typeof createApp>;

beforeEach(() => {
  clock = Date.UTC(2026, 11, 12, 15, 0, 0);
  app = createApp({
    store: new Store(openDatabase(':memory:')),
    verify,
    allowedOrigins: [ORIGIN],
    now: () => clock,
  });
});

async function call(method: string, path: string, sub?: string, body?: unknown) {
  const headers: Record<string, string> = { Origin: ORIGIN };
  if (sub) headers.Authorization = `Bearer ${await token(sub)}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await app.request(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  // Loose JSON typing is fine for assertions
  return { status: res.status, headers: res.headers, json: (await res.json()) as any };
}

const award = (sub: string, amount: unknown, reason = 'snowball-hit') => call('POST', '/coins', sub, { amount, reason });

describe('auth', () => {
  it('serves /health without a token', async () => {
    expect(await call('GET', '/health')).toMatchObject({ status: 200, json: { ok: true } });
  });

  it('rejects /me and /coins without a token', async () => {
    const me = await call('GET', '/me');
    expect(me.status).toBe(401);
    expect(me.headers.get('WWW-Authenticate')).toBe('Bearer');
    expect((await call('POST', '/coins', undefined, { amount: 1 })).status).toBe(401);
  });

  it('rejects tokens with the wrong audience, issuer or signing key', async () => {
    const otherKey = (await generateKeyPair('RS256')).privateKey;
    for (const bad of [
      await token('auth0|a', { audience: 'https://someone-else' }),
      await token('auth0|a', { issuer: 'https://evil.example.com/' }),
      await token('auth0|a', { key: otherKey }),
      'not-a-jwt',
    ]) {
      const res = await app.request('/me', { headers: { Authorization: `Bearer ${bad}` } });
      expect(res.status).toBe(401);
      expect(await res.json()).toEqual({ error: 'invalid_token' });
    }
  });
});

describe('GET /me', () => {
  it('creates the user on first call, then updates last-seen and name', async () => {
    const first = await call('GET', '/me?name=Luis', 'google-oauth2|123');
    expect(first.status).toBe(200);
    expect(first.json).toMatchObject({ sub: 'google-oauth2|123', name: 'Luis', coins: 0, guestClaimed: false });
    expect(first.json.createdAt).toBe(first.json.lastSeenAt);

    clock += 60_000;
    const again = await call('GET', '/me', 'google-oauth2|123');
    expect(again.json.name).toBe('Luis'); // no name given: keeps the stored one
    expect(again.json.createdAt).toBe(first.json.createdAt);
    expect(again.json.lastSeenAt).toBe(new Date(clock).toISOString());

    const renamed = await call('GET', '/me?name=%20Snow%20King%20', 'google-oauth2|123');
    expect(renamed.json.name).toBe('Snow King');
  });

  it('falls back to a generated name', async () => {
    expect((await call('GET', '/me', 'auth0|abc123')).json.name).toBe('Player c123');
  });
});

describe('POST /coins', () => {
  it('awards coins and returns the new balance', async () => {
    expect((await award('auth0|a', 3)).json).toEqual({ awarded: 3, coins: 3 });
    expect((await award('auth0|a', 2)).json).toEqual({ awarded: 2, coins: 5 });
    expect((await call('GET', '/me', 'auth0|a')).json.coins).toBe(5);
  });

  it('clamps each request to 1-10 whole coins', async () => {
    expect((await award('auth0|a', 50)).json.awarded).toBe(10);
    expect((await award('auth0|a', 2.7)).json.awarded).toBe(2);
    expect((await award('auth0|a', 0.5)).json.awarded).toBe(1);
    expect((await call('GET', '/me', 'auth0|a')).json.coins).toBe(13);
  });

  it('rejects non-numeric or non-positive amounts', async () => {
    for (const amount of [0, -5, '5', null, Number.NaN]) {
      expect((await award('auth0|a', amount)).status).toBe(400);
    }
    expect((await call('GET', '/me', 'auth0|a')).json.coins).toBe(0);
  });

  it(`caps each user at ${MAX_COINS_PER_MINUTE} coins per rolling minute`, async () => {
    for (let i = 0; i < 19; i++) await award('auth0|a', 10);
    expect((await award('auth0|a', 10)).json).toEqual({ awarded: 10, coins: 200 });

    const blocked = await award('auth0|a', 10);
    expect(blocked.status).toBe(429);
    expect(blocked.json).toEqual({ error: 'rate_limited', coins: 200 });

    // Another player is unaffected
    expect((await award('auth0|b', 10)).status).toBe(200);

    // Once the minute has passed, the cap resets
    clock += 60_001;
    expect((await award('auth0|a', 10)).json).toEqual({ awarded: 10, coins: 210 });
  });

  it('trims the last award to fit under the cap', async () => {
    for (let i = 0; i < 19; i++) await award('auth0|a', 10);
    await award('auth0|a', 5);
    expect((await award('auth0|a', 10)).json).toEqual({ awarded: 5, coins: 200 });
  });

  it('keeps an audit trail in coin_events', async () => {
    const db = openDatabase(':memory:');
    const local = createApp({ store: new Store(db), verify, allowedOrigins: [ORIGIN], now: () => clock });
    const headers = { Authorization: `Bearer ${await token('auth0|a')}`, 'Content-Type': 'application/json' };
    await local.request('/coins', { method: 'POST', headers, body: JSON.stringify({ amount: 4, reason: 'snowball-hit' }) });
    expect(db.prepare('SELECT user_sub, amount, reason, created_at FROM coin_events').all()).toEqual([
      { user_sub: 'auth0|a', amount: 4, reason: 'snowball-hit', created_at: clock },
    ]);
  });
});

describe('guest coin claim', () => {
  it('allows one claim of up to 500 coins, outside the per-minute cap', async () => {
    const claim = await award('auth0|a', 900, 'guest-claim');
    expect(claim.json).toEqual({ awarded: 500, coins: 500 });
    expect((await call('GET', '/me', 'auth0|a')).json.guestClaimed).toBe(true);

    // Normal earning still has its full per-minute allowance
    expect((await award('auth0|a', 10)).json).toEqual({ awarded: 10, coins: 510 });

    const second = await award('auth0|a', 5, 'guest-claim');
    expect(second.status).toBe(409);
    expect(second.json).toEqual({ error: 'guest_coins_already_claimed', coins: 510 });
  });
});

describe('GET /leaderboard', () => {
  it('lists the top 10 by coins without needing a token', async () => {
    for (let i = 1; i <= 12; i++) {
      await call('GET', `/me?name=P${i}`, `auth0|p${i}`);
      await award(`auth0|p${i}`, Math.min(i, 10)); // P10, P11 and P12 tie on 10
    }
    const { status, json } = await call('GET', '/leaderboard');
    expect(status).toBe(200);
    expect(json.leaders).toHaveLength(10);
    expect(json.leaders[0]).toEqual({ rank: 1, name: 'P10', coins: 10 }); // ties: earliest account first
    expect(json.leaders.map((l: { coins: number }) => l.coins)).toEqual([10, 10, 10, 9, 8, 7, 6, 5, 4, 3]);
    expect(JSON.stringify(json)).not.toContain('auth0|'); // no account ids leak
  });
});

describe('CORS', () => {
  it('allows configured origins only', async () => {
    const preflight = (origin: string) =>
      app.request('/coins', {
        method: 'OPTIONS',
        headers: { Origin: origin, 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'authorization,content-type' },
      });
    const ok = await preflight(ORIGIN);
    expect(ok.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
    expect(ok.headers.get('Access-Control-Allow-Headers')?.toLowerCase()).toContain('authorization');
    const blocked = await preflight('https://evil.example.com');
    expect(blocked.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });
});
