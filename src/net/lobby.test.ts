import { describe, expect, it, vi } from 'vitest';

vi.mock('trystero', () => ({ joinRoom: () => ({}) }));

const { bestMatch, Listings, LISTING_TTL_MS, lobbyRole, parseListing, shouldMerge } = await import('./lobby');

const listing = (room: string, players: number, max = 8) => ({ room, players, max, hostName: 'Host', map: 'Igloo Yard' });

describe('Listings', () => {
  it('drops a listing once its host stops repeating it', () => {
    const listings = new Listings();
    listings.upsert(listing('a', 2), 0);
    listings.upsert(listing('b', 1), 1000);
    expect(listings.live(LISTING_TTL_MS).map((l) => l.room)).toEqual(['a', 'b']);
    expect(listings.live(LISTING_TTL_MS + 500).map((l) => l.room)).toEqual(['b']);
    // A repeat keeps it alive, and the newest player count wins
    listings.upsert(listing('b', 3), LISTING_TTL_MS + 600);
    expect(listings.live(LISTING_TTL_MS * 2)).toEqual([listing('b', 3)]);
  });
});

describe('bestMatch', () => {
  it('picks the fullest match that still has room', () => {
    const all = [listing('a', 2), listing('b', 8), listing('c', 5), listing('d', 1)];
    expect(bestMatch(all)?.room).toBe('c');
  });

  it('breaks ties by room id so every searcher picks the same match', () => {
    expect(bestMatch([listing('z', 3), listing('m', 3)])?.room).toBe('m');
  });

  it('skips the match we are already in, and returns null when nothing is open', () => {
    expect(bestMatch([listing('a', 3), listing('b', 2)], 'a')?.room).toBe('b');
    expect(bestMatch([listing('a', 8)])).toBeNull();
    expect(bestMatch([])).toBeNull();
  });
});

describe('shouldMerge', () => {
  it('moves a lone player into a busier match, and settles equal ones by room id without swapping', () => {
    expect(shouldMerge(listing('m', 1), listing('z', 2))).toBe(true);
    expect(shouldMerge(listing('m', 1), listing('a', 1))).toBe(true);
    expect(shouldMerge(listing('a', 1), listing('m', 1))).toBe(false);
    expect(shouldMerge(listing('m', 1), listing('z', 8))).toBe(false);
    expect(shouldMerge(listing('m', 1), listing('m', 3))).toBe(false);
  });
});

describe('lobbyRole (host election)', () => {
  it('makes the lowest peer id the host, then the standby and reserve', () => {
    expect(lobbyRole('b', ['c', 'd', 'e'])).toBe('host');
    expect(lobbyRole('c', ['b', 'd', 'e'])).toBe('standby');
    expect(lobbyRole('d', ['b', 'c', 'e'])).toBe('reserve');
    expect(lobbyRole('e', ['b', 'c', 'd'])).toBe('none');
    expect(lobbyRole('solo', [])).toBe('host');
  });

  it('re-elects when the host leaves', () => {
    const members = ['b', 'c', 'd'];
    const others = (self: string, present: string[]) => present.filter((id) => id !== self);
    const after = members.filter((id) => id !== 'b');
    expect(after.map((id) => lobbyRole(id, others(id, after)))).toEqual(['host', 'standby']);
  });

  it('waits for our own id before taking a role', () => {
    expect(lobbyRole('', ['b'])).toBe('none');
  });
});

describe('parseListing', () => {
  it('accepts a well-formed listing and rejects junk from other browsers', () => {
    expect(parseListing(listing('abc123', 2))).toEqual(listing('abc123', 2));
    expect(parseListing({ ...listing('abc', 2), hostName: 'x'.repeat(50) })?.hostName).toHaveLength(20);
    expect(parseListing({ ...listing('ABC <b>', 2) })).toBeNull();
    expect(parseListing({ ...listing('abc', 0) })).toBeNull();
    expect(parseListing({ room: 'abc' })).toBeNull();
    expect(parseListing('nope')).toBeNull();
    expect(parseListing(null)).toBeNull();
  });
});
