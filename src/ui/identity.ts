/** Room id from the URL hash (an invite link), or null when the page was opened without one. */
export function roomFromUrl(): string | null {
  const existing = location.hash.slice(1).replace(/[^a-z0-9-]/gi, '');
  return existing ? existing.toLowerCase() : null;
}

/** A fresh random match id. */
export function newRoomId(): string {
  return Math.random().toString(36).slice(2, 8);
}

/** Keeps the URL hash on the current match, so the page URL (and Invite) is always the right link. */
export function setRoomInUrl(roomId: string) {
  history.replaceState(null, '', `#${roomId}`);
}
