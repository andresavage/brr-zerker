// [pwafix] Keeps the WebGL canvas exactly the size of its fixed, full-screen container.
//
// An iOS Home Screen app reports window.innerWidth/innerHeight stale at launch and right after a rotation, and may fire
// `resize` before the new size settles or not at all. Sizing from those left the canvas at its portrait size in
// landscape (game on the left ~46%, bare background behind the buttons on the right). So the size comes from the
// container's own box, the same box the fixed touch layer and HUD get, and it is re-checked on every event that might
// mean a new size plus once per frame, where it costs two layout reads and a compare.

/** Device pixels per CSS pixel, capped at 2 so phones don't render 3x buffers. */
export const MAX_PIXEL_RATIO = 2;

export const pixelRatio = (devicePixelRatio: number) => Math.min(devicePixelRatio || 1, MAX_PIXEL_RATIO);

/** Vertical FOV (degrees) that keeps a fixed horizontal FOV at this aspect, so wider screens see more, not zoom in. */
export function verticalFov(horizontalFovDeg: number, aspect: number): number {
  const halfWidth = Math.tan((horizontalFovDeg * Math.PI) / 360);
  return (360 / Math.PI) * Math.atan(halfWidth / aspect);
}

export interface Measurable {
  readonly clientWidth: number;
  readonly clientHeight: number;
}

export type ApplySize = (width: number, height: number, pixelRatio: number) => void;

export class CanvasFit {
  width = 0;
  height = 0;
  pixelRatio = 0;

  constructor(
    private readonly container: Measurable,
    private readonly apply: ApplySize,
    private readonly readPixelRatio: () => number = () => pixelRatio(globalThis.devicePixelRatio),
  ) {}

  /** Re-measures; calls `apply` only when the size or pixel ratio changed. Returns whether it did. Allocation-free. */
  readonly check = (): boolean => {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    const ratio = this.readPixelRatio();
    // Hidden or mid-layout (zero size): keep the last good size
    if (!w || !h) return false;
    if (w === this.width && h === this.height && ratio === this.pixelRatio) return false;
    this.width = w;
    this.height = h;
    this.pixelRatio = ratio;
    this.apply(w, h, ratio);
    return true;
  };

  /** Re-check on everything that can mean a new size. The per-frame check() catches whatever these miss. */
  listen(target: HTMLElement): void {
    const check = () => {
      this.check();
    };
    for (const type of ['resize', 'orientationchange', 'pageshow']) window.addEventListener(type, check);
    window.visualViewport?.addEventListener('resize', check);
    document.addEventListener('visibilitychange', check);
    if (typeof ResizeObserver !== 'undefined') new ResizeObserver(check).observe(target);
  }
}
