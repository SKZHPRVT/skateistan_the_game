export class FixedStepLoop {
  private accumulator = 0;
  private lastTime = 0;
  private running = false;
  private readonly fixedDt = 1 / 120;
  private readonly maxFrameDt = 0.05;

  constructor(
    private readonly onFixedStep: (dt: number) => void,
    private readonly onRender: (alpha: number, elapsedSec: number) => void
  ) {}

  public start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = performance.now();
    const tick = (now: number) => {
      if (!this.running) return;
      requestAnimationFrame(tick);

      const rawDt = Math.min((now - this.lastTime) / 1000, this.maxFrameDt);
      this.lastTime = now;
      this.accumulator += rawDt;

      let steps = 0;
      while (this.accumulator >= this.fixedDt && steps < 8) {
        this.onFixedStep(this.fixedDt);
        this.accumulator -= this.fixedDt;
        steps++;
      }

      const alpha = this.accumulator / this.fixedDt;
      this.onRender(alpha, now / 1000);
    };
    requestAnimationFrame(tick);
  }

  public stop() {
    this.running = false;
  }
}
