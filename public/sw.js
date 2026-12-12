// [pwa] Brr-zerker's service worker, registered by src/pwa.ts (production builds only). The build fills in BUILD and
// PRECACHE below (vite.config.ts, serviceWorkerPrecache), so every deploy that changes a file ships a new worker.
//
// - The page itself (navigations): network first, so a deploy shows up on the next load; the cached copy is used
//   when offline or when the network takes too long.
// - Everything else in the app (hashed JS/CSS with the Rapier WASM inside, announcer clips, icons): cache first.
// - Left alone: other origins (Nostr relays, STUN/TURN, Auth0, the coins API), anything but GET, range requests and
//   presentation/ (the pitch deck, always straight from the network). WebSockets and WebRTC never reach a worker.
// - A new version waits until the player taps "Update available" (src/pwa.ts), so a running match is never cut off.

const BUILD = 'dev';
const PRECACHE = [];

const PREFIX = 'brr-zerker-';
const CACHE = PREFIX + BUILD;
/** e.g. https://lmartins18.github.io/brr-zerker/ - the app shell (index.html) is cached under this URL. */
const SCOPE = self.registration.scope;
/** Past this, a navigation gives up on the network and uses the cached page (the network copy still refreshes it). */
const NETWORK_TIMEOUT_MS = 4000;

/** Path inside the app, e.g. "assets/index-abc123.js"; null when the URL is not ours to handle. */
function appPath(url) {
  if (!url.startsWith(SCOPE)) return null;
  const path = url.slice(SCOPE.length).replace(/[?#].*$/, '');
  return path === 'presentation' || path.startsWith('presentation/') ? null : path;
}

/** Vite's content-hashed output: the same name always means the same bytes. */
const isHashed = (path) => path.startsWith('assets/');
/** Fetched at runtime and safe to keep (a lazily loaded chunk, a clip that was not in the list). */
const isRuntimeCacheable = (path) => path.startsWith('assets/') || path.startsWith('audio/');

/** A response a navigation can be answered with (a redirected one would be refused). */
function storable(res) {
  if (!res.redirected) return res;
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: res.headers });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      const previous = (await caches.keys()).filter((name) => name.startsWith(PREFIX) && name !== CACHE);
      await Promise.all(
        PRECACHE.map(async (path) => {
          const url = new URL(path, SCOPE).href;
          if (isHashed(path)) {
            // Unchanged hashed files are copied over from the previous version instead of downloaded again
            for (const name of previous) {
              const hit = await (await caches.open(name)).match(url, { ignoreVary: true });
              if (hit) return cache.put(url, hit);
            }
          }
          const res = await fetch(url, { cache: 'no-cache' });
          if (!res.ok) throw new Error(`precache ${path}: HTTP ${res.status}`);
          await cache.put(url, storable(res));
        }),
      );
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((n) => n.startsWith(PREFIX) && n !== CACHE).map((n) => caches.delete(n)));
      await self.clients.claim();
    })(),
  );
});

// src/pwa.ts sends this when the player taps the update toast
self.addEventListener('message', (event) => {
  if (event.data === 'skip-waiting') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.headers.has('range')) return;
  const path = appPath(req.url);
  if (path === null) return;
  if (req.mode === 'navigate') {
    event.respondWith(networkFirst(req, path));
    return;
  }
  event.respondWith(cacheFirst(req, path));
});

async function networkFirst(req, path) {
  const cache = await caches.open(CACHE);
  const network = fetch(req).then(async (res) => {
    if (res.ok && (path === '' || path === 'index.html')) await cache.put(SCOPE, storable(res.clone()));
    return res;
  });
  network.catch(() => {});
  const cached = await cache.match(SCOPE, { ignoreVary: true });
  if (!cached) return network;
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error('timeout')), NETWORK_TIMEOUT_MS);
  });
  try {
    return await Promise.race([network, timeout]);
  } catch {
    return cached;
  } finally {
    clearTimeout(timer);
  }
}

async function cacheFirst(req, path) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req, { ignoreVary: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok && res.type === 'basic' && isRuntimeCacheable(path)) {
    cache.put(req, res.clone()).catch(() => {});
  }
  return res;
}
