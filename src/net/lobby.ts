import { joinRoom } from 'trystero';
import { APP_ID, turnConfig } from './session';

/**
 * Matchmaking lobby: one well-known Trystero room where matches are advertised.
 *
 * Each match is advertised by exactly one of its members, its host (the lowest peer id in the match). The host
 * repeats its listing every couple of seconds; listeners drop a listing once it stops being repeated. Players in the
 * menus join the lobby to listen; in a match only the host and the next two in line (standby, reserve) stay in it,
 * so a host leaving hands over to a player already connected to the lobby, and the lobby mesh stays small.
 */
export const LOBBY_ROOM = 'lobby-v1';
export const MAX_PLAYERS = 8;
/** How often the host repeats its match's listing. */
export const ADVERTISE_MS = 2000;
/** A listing not repeated for this long is gone (its host left or lost connection). */
export const LISTING_TTL_MS = 6000;

export interface Listing {
  room: string;
  players: number;
  hostName: string;
  map: string;
  max: number;
}

/** Listings come from other players' browsers, so check the shape before trusting them. */
export function parseListing(data: unknown): Listing | null {
  if (!data || typeof data !== 'object') return null;
  const { room, players, hostName, map, max } = data as Record<string, unknown>;
  if (typeof room !== 'string' || !/^[a-z0-9-]{1,32}$/.test(room)) return null;
  if (typeof players !== 'number' || !Number.isInteger(players) || players < 1 || players > 64) return null;
  if (typeof max !== 'number' || !Number.isInteger(max) || max < 1 || max > 64) return null;
  return {
    room,
    players,
    max,
    hostName: typeof hostName === 'string' ? hostName.slice(0, 20) : 'Someone',
    map: typeof map === 'string' ? map.slice(0, 32) : '',
  };
}

/** Live listings by room, expiring after LISTING_TTL_MS without an update. */
export class Listings {
  private readonly byRoom = new Map<string, { listing: Listing; seenAt: number }>();

  upsert(listing: Listing, now: number) {
    this.byRoom.set(listing.room, { listing, seenAt: now });
  }

  /** Live listings, biggest match first. */
  live(now: number): Listing[] {
    const live: Listing[] = [];
    for (const [room, { listing, seenAt }] of this.byRoom) {
      if (now - seenAt > LISTING_TTL_MS) this.byRoom.delete(room);
      else live.push(listing);
    }
    return live.sort(byBest);
  }
}

/** Most players first; ties go to the lower room id, so everyone agrees on the order. */
function byBest(a: Listing, b: Listing) {
  return b.players - a.players || (a.room < b.room ? -1 : a.room > b.room ? 1 : 0);
}

/** The match Quick match should join: the fullest one that still has room, other than `exclude`. */
export function bestMatch(listings: readonly Listing[], exclude?: string | null): Listing | null {
  return [...listings].filter((l) => l.room !== exclude && l.players < l.max).sort(byBest)[0] ?? null;
}

/**
 * Whether a player alone in a match Quick match created should move to `other` instead. Two players who Quick
 * match at the same moment can each create a match before seeing the other's; this merges them. Equal-sized
 * matches resolve by room id, so the two never swap places.
 */
export function shouldMerge(mine: Listing, other: Listing): boolean {
  if (other.room === mine.room || other.players >= other.max) return false;
  return other.players > mine.players || (other.players === mine.players && other.room < mine.room);
}

export type LobbyRole = 'host' | 'standby' | 'reserve' | 'none';

/**
 * The host is the lowest peer id in the match. The standby (next in line) and the reserve (after that) keep a
 * lobby connection warm, so even two hosts leaving in a row hand over to someone already in the lobby.
 */
export function lobbyRole(selfId: string, peerIds: readonly string[]): LobbyRole {
  if (!selfId) return 'none';
  const order = [selfId, ...peerIds].sort();
  const rank = order.indexOf(selfId);
  return (['host', 'standby', 'reserve'] as const)[rank] ?? 'none';
}

type Room = ReturnType<typeof joinRoom>;

export class Lobby {
  /** When we started listening; a quick match waits a few seconds from here before giving up on finding one. */
  readonly startedAt = performance.now();
  private readonly room: Room | null;
  private readonly listings = new Listings();
  /** When another player last advertised each room (our own adverts don't count). */
  private readonly heard = new Map<string, number>();
  private readonly send: ((listing: Listing, options?: { target: string }) => Promise<unknown>) | null = null;
  private advert: (() => Listing | null) | null = null;
  private readonly timer: ReturnType<typeof setInterval>;
  private closed = false;

  constructor() {
    // Without a secure context there is no WebRTC (see Session); the lobby just stays empty
    this.room = (globalThis.isSecureContext ?? true) ? joinRoom({ appId: APP_ID, ...turnConfig() }, LOBBY_ROOM) : null;
    if (this.room) {
      const action = this.room.makeAction<Listing>('match');
      this.send = (listing, options) => action.send(listing, options);
      action.onMessage((data) => {
        const listing = parseListing(data);
        if (!listing || this.closed) return;
        this.listings.upsert(listing, performance.now());
        this.heard.set(listing.room, performance.now());
      });
      // Newcomers hear about our match straight away instead of waiting for the next repeat
      this.room.onPeerJoin(({ peerId }) => this.announce(peerId));
      this.room.onError((error) => console.warn(`[lobby] ${error.code}: ${error.message}`));
    }
    this.timer = setInterval(() => this.announce(), ADVERTISE_MS);
  }

  /** Matches currently advertised by other players (and by us, if we host one). */
  live(): Listing[] {
    return this.listings.live(performance.now());
  }

  /** Milliseconds since another player advertised `room` (Infinity if never). */
  silentFor(room: string) {
    return performance.now() - (this.heard.get(room) ?? -Infinity);
  }

  get peerCount() {
    return this.room ? Object.keys(this.room.getPeers()).length : 0;
  }

  /** Start (or update) advertising a match; `get` is read on every repeat so the player count stays current. */
  advertise(get: (() => Listing | null) | null) {
    const wasAdvertising = !!this.advert;
    this.advert = get;
    if (get && !wasAdvertising) this.announce();
  }

  leave() {
    this.closed = true;
    clearInterval(this.timer);
    void this.room?.leave();
  }

  private announce(target?: string) {
    const listing = this.advert?.();
    if (!listing || !this.send || this.closed) return;
    // Our own listing counts too, so the match list and Quick match see it without a round trip
    this.listings.upsert(listing, performance.now());
    void this.send(listing, target ? { target } : undefined).catch(() => {});
  }
}
