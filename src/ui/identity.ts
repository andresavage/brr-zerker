/** Room id from the URL hash, creating one if missing, so the page URL is the invite link. */
export function roomFromUrl(): string {
  const existing = location.hash.slice(1).replace(/[^a-z0-9-]/gi, '');
  if (existing) return existing.toLowerCase();
  const id = Math.random().toString(36).slice(2, 8);
  history.replaceState(null, '', `#${id}`);
  return id;
}
