import {create} from 'zustand';

const key = 'codeverse-controls-v1';
export type Controls = {leftHanded: boolean; opacity: number; performanceHud: boolean};
const defaults: Controls = {leftHanded: false, opacity: 90, performanceHud: false};

function validate(value: Partial<Controls> | null): Controls {
  return {
    leftHanded: value?.leftHanded === true,
    opacity: typeof value?.opacity === 'number' && Number.isFinite(value.opacity)
      ? Math.max(60, Math.min(100, Math.round(value.opacity))) : defaults.opacity,
    performanceHud: value?.performanceHud === true,
  };
}

interface Options extends Controls {
  saveFailed: boolean;
  update: (changes: Partial<Controls>) => void;
}

// Keep device preferences out of account state and multiplayer snapshots.
export function createControlSettings() {
  let initial = defaults;
  try { initial = validate(JSON.parse(localStorage.getItem(key) ?? 'null')); }
  catch { /* Private browsing or unreadable preferences. */ }
  return create<Options>((set, get) => ({
    ...initial, saveFailed: false,
    update(changes) {
      const settings = validate({...get(), ...changes});
      let saveFailed = false;
      try { localStorage.setItem(key, JSON.stringify(settings)); }
      catch { saveFailed = true; }
      set({...settings, saveFailed});
    },
  }));
}

export const useControls = createControlSettings();
export function togglePerformanceHud() {
  const {update, performanceHud} = useControls.getState();
  update({performanceHud: !performanceHud});
}
