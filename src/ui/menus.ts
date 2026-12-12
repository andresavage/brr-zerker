// Menu flow: Start → (Quick match) → Locker → Ready → game, or Start → Matches → (Join / Create) → Locker → Ready.
// Esc goes back a step.

import { createStartScreen } from './startScreen';
import { createLocker } from './locker';
import type { Loadout } from './loadout';
import { createMatchList, type MatchListOptions } from './matchList';

/** What Ready does: the primary button (Quick match, or resume/invite room), a listed match, or a new match. */
export type MatchChoice = { kind: 'play' } | { kind: 'join'; room: string } | { kind: 'create' };

export interface MenusOptions {
  onPlay(name: string, loadout: Loadout, choice: MatchChoice): void;
  onParty?(button: HTMLButtonElement): void;
  /** Live matches for the match list. */
  matches: MatchListOptions['matches'];
  /** Label for the start screen's primary button, e.g. Quick match or Play. */
  playLabel(): string;
}

export interface Menus {
  /** True while any menu covers the game. */
  readonly open: boolean;
  /** Re-reads the primary button's label (e.g. after Invite picked a room). */
  refresh(): void;
}

export function createMenus(opts: MenusOptions): Menus {
  let name = '';
  let choice: MatchChoice = { kind: 'play' };
  // Where the locker's Back (and Esc) returns to
  let lockerFrom: 'start' | 'matches' = 'start';

  const showStart = () => {
    start.setPlayLabel(opts.playLabel());
    start.show();
  };

  const openLocker = (from: 'start' | 'matches', next: MatchChoice) => {
    lockerFrom = from;
    choice = next;
    locker.open('play');
  };

  const lockerBack = () => {
    locker.hide();
    if (lockerFrom === 'matches') matchList.show();
    else showStart();
  };

  const start = createStartScreen({
    onPlay(n) {
      name = n;
      start.hide();
      openLocker('start', { kind: 'play' });
    },
    onMatches(n) {
      name = n;
      start.hide();
      matchList.show();
    },
    onLocker() {
      lockerFrom = 'start';
      start.hide();
      locker.open('edit');
    },
    onParty: opts.onParty,
  });

  start.setPlayLabel(opts.playLabel());

  const matchList = createMatchList({
    matches: opts.matches,
    onJoin(room) {
      matchList.hide();
      openLocker('matches', { kind: 'join', room });
    },
    onCreate() {
      matchList.hide();
      openLocker('matches', { kind: 'create' });
    },
    onBack() {
      matchList.hide();
      showStart();
    },
  });

  const locker = createLocker({
    onBack: lockerBack,
    onReady(loadout) {
      locker.hide();
      enterPhoneFullscreen();
      opts.onPlay(name, loadout, choice);
    },
  });

  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (locker.visible) {
      lockerBack();
    } else if (matchList.visible) {
      matchList.hide();
      showStart();
    } else if (!start.visible) {
      showStart();
    }
  });

  return {
    get open() {
      return start.visible || locker.visible || matchList.visible;
    },
    refresh() {
      start.setPlayLabel(opts.playLabel());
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
