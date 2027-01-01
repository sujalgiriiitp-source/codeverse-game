import {CHECK_SECONDS, DeviceBenchmark, type CheckReport} from './deviceBenchmark';
import {create} from 'zustand';
import type {GraphicsPreference, GraphicsQuality} from './adaptiveQuality';

const STORAGE_KEY = 'codeverse-graphics-v1';

function isPreference(value: unknown): value is GraphicsPreference {
  return value === 'auto' || value === 'ultra' || value === 'high' || value === 'medium' || value === 'low';
}

function readPreference(): GraphicsPreference {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (isPreference(saved)) return saved;
  } catch {
    // Browser storage can be unavailable even when WebGL works.
  }
  return 'auto';
}

interface GraphicsSettings {
  preference: GraphicsPreference;
  quality: GraphicsQuality;
  blur:boolean;
  toggleBlur:()=>void;
  saveFailed: boolean;
  choose: (value: string) => void;
  adapt: (quality: GraphicsQuality) => void;
}

// Device settings must survive the full game-state restore on leaving a room.
// Only the explicit preference is durable. Auto re-evaluates on each page load.
export function createGraphicsSettings() {
  const preference = readPreference();
  let blur=false;
  try { blur=localStorage.getItem('codeverse-motion-blur')==='on'; } catch { /* optional preference */ }
  const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  return create<GraphicsSettings>((set, get) => ({
    preference,
    blur,
    toggleBlur(){
      const next=!get().blur;
      try{localStorage.setItem('codeverse-motion-blur',next?'on':'off');set({blur:next});}
      catch{set({blur:next,saveFailed:true});}
    },
    quality: preference === 'auto' ? (coarse ? 'low' : 'high') : preference,
    saveFailed: false,
    choose(value) {
      if (!isPreference(value)) return;
      let saveFailed = false;
      try {
        localStorage.setItem(STORAGE_KEY, value);
      } catch {
        saveFailed = true;
      }
      set({preference: value, quality: value === 'auto' ? (coarse ? 'low' : 'high') : value, saveFailed});
    },
    adapt(quality) {
      if (get().preference === 'auto' && get().quality !== quality) set({quality});
    },
  }));
}

export const useGraphics = createGraphicsSettings();

export type SceneMeter={tier:GraphicsQuality;fps:number;p95:number;calls:number;triangles:number;width:number;height:number};
export const useSceneMeter=create<{reading:SceneMeter|null}>(()=>({reading:null}));

interface CheckState {
  remaining: number | null;
  report: CheckReport | null;
  interrupted: boolean;
}

// The counter exists only during an opt-in check. Publish at most once per
// active second. Retain the last completed result through a cancelled retry.
export function createPerformanceCheck() {
  const useResult = create<CheckState>(() => ({remaining: null, report: null, interrupted: false}));
  let run: DeviceBenchmark | null = null;
  return {
    useResult,
    start() {
      run = new DeviceBenchmark();
      useResult.setState({remaining: CHECK_SECONDS, interrupted: false});
    },
    cancel(interrupted = false) {
      if (!run) return;
      run = null;
      useResult.setState({remaining: null, interrupted});
    },
    pause() { run?.pause(); },
    frame(dt: number, tier: GraphicsQuality, scene: string) {
      if (!run) return;
      const previous = run.seconds;
      run.frame(dt, tier);
      if (previous === run.seconds) return;
      const remaining = CHECK_SECONDS - run.seconds;
      if (remaining > 0) {
        useResult.setState({remaining});
        return;
      }
      const report = run.finish(scene);
      run = null;
      useResult.setState({remaining: null, report});
    },
  };
}

export const performanceCheck = createPerformanceCheck();
