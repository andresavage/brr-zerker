// [pwa] Installable app: registers the service worker (public/sw.js) in production builds on secure contexts. It is
// loaded by its own <script> in index.html, so the game itself does not depend on it.
//
// A new version never takes over on its own: a small "Update available" toast appears, and only tapping it swaps in the
// new worker and reloads, so a running match is never cut off. (The page is fetched network-first, so a plain reload or
// relaunch already runs the newest deploy; the toast just refreshes the offline copy.)

const TOAST_ID = 'pwa-update';

export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !window.isSecureContext || !('serviceWorker' in navigator)) return;
  const sw = navigator.serviceWorker;
  // Reload only for an update the player asked for, not when the very first worker takes control
  let reloadOnChange = false;
  sw.addEventListener('controllerchange', () => {
    if (!reloadOnChange) return;
    reloadOnChange = false;
    location.reload();
  });

  const start = async (): Promise<void> => {
    try {
      // Relative URL: the worker and its scope are the folder the game is served from (/brr-zerker/ on GitHub Pages)
      const reg = await sw.register('./sw.js', { scope: './' });
      const offer = (worker: ServiceWorker | null): void => {
        // No controller means this is the first install, not an update
        if (!worker || !sw.controller) return;
        showUpdateToast(() => {
          reloadOnChange = true;
          worker.postMessage('skip-waiting');
        });
      };
      offer(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const worker = reg.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed') offer(worker);
        });
      });
      // A Home Screen app is resumed rather than reloaded, so look for a new version whenever it comes back
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      });
    } catch (err) {
      console.warn('[pwa] service worker registration failed', err);
    }
  };
  if (document.readyState === 'complete') void start();
  else window.addEventListener('load', () => void start(), { once: true });
}

function showUpdateToast(onAccept: () => void): void {
  if (document.getElementById(TOAST_ID)) return;
  const toast = document.createElement('div');
  toast.id = TOAST_ID;
  Object.assign(toast.style, {
    position: 'fixed',
    top: 'max(10px, env(safe-area-inset-top))',
    left: '50%',
    transform: 'translateX(-50%)',
    zIndex: '10000',
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
    padding: '4px',
    borderRadius: '999px',
    background: 'linear-gradient(#5fb8f0, #1f7fc4)',
    boxShadow: '0 4px 0 #0f4f80, 0 6px 14px rgba(15, 79, 128, 0.35)',
    font: "700 14px ui-rounded, 'SF Pro Rounded', 'Arial Rounded MT Bold', system-ui, sans-serif",
    whiteSpace: 'nowrap',
  });
  const button = (label: string, title: string): HTMLButtonElement => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.title = title;
    Object.assign(b.style, {
      font: 'inherit',
      color: '#ffffff',
      background: 'transparent',
      border: '0',
      padding: '6px 12px',
      cursor: 'pointer',
    });
    return b;
  };
  const refresh = button('Update available, tap to refresh', 'Load the new version');
  const close = button('✕', 'Not now');
  close.style.padding = '6px 10px';
  close.style.opacity = '0.8';
  toast.append(refresh, close);
  // Keep taps on the toast away from the game's own input (pointer lock, throwing)
  for (const type of ['pointerdown', 'mousedown', 'touchstart', 'click']) {
    toast.addEventListener(type, (e) => e.stopPropagation());
  }
  refresh.addEventListener('click', () => {
    refresh.disabled = true;
    refresh.textContent = 'Updating…';
    onAccept();
  });
  close.addEventListener('click', () => toast.remove());
  document.body.append(toast);
}

registerServiceWorker();
