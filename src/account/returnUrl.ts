/** Query params Auth0 appends to the callback URL. */
const AUTH_PARAMS = ['code', 'state', 'error', 'error_description'];
/** How long a saved return URL stays valid; a login round trip takes seconds. */
const MAX_AGE_MS = 10 * 60 * 1000;

export interface SavedReturn {
  href: string;
  at: number;
}

export function isAuthCallback(href: string): boolean {
  const params = new URL(href).searchParams;
  return params.has('state') && (params.has('code') || params.has('error'));
}

/**
 * The URL to show after coming back from Auth0: the callback URL without Auth0's query params, plus the `#room`
 * hash the player left from (Auth0 redirects drop the hash). Only same-page, recent saves are trusted.
 */
export function restoredUrl(href: string, saved: SavedReturn | null, now: number): string {
  const url = new URL(href);
  for (const param of AUTH_PARAMS) url.searchParams.delete(param);
  if (saved && !url.hash && now - saved.at < MAX_AGE_MS) {
    const back = safeUrl(saved.href, url);
    if (back && back.pathname === url.pathname) url.hash = back.hash;
  }
  return url.toString();
}

/** `target` parsed against `base`, or null if it points at another origin. */
export function safeUrl(target: string, base: URL): URL | null {
  try {
    const url = new URL(target, base);
    return url.origin === base.origin ? url : null;
  } catch {
    return null;
  }
}
