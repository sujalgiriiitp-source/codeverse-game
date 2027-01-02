import type {GraphicsQuality} from './adaptiveQuality';
import {create} from 'zustand';

export interface Sample {
  fps: number;
  frameMs: number;
  calls: number;
  triangles: number;
  history: readonly number[];
  tier: GraphicsQuality;
  auto: boolean;
}

// The renderer already supplies elapsed seconds and totals for its preceding
// frame. Aggregate intervals, never average instantaneous FPS. No extra clock,
// animation loop or allocation between publications.
export class LiveMeter {
  private elapsed = 0;
  private frames = 0;
  private tier?: GraphicsQuality;
  private auto = false;
  private history: number[] = [];

  reset() {
    this.frames = this.elapsed = this.history.length = 0;
    this.tier = undefined;
  }

  frame(dt: number, calls: number, triangles: number, tier: GraphicsQuality, auto: boolean): Sample | null {
    if (!Number.isFinite(dt) || dt <= 0) return null;
    if (tier !== this.tier || auto !== this.auto) {
      this.reset();
      this.tier = tier;
      this.auto = auto;
      return null; // Discard the interval crossing a scene, menu or tier boundary.
    }
    this.frames++;
    this.elapsed += dt;
    if (this.elapsed < .333) return null;
    const frameMs = 1000 * this.elapsed / this.frames;
    const fps = this.frames / this.elapsed;
    this.elapsed = this.frames = 0;
    if (this.history.length === 24) this.history.shift();
    this.history.push(frameMs);
    return {fps, frameMs, calls, triangles, tier, auto, history: this.history.slice()};
  }
}

export const useLiveMeter = create<{sample: Sample | null}>(() => ({sample: null}));
