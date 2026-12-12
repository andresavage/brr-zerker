import { Hono } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { createMiddleware } from 'hono/factory';
import type { VerifyToken } from './auth.ts';
import { GUEST_CLAIM_REASON, type Store, type User } from './db.ts';

/** Per-request limits. Players are trusted; these only stop a client bug from running away. */
export const MAX_COINS_PER_REQUEST = 10;
export const MAX_GUEST_CLAIM = 500;
export const MAX_COINS_PER_MINUTE = 200;
const LEADERBOARD_SIZE = 10;
const MAX_NAME_LENGTH = 32;
const MAX_REASON_LENGTH = 64;

export interface AppOptions {
  store: Store;
  verify: VerifyToken;
  allowedOrigins: string[];
  /** Clock in Unix ms; injectable so tests can move time forward. */
  now?: () => number;
}

type Env = { Variables: { sub: string } };

export function createApp({ store, verify, allowedOrigins, now = Date.now }: AppOptions) {
  const app = new Hono<Env>();

  app.use(
    '*',
    cors({
      origin: (origin) => (allowedOrigins.includes(origin) ? origin : null),
      allowMethods: ['GET', 'POST', 'OPTIONS'],
      allowHeaders: ['Authorization', 'Content-Type'],
      maxAge: 600,
    }),
  );

  app.onError((error, c) => {
    console.error(error);
    return c.json({ error: 'internal_error' }, 500);
  });

  app.get('/health', (c) => c.json({ ok: true }));

  app.get('/leaderboard', (c) => {
    const leaders = store.leaderboard(LEADERBOARD_SIZE).map((row, i) => ({ rank: i + 1, ...row }));
    return c.json({ leaders });
  });

  // Everything below needs a valid Auth0 access token
  const requireUser = createMiddleware<Env>(async (c, next) => {
    const header = c.req.header('Authorization') ?? '';
    const token = header.match(/^Bearer\s+(\S+)$/i)?.[1];
    if (!token) {
      c.header('WWW-Authenticate', 'Bearer');
      return c.json({ error: 'missing_token' }, 401);
    }
    try {
      const claims = await verify(token);
      c.set('sub', claims.sub);
    } catch {
      c.header('WWW-Authenticate', 'Bearer error="invalid_token"');
      return c.json({ error: 'invalid_token' }, 401);
    }
    await next();
  });

  app.get('/me', requireUser, (c) => {
    const user = store.upsertUser(c.get('sub'), cleanText(c.req.query('name'), MAX_NAME_LENGTH), now());
    return c.json(profile(user, store.hasGuestClaim(user.sub)));
  });

  app.post('/coins', requireUser, bodyLimit({ maxSize: 4 * 1024 }), async (c) => {
    const body = await c.req.json<{ amount?: unknown; reason?: unknown }>().catch(() => null);
    const amount = body?.amount;
    if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
      return c.json({ error: 'amount must be a positive number' }, 400);
    }
    const reason = cleanText(body?.reason, MAX_REASON_LENGTH) ?? 'unspecified';
    const time = now();
    const user = store.upsertUser(c.get('sub'), null, time);

    if (reason === GUEST_CLAIM_REASON) {
      // Coins earned before logging in: one transfer per account, outside the per-minute cap
      if (store.hasGuestClaim(user.sub)) return c.json({ error: 'guest_coins_already_claimed', coins: user.coins }, 409);
      const awarded = clamp(amount, MAX_GUEST_CLAIM);
      return c.json({ awarded, coins: store.addCoins(user.sub, awarded, reason, time) });
    }

    const remaining = MAX_COINS_PER_MINUTE - store.coinsAwardedSince(user.sub, time - 60_000);
    if (remaining <= 0) {
      c.header('Retry-After', '60');
      return c.json({ error: 'rate_limited', coins: user.coins }, 429);
    }
    const awarded = Math.min(clamp(amount, MAX_COINS_PER_REQUEST), remaining);
    return c.json({ awarded, coins: store.addCoins(user.sub, awarded, reason, time) });
  });

  return app;
}

function profile(user: User, guestClaimed: boolean) {
  return {
    sub: user.sub,
    name: user.displayName,
    coins: user.coins,
    guestClaimed,
    createdAt: new Date(user.createdAt).toISOString(),
    lastSeenAt: new Date(user.lastSeenAt).toISOString(),
  };
}

/** Whole coins between 1 and `max`. */
function clamp(amount: number, max: number) {
  return Math.min(max, Math.max(1, Math.floor(amount)));
}

/** Trimmed single-line text, or null if empty / not a string. */
function cleanText(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') return null;
  const text = value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, maxLength);
  return text || null;
}
