/** HTML overlay: crosshair, speedometer, frame rate, and the click-to-play screen. */
export class Hud {
  private readonly speed = document.querySelector<HTMLElement>('#speed')!;
  private readonly fps = document.querySelector<HTMLElement>('#fps')!;
  private readonly overlay = document.querySelector<HTMLElement>('#overlay')!;
  private frames = 0;
  private elapsed = 0;

  setLocked(locked: boolean) {
    this.overlay.hidden = locked;
  }

  update(dt: number, horizontalSpeed: number) {
    this.speed.textContent = `${horizontalSpeed.toFixed(1)} m/s`;
    this.frames++;
    this.elapsed += dt;
    if (this.elapsed >= 0.5) {
      this.fps.textContent = `${Math.round(this.frames / this.elapsed)} fps`;
      this.frames = 0;
      this.elapsed = 0;
    }
  }
}
