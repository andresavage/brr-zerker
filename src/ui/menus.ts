// Menu flow: Start → (Play) → Locker → Ready → game. Esc goes back a step.

import { createStartScreen } from './startScreen';
import { createLocker } from './locker';
import type { Loadout } from './loadout';

export interface MenusOptions {
  onPlay(name: string, loadout: Loadout): void;
  onParty?(button: HTMLButtonElement): void;
}

export interface Menus {
  /** True while any menu covers the game. */
  readonly open: boolean;
}

export function createMenus(opts: MenusOptions): Menus {
  let name = '';

  const start = createStartScreen({
    onPlay(n) {
      name = n;
      start.hide();
      locker.open('play');
    },
    onLocker() {
      start.hide();
      locker.open('edit');
    },
    onParty: opts.onParty,
  });

  const locker = createLocker({
    onBack() {
      locker.hide();
      start.show();
    },
    onReady(loadout) {
      locker.hide();
      enterPhoneFullscreen();
      opts.onPlay(name, loadout);
    },
  });

  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (locker.visible) {
      locker.hide();
      start.show();
    } else if (!start.visible) {
      start.show();
    }
  });

  return {
    get open() {
      return start.visible || locker.visible;
    },
  };
}

// On phones, go fullscreen + landscape when the match starts. Must run inside a
// tap handler. Unsupported on iPhone Safari, so failures are ignored.
function enterPhoneFullscreen() {
  if (!matchMedia('(pointer: coarse)').matches || document.fullscreenElement) return;
  document.documentElement
    .requestFullscreen?.()
    .then(() => (screen.orientation as ScreenOrientation & { lock?(o: string): Promise<void> }).lock?.('landscape'))
    .catch(() => {});
}
