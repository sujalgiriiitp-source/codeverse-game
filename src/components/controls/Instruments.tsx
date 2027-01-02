import {memo} from 'react';
import {togglePerformanceHud, useControls} from '../../game/controlSettings';
import {useLiveMeter} from '../../game/liveMeter';

export function ControlSettings() {
  const {leftHanded, opacity, performanceHud, saveFailed, update} = useControls();
  return <>
    <div className="setting-row control-option">
      <div><strong>Performance HUD</strong>
        <small>Press P in play. Shows recent FPS, mean frame time and last frame draw and triangle counts.</small></div>
      <button className="secondary-button" aria-label="Performance HUD" aria-pressed={performanceHud}
        aria-keyshortcuts="P" onClick={togglePerformanceHud}>{performanceHud ? 'On' : 'Off'}</button>
    </div>
    <div className="setting-row control-option">
      <div><strong>Left-handed controls</strong><small>Switch the joystick to the right and actions to the left.</small></div>
      <button className="secondary-button" aria-label="Left-handed controls" aria-pressed={leftHanded}
        onClick={() => update({leftHanded: !leftHanded})}>{leftHanded ? 'On' : 'Off'}</button>
    </div>
    <label className="setting-row control-option">
      <span><strong>Touch opacity · {opacity}%</strong>
        <small>Drag beyond the stick to sprint. Swipe the world or drag Fire to look.</small></span>
      <input aria-label="Touch opacity" type="range" min={60} max={100} step={5} value={opacity}
        onChange={e => update({opacity: e.currentTarget.valueAsNumber})}/>
    </label>
    {saveFailed && <p role="status">Storage unavailable. These controls apply until you reload.</p>}
  </>;
}

// Keep live reads out of the game UI's render cycle. This is a passive
// instrument, not a live region announcing several times every second.
export const Instruments = memo(function Instruments() {
  const sample = useLiveMeter(s => s.sample);
  const scale = sample ? 29 / Math.max(65, ...sample.history) : 0;
  const budget = 31 - 1000/30 * scale;
  return <div className="live-meter" role="group" aria-label="Live performance">
    {sample ? <>
      <div><b>{sample.fps.toFixed(1)} FPS</b> · {sample.frameMs.toFixed(1)} ms</div>
      <span>{sample.auto ? 'Auto' : 'Fixed'} · {sample.tier}</span>
      <span>{sample.calls} draws · {sample.triangles} tris</span>
      <svg viewBox="0 0 72 32" role="img" aria-label="Mean frame times, higher is slower. Dashes mark 33.3 milliseconds.">
        <path d={'M0 '+budget+'H72'} stroke="#97b3be" strokeDasharray="3 3"/>
        <polyline points={sample.history.map((ms, i) =>
          (72 - (sample.history.length-1-i)*3)+','+(31-ms*scale)).join(' ')}
          stroke="#c5ff80" strokeWidth="2" fill="none"/>
      </svg>
    </> : 'Sampling…'}
  </div>;
});
