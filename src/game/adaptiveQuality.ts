export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';
export type GraphicsPreference = 'auto' | GraphicsQuality;

// Keep the pixel cost ordered even on 1x displays. The previous Medium
// preset forced 1.25x on those screens, more pixels than High.
export function renderDpr(quality: GraphicsQuality, deviceDpr: number): number {
  const native = Number.isFinite(deviceDpr) ? Math.max(1, deviceDpr) : 1;
  switch (quality) {
    case 'ultra': return Math.min(native * 1.05, 1.75);
    case 'high': return Math.min(native, 1.5);
    case 'medium': return Math.min(native * 0.9, 1.2);
    case 'low': return Math.min(native * 0.75, 1);
  }
}

const WINDOW_SECONDS = 3;
const SETTLE_SECONDS = 2;
const MAX_FRAME_MS = 10000;
// A one-second burst can straddle two buckets and appear in four overlapping
// reports. Require one further slow report before reducing quality.
const SLOW_REPORTS = WINDOW_SECONDS + 2;
const FAST_REPORTS = 10;
const RECOVERY_DELAY = 30;

class FrameBucket {
  readonly histogram = new Uint32Array(MAX_FRAME_MS + 1);
  seconds = 0;
  frames = 0;

  clear() {
    this.histogram.fill(0);
    this.seconds = 0;
    this.frames = 0;
  }
}

export interface FrameReport {
  frames: number;
  seconds: number;
  averageFps: number;
  p95Ms: number;
  quality: GraphicsQuality;
  nextQuality: GraphicsQuality;
}

/** One sample per active frame. No per-frame arrays, sorting or store updates. */
export class AdaptiveQuality {
  private readonly buckets = Array.from({length: WINDOW_SECONDS}, () => new FrameBucket());
  private cursor = 0;
  private ready = 0;
  private warmup = SETTLE_SECONDS;
  private slow = 0;
  private fast = 0;
  private recovery = 0;

  // Discard timing across menus, background tabs, and renderer changes.
  // A short pause shouldn't remove the post-downgrade recovery delay.
  reset() {
    this.buckets[this.cursor].clear();
    this.ready = this.slow = this.fast = 0;
    this.warmup = SETTLE_SECONDS;
  }

  sample(dt: number, quality: GraphicsQuality, automatic=true): FrameReport | null {
    if (!Number.isFinite(dt) || dt <= 0) return null;
    if (automatic && dt >= 3) {
      this.reset();
      return null;
    }
    this.recovery = Math.max(0, this.recovery - dt);
    if (this.warmup > 0) {
      this.warmup -= dt;
      return null;
    }

    const current = this.buckets[this.cursor];
    current.seconds += dt;
    current.frames++;
    current.histogram[Math.min(MAX_FRAME_MS,Math.round(dt * 1000))]++;
    if (current.seconds < 1) return null;

    this.ready = Math.min(WINDOW_SECONDS, this.ready + 1);
    const report = this.ready === WINDOW_SECONDS ? this.evaluate(quality) : null;
    this.cursor = (this.cursor + 1) % WINDOW_SECONDS;
    this.buckets[this.cursor].clear();
    if (report && !automatic) report.nextQuality=quality;
    if (report && report.nextQuality !== quality) this.reset();
    return report;
  }

  private evaluate(quality: GraphicsQuality): FrameReport {
    let frames = 0, seconds = 0;
    for (const bucket of this.buckets) {
      frames += bucket.frames;
      seconds += bucket.seconds;
    }
    let rank = Math.ceil(frames * .95);
    let p95Ms = 0;
    for (; p95Ms < MAX_FRAME_MS; p95Ms++) {
      for (const bucket of this.buckets) rank -= bucket.histogram[p95Ms];
      if (rank <= 0) break;
    }

    const averageFps = frames / seconds;
    const overloaded = quality === 'ultra' ? averageFps < 55 || p95Ms > 22 : quality === 'high'
      ? averageFps < 43 || p95Ms > 27
      : averageFps < 28 || p95Ms > 40;
    const headroom = quality === 'low'
      ? averageFps >= 44 && p95Ms <= 24
      : averageFps >= 55 && p95Ms <= 20;

    this.slow = quality !== 'low' && overloaded ? this.slow + 1 : 0;
    this.fast = (quality === 'low' || quality === 'medium' || (quality === 'high' && averageFps >= 85 && p95Ms <= 13)) && headroom ? this.fast + 1 : 0;
    let nextQuality = quality;
    if (this.slow >= SLOW_REPORTS) {
      nextQuality = quality === 'ultra' ? 'high' : quality === 'high' ? 'medium' : 'low';
      this.recovery = RECOVERY_DELAY;
    } else if (this.fast >= FAST_REPORTS && this.recovery === 0) {
      nextQuality = quality === 'low' ? 'medium' : quality === 'medium' ? 'high' : 'ultra';
    }
    return {frames, seconds, averageFps, p95Ms, quality, nextQuality};
  }
}
