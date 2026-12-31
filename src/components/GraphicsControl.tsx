import {useId} from 'react';
import {useGraphics} from '../game/graphicsSettings';

const names = {high: 'High', medium: 'Medium', low: 'Low'};
const descriptions = {
  auto: 'Adjusts detail as you play to keep movement smooth.',
  high: 'Full detail with dynamic shadows. Uses the most GPU power.',
  medium: 'Balanced resolution without dynamic shadows.',
  low: 'Reduced resolution and effects for slower devices.',
};

export function GraphicsControl() {
  const id = useId();
  const {preference, quality, choose, saveFailed} = useGraphics();
  return (
    <div className="setting-row graphics-control">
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
        <option value="high">High</option>
        <option value="medium">Medium</option>
        <option value="low">Low</option>
      </select>
    </div>
  );
}
