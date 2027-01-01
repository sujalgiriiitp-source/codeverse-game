import {useCameraPreferences} from '../game/camera';
import {useId} from 'react';
import {CHECK_SECONDS, MAX_BUCKET_MS} from '../game/deviceBenchmark';
import {performanceCheck,useGraphics,useSceneMeter} from '../game/graphicsSettings';

const names = {ultra: 'Ultra', high: 'High', medium: 'Medium', low: 'Low'};
const descriptions = {
  auto: 'Adjusts detail as you play to keep movement smooth.',
  ultra: 'Highest resolution, wet surfaces and atmospheric lighting.',
  high: 'Dynamic shadows and wet road reflections.',
  medium: 'Balanced resolution without dynamic shadows.',
  low: 'Reduced resolution and effects for slower devices.',
};

export function GraphicsControl({playing = false}: {playing?: boolean} = {}) {
  const id = useId();
  const quiet=useCameraPreferences(s=>s.reducedMotion);
  const {preference, quality, choose, saveFailed,blur,toggleBlur} = useGraphics();
  return (
    <><div className="setting-row graphics-control">
      <div>
        <label htmlFor={id}><strong>Graphics quality</strong></label>
        <small id={id + '-description'}>{descriptions[preference]}</small>
        <small role="status">
          {preference === 'auto' ? 'Current detail' : 'Fixed detail'} · {names[quality]}
          {saveFailed && <span>Couldn’t save this setting. It applies until you reload.</span>}
        </small>
      </div>
      <select id={id} aria-describedby={id + '-description'} value={preference}
        onChange={event => choose(event.currentTarget.value)}>
        <option value="auto">Auto</option>
        <option value="ultra">Ultra</option>
        <option value="high">High</option>
        <option value="medium">Medium</option>
        <option value="low">Low</option>
      </select>
    </div>
    <FrameMeter/>
    <PerformanceCheck playing={playing}/>
    <div className="setting-row">
      <div><strong>Camera motion blur</strong>
        <small>{quiet?'Disabled by reduced motion.':'Ultra only on compatible GPUs. Off by default.'}</small></div>
      <button className="secondary-button" aria-label="Camera motion blur" disabled={quiet||quality!=='ultra'} aria-pressed={blur&&!quiet&&quality==='ultra'} onClick={toggleBlur}>{blur&&!quiet&&quality==='ultra'?'On':'Off'}</button>
    </div></>
  );
}

function FrameMeter(){
  const reading=useSceneMeter(s=>s.reading);
  return <div className="setting-row" aria-label="Gameplay performance">
    <div><strong>Measured performance</strong>
      <small>Recent gameplay · excludes menus and loading</small>
      {reading?<><small>{names[reading.tier]} · {reading.width} × {reading.height} · {reading.p95} ms p95</small>
        <small>{reading.calls} draws · {reading.triangles.toLocaleString()} triangles in the last frame</small></>:
        <small>Play for at least five seconds to collect a sample.</small>}
    </div>
    <output className="scene-fps">{reading?reading.fps.toFixed(1)+' FPS':'Sampling'}</output>
  </div>;
}

const frameTime = (ms: number) => ms === MAX_BUCKET_MS ? '≥10 s' : ms + ' ms';

function PerformanceCheck({playing}: {playing: boolean}) {
  const {remaining, report, interrupted} = performanceCheck.useResult();
  const id = useId();
  const running = remaining !== null;
  if (!playing && !report) return null;
  return <div className="setting-row performance-check">
    <div>
      <strong>Performance check</strong>
      <small id={id}>{running
        ? 'Resume play, then return here for results. Menus and lessons pause the clock.'
        : 'Measure one minute of active play on this device. Results stay in this tab.'}</small>
      <div role="status">
        {running && <small>{remaining} s of play left</small>}
        {interrupted && <small>Check stopped after a scene or settings change. Start again to measure this setup.</small>}
        {!running && report && <>
          <small>Last check · {report.scene} · {report.tiers.map(t => names[t]).join(' / ')}</small>
          <strong>{report.fps.toFixed(1)} FPS average · {report.worstSecond} FPS in the slowest second</strong>
          <small>{report.overBudget} of {report.frames} frames over the 30 FPS budget in {report.seconds.toFixed(1)} s</small>
          <small>Median {frameTime(report.medianMs)} · p95 {frameTime(report.p95Ms)} · longest {report.longestMs} ms</small>
        </>}
      </div>
    </div>
    {playing && <button type="button" aria-describedby={id} className="secondary-button"
      onClick={() => running ? performanceCheck.cancel() : performanceCheck.start()}>
      {running ? 'Cancel check' : 'Start ' + CHECK_SECONDS + ' s check'}
    </button>}
  </div>;
}
