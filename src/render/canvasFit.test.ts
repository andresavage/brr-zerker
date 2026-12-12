import { describe, expect, it } from 'vitest';
import { CanvasFit, pixelRatio, verticalFov } from './canvasFit';

function setup(ratio = 2) {
  const box = { clientWidth: 390, clientHeight: 844 };
  const calls: [number, number, number][] = [];
  let r = ratio;
  const fit = new CanvasFit(box, (w, h, pr) => calls.push([w, h, pr]), () => r);
  return { box, calls, fit, setRatio: (v: number) => (r = v) };
}

describe('CanvasFit', () => {
  it('applies the container size on the first check', () => {
    const { calls, fit } = setup();
    expect(fit.check()).toBe(true);
    expect(calls).toEqual([[390, 844, 2]]);
    expect([fit.width, fit.height, fit.pixelRatio]).toEqual([390, 844, 2]);
  });

  it('does nothing while the size is unchanged (the per-frame check is free)', () => {
    const { calls, fit } = setup();
    fit.check();
    for (let i = 0; i < 100; i++) expect(fit.check()).toBe(false);
    expect(calls).toHaveLength(1);
  });

  it('re-fits when the box changes without any event, e.g. a rotation iOS never reported', () => {
    const { box, calls, fit } = setup();
    fit.check();
    box.clientWidth = 844;
    box.clientHeight = 390;
    expect(fit.check()).toBe(true);
    expect(calls.at(-1)).toEqual([844, 390, 2]);
  });

  it('re-fits when only the pixel ratio changes', () => {
    const { calls, fit, setRatio } = setup();
    fit.check();
    setRatio(1);
    expect(fit.check()).toBe(true);
    expect(calls.at(-1)).toEqual([390, 844, 1]);
  });

  it('keeps the last good size while the box is zero (hidden or mid-layout)', () => {
    const { box, calls, fit } = setup();
    fit.check();
    box.clientHeight = 0;
    expect(fit.check()).toBe(false);
    expect(calls).toHaveLength(1);
    expect([fit.width, fit.height]).toEqual([390, 844]);
  });
});

describe('verticalFov', () => {
  it('keeps the horizontal FOV fixed', () => {
    for (const aspect of [844 / 390, 16 / 9, 1, 390 / 844]) {
      const v = verticalFov(100, aspect);
      const h = (360 / Math.PI) * Math.atan(Math.tan((v * Math.PI) / 360) * aspect);
      expect(h).toBeCloseTo(100, 9);
    }
  });

  it('is the horizontal FOV at aspect 1', () => {
    expect(verticalFov(100, 1)).toBeCloseTo(100, 9);
  });
});

describe('pixelRatio', () => {
  it('caps at 2 and defaults to 1', () => {
    expect(pixelRatio(3)).toBe(2);
    expect(pixelRatio(1.5)).toBe(1.5);
    expect(pixelRatio(0)).toBe(1);
  });
});
