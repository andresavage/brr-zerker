/**
 * Optional accounts and coins.
 *
 * Guests play exactly as before; coins they earn are kept in this browser. Logging in (Auth0) saves coins to the API
 * in server/, and the first login claims the guest coins once. Without the VITE_AUTH0_* / VITE_API_URL settings the
 * login UI stays hidden. Game code only needs `account.init()` and `account.awardCoins(...)`.
 */
import type { Auth0Client, User } from '@auth0/auth0-spa-js';
import './account.css';
import { CoinsApi } from './api';
import { CoinBatcher } from './coinBatcher';
import { readAccountConfig, type AccountConfig } from './config';
import { guestCoins } from './guestCoins';
import { isAuthCallback, restoredUrl, safeUrl, type SavedReturn } from './returnUrl';
import { AccountWidget, type AccountView } from './widget';

const FLUSH_INTERVAL_MS = 2000;
const MAX_GUEST_CLAIM = 500;
const RETURN_KEY = 'brr-zerker.auth.return';
/** Auth0 errors that mean the session is gone and the player has to log in again. */
const SESSION_ERRORS = new Set(['login_required', 'missing_refresh_token', 'invalid_grant', 'consent_required']);

interface AppState {
  returnTo?: string;
}

const config = readAccountConfig();

// Runs on import, before the game reads location.hash (the multiplayer room id): coming back from Auth0, the URL
// has ?code&state and no #room. Put the room back and strip Auth0's params now; the SDK gets the original URL later.
const callbackUrl = config && isAuthCallback(location.href) ? location.href : null;
if (config) {
  const saved = takeSavedReturn();
  if (callbackUrl || saved) {
    const clean = restoredUrl(location.href, saved, Date.now());
    if (clean !== location.href) history.replaceState(history.state, '', clean);
  }
}

let mode: 'off' | 'loading' | 'guest' | 'user' = config ? 'loading' : 'off';
let auth0: Auth0Client | null = null;
let api: CoinsApi | null = null;
let widget: AccountWidget | null = null;
let userName = '';
let serverCoins: number | null = null;
let flushTimer: number | undefined;
let leaving = false;
/** Coins earned before we know whether the player is logged in. */
const early: [number, string][] = [];

const batcher = new CoinBatcher(
  (amount, reason) => api!.award(amount, reason, leaving),
  (coins) => {
    serverCoins = coins;
    render();
  },
);

export const account = {
  /** Mounts the account UI and, if configured, restores the Auth0 session in the background. Never blocks the game. */
  init() {
    if (widget) return;
    widget = new AccountWidget();
    widget.onLogin = () => void login();
    widget.onLogout = () => void logout();
    render();
    if (config) {
      start(config).catch((error) => {
        console.warn('[account] login unavailable, playing as guest', error);
        becomeGuest();
      });
    }
  },

  /** Awards coins (e.g. 1 per snowball hit). Sent to the API in batches when logged in, kept locally otherwise. */
  awardCoins(amount: number, reason = 'snowball-hit') {
    if (!(amount >= 1)) return;
    if (mode === 'loading') early.push([amount, reason]);
    else if (mode === 'user') batcher.add(amount, reason);
    else guestCoins.add(amount);
    render();
  },

  get loggedIn() {
    return mode === 'user';
  },
};

async function start(cfg: AccountConfig) {
  const { createAuth0Client } = await import('@auth0/auth0-spa-js');
  auth0 = await createAuth0Client({
    domain: cfg.domain,
    clientId: cfg.clientId,
    authorizationParams: { audience: cfg.audience, redirect_uri: location.origin + location.pathname },
    // Safari's ITP blocks the third-party cookies that iframe-based silent auth needs. Rotating refresh tokens,
    // cached in localStorage, keep the session across reloads without that iframe.
    useRefreshTokens: true,
    useRefreshTokensFallback: false,
    cacheLocation: 'localstorage',
  });
  api = new CoinsApi(cfg.apiUrl, getToken);

  if (callbackUrl) {
    try {
      const { appState } = await auth0.handleRedirectCallback<AppState>(callbackUrl);
      restoreReturnTo(appState?.returnTo);
    } catch (error) {
      console.warn('[account] login callback failed', error);
    }
  }

  if (await auth0.isAuthenticated()) await becomeUser();
  else becomeGuest();
}

