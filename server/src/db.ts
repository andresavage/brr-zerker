import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  sub          TEXT PRIMARY KEY,           -- Auth0 subject, e.g. "google-oauth2|123"
  display_name TEXT NOT NULL,
  coins        INTEGER NOT NULL DEFAULT 0 CHECK (coins >= 0),
  created_at   INTEGER NOT NULL,           -- Unix ms
  last_seen_at INTEGER NOT NULL            -- Unix ms
) STRICT;

CREATE TABLE IF NOT EXISTS coin_events (
  id         INTEGER PRIMARY KEY,
  user_sub   TEXT NOT NULL REFERENCES users(sub),
  amount     INTEGER NOT NULL,
  reason     TEXT NOT NULL,
  created_at INTEGER NOT NULL              -- Unix ms
) STRICT;

CREATE INDEX IF NOT EXISTS coin_events_user_time ON coin_events (user_sub, created_at);
CREATE INDEX IF NOT EXISTS users_by_coins ON users (coins DESC);
`;

/** Reason used for the one-time transfer of coins a player earned as a guest before logging in. */
export const GUEST_CLAIM_REASON = 'guest-claim';

export interface User {
  sub: string;
  displayName: string;
  coins: number;
  createdAt: number;
  lastSeenAt: number;
}

interface UserRow {
  sub: string;
  display_name: string;
  coins: number;
  created_at: number;
  last_seen_at: number;
}

function toUser(row: UserRow): User {
  return {
    sub: row.sub,
    displayName: row.display_name,
    coins: row.coins,
    createdAt: row.created_at,
    lastSeenAt: row.last_seen_at,
  };
}

/** Opens (creating if needed) the SQLite file and applies the schema. Pass ":memory:" for tests. */
export function openDatabase(path: string): DatabaseSync {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  db.exec(SCHEMA);
  return db;
}

/** All SQL lives here. node:sqlite is synchronous, so each method runs to completion without interleaving other requests. */
export class Store {
  private readonly db: DatabaseSync;

  constructor(db: DatabaseSync) {
    this.db = db;
  }

  /** Creates the user on first sight; afterwards refreshes last-seen and, if given, the display name. */
  upsertUser(sub: string, displayName: string | null, now: number): User {
    const row = this.db
      .prepare(
        `INSERT INTO users (sub, display_name, coins, created_at, last_seen_at)
         VALUES (:sub, COALESCE(:name, :fallback), 0, :now, :now)
         ON CONFLICT (sub) DO UPDATE SET
           display_name = COALESCE(:name, users.display_name),
           last_seen_at = :now
         RETURNING *`,
      )
      .get({ sub, name: displayName, fallback: fallbackName(sub), now }) as unknown as UserRow;
    return toUser(row);
  }

  /** Coins awarded to the user since `since` (Unix ms), not counting the one-time guest claim. */
  coinsAwardedSince(sub: string, since: number): number {
    const row = this.db
      .prepare(
        `SELECT COALESCE(SUM(amount), 0) AS total FROM coin_events
         WHERE user_sub = ? AND created_at > ? AND reason <> ?`,
      )
      .get(sub, since, GUEST_CLAIM_REASON) as { total: number };
    return row.total;
  }

  hasGuestClaim(sub: string): boolean {
    return !!this.db.prepare('SELECT 1 FROM coin_events WHERE user_sub = ? AND reason = ? LIMIT 1').get(sub, GUEST_CLAIM_REASON);
  }

  /** Records the event and bumps the balance in one transaction. Returns the new balance. */
  addCoins(sub: string, amount: number, reason: string, now: number): number {
    this.db.exec('BEGIN IMMEDIATE');
    try {
      this.db
        .prepare('INSERT INTO coin_events (user_sub, amount, reason, created_at) VALUES (?, ?, ?, ?)')
        .run(sub, amount, reason, now);
      const row = this.db
        .prepare('UPDATE users SET coins = coins + ?, last_seen_at = ? WHERE sub = ? RETURNING coins')
        .get(amount, now, sub) as { coins: number } | undefined;
      if (!row) throw new Error(`unknown user ${sub}`);
      this.db.exec('COMMIT');
      return row.coins;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  leaderboard(limit: number): { name: string; coins: number }[] {
    return this.db
      .prepare('SELECT display_name AS name, coins FROM users ORDER BY coins DESC, created_at ASC LIMIT ?')
      .all(limit) as { name: string; coins: number }[];
  }
}

function fallbackName(sub: string) {
  return `Player ${sub.replace(/[^a-zA-Z0-9]/g, '').slice(-4) || '0000'}`;
}
