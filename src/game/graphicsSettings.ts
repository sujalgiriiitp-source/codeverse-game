import {create} from 'zustand';
import type {GraphicsPreference, GraphicsQuality} from './adaptiveQuality';

const STORAGE_KEY = 'codeverse-graphics-v1';

function isPreference(value: unknown): value is GraphicsPreference {
  return value === 'auto' || value === 'high' || value === 'medium' || value === 'low';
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
  saveFailed: boolean;
  choose: (value: string) => void;
  adapt: (quality: GraphicsQuality) => void;
}

// Device settings must survive the full game-state restore on leaving a room.
// Only the explicit preference is durable. Auto re-evaluates on each page load.
export function createGraphicsSettings() {
  const preference = readPreference();
  const coarse = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
  return create<GraphicsSettings>((set, get) => ({
    preference,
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
      set({preference: value, quality: value === 'auto' ? get().quality : value, saveFailed});
    },
    adapt(quality) {
      if (get().preference === 'auto' && get().quality !== quality) set({quality});
    },
  }));
}

export const useGraphics = createGraphicsSettings();
