import type {GraphicsQuality} from './adaptiveQuality';

export const CHECK_SECONDS = 60;
const EPSILON = 1e-8;
export const MAX_BUCKET_MS = 10000;

export interface CheckReport {
  scene: string;
  frames: number;
  seconds: number;
  fps: number;
  worstSecond: number;
  medianMs: number;
  p95Ms: number;
  longestMs: number;
  overBudget: number;
  tiers: GraphicsQuality[];
}

/** One active-play run. Keep the final interval intact, even if it crosses 60 s. */
export class DeviceBenchmark {
  private primed = false;
  private elapsed = 0;
  private frames = 0;
  private overBudget = 0;
  private longest = 0;
  private readonly histogram = new Uint32Array(MAX_BUCKET_MS + 1);
  private readonly completions = new Uint32Array(CHECK_SECONDS);
  private readonly tiers = new Set<GraphicsQuality>();

  // Skip the first interval across a boundary, including a hidden tab with no RAF.
  pause() { this.primed = false; }

  get seconds() { return Math.min(CHECK_SECONDS, Math.floor(this.elapsed + EPSILON)); }

  frame(dt: number, quality: GraphicsQuality) {
    if (this.seconds === CHECK_SECONDS || !Number.isFinite(dt) || dt <= 0) return;
    if (!this.primed) {
      this.primed = true;
      return;
    }
    this.elapsed += dt;
    this.frames++;
    this.longest = Math.max(this.longest, dt);
    if (dt > 1 / 30 + EPSILON) this.overBudget++;
    this.histogram[Math.min(MAX_BUCKET_MS, Math.round(dt * 1000))]++;
    this.tiers.add(quality);
    // Count actual frame completions in (0,1], (1,2], ... (59,60].
    // A multi-second stall leaves whole buckets empty.
    const index = Math.max(0, Math.ceil(this.elapsed - EPSILON) - 1);
    if (index < CHECK_SECONDS) this.completions[index]++;
  }

  private percentile(fraction: number) {
    let rank = Math.ceil(this.frames * fraction);
    for (let ms = 0; ms < MAX_BUCKET_MS; ms++) {
      rank -= this.histogram[ms];
      if (rank <= 0) return ms;
    }
    return MAX_BUCKET_MS;
  }

  finish(scene: string): CheckReport | null {
    if (this.seconds < CHECK_SECONDS) return null;
    return {
      scene, frames: this.frames, seconds: this.elapsed, fps: this.frames / this.elapsed,
      worstSecond: Math.min(...this.completions), medianMs: this.percentile(.5), p95Ms: this.percentile(.95),
      longestMs: Math.round(this.longest * 1000), overBudget: this.overBudget, tiers: [...this.tiers],
    };
  }
}