function becomeGuest() {
  if (mode === 'off') return;
  mode = 'guest';
  for (const [amount] of early.splice(0)) guestCoins.add(amount);
  render();
}

async function becomeUser() {
  userName = displayName(await auth0!.getUser());
  mode = 'user';
  for (const [amount, reason] of early.splice(0)) batcher.add(amount, reason);
  render();
  startFlushing();

  try {
    const profile = await api!.me(userName);
    userName = profile.name;
    serverCoins = profile.coins;
    render();
  } catch (error) {
    console.warn('[account] could not load coins', error);
  }
  await claimGuestCoins();
}

/** Moves coins earned as a guest into the account, once per account (the API answers 409 after that). */
async function claimGuestCoins() {
  const local = guestCoins.get();
  if (mode !== 'user' || local < 1) return;
  const result = await api!.award(Math.min(local, MAX_GUEST_CLAIM), 'guest-claim');
  if (result.ok || result.status === 409) guestCoins.clear();
  if (result.coins !== undefined) serverCoins = result.coins;
  render();
}

async function getToken() {
  try {
    const token = await auth0!.getTokenSilently();
    if (!token) throw new Error('no access token');
    return token;
  } catch (error) {
    if (SESSION_ERRORS.has((error as { error?: string }).error ?? '')) sessionLost();
    throw error;
  }
}

/** The refresh token expired or was revoked: keep unsent coins locally and fall back to guest. */
function sessionLost() {
  if (mode !== 'user') return;
  stopFlushing();
  guestCoins.add(batcher.drain());
  serverCoins = null;
  mode = 'guest';
  render();
}

async function login() {
  if (!auth0) return;
  saveReturn();
  await auth0.loginWithRedirect<AppState>({ appState: { returnTo: location.href } });
}

async function logout() {
  if (!auth0) return;
  stopFlushing();
  await batcher.flush().catch(() => {});
  saveReturn();
  await auth0.logout({ logoutParams: { returnTo: location.origin + location.pathname } });
}

function startFlushing() {
  stopFlushing();
  flushTimer = window.setInterval(() => void batcher.flush(), FLUSH_INTERVAL_MS);
  document.addEventListener('visibilitychange', onVisibilityChange);
}

function stopFlushing() {
  window.clearInterval(flushTimer);
  document.removeEventListener('visibilitychange', onVisibilityChange);
}

/** Send what's pending when the tab is hidden or closed; keepalive lets the request outlive the page. */
function onVisibilityChange() {
  leaving = document.visibilityState === 'hidden';
  if (leaving) void batcher.flush();
}

function render() {
  if (!widget) return;
  let view: AccountView;
  if (mode === 'loading') view = { kind: 'loading' };
  else if (mode === 'user') {
    view = { kind: 'user', name: userName, coins: serverCoins === null ? null : serverCoins + batcher.pendingTotal };
  } else view = { kind: 'guest', coins: guestCoins.get(), canLogin: mode === 'guest' };
  widget.render(view);
}

/** Short public name for the leaderboard; never a full email address. */
function displayName(user: User | undefined) {
  const raw = user?.given_name || user?.nickname || user?.name || user?.email || 'Player';
  return raw.split('@')[0].trim().slice(0, 32) || 'Player';
}

/** appState is the SDK's record of where the player was; the early restore above usually got there first. */
function restoreReturnTo(returnTo: string | undefined) {
  const target = returnTo ? safeUrl(returnTo, new URL(location.href)) : null;
  if (target?.hash && !location.hash && target.pathname === location.pathname) {
    history.replaceState(history.state, '', target.hash);
  }
}

function saveReturn() {
  try {
    const saved: SavedReturn = { href: location.href, at: Date.now() };
    sessionStorage.setItem(RETURN_KEY, JSON.stringify(saved));
  } catch {
    // Without storage the room comes back via appState after login, but not after logout
  }
}

function takeSavedReturn(): SavedReturn | null {
  try {
    const raw = sessionStorage.getItem(RETURN_KEY);
    sessionStorage.removeItem(RETURN_KEY);
    const saved = raw ? (JSON.parse(raw) as SavedReturn) : null;
    return typeof saved?.href === 'string' && typeof saved.at === 'number' ? saved : null;
  } catch {
    return null;
  }
}
