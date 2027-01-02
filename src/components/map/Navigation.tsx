import {memo, useEffect, useMemo, useRef, useState, type PointerEvent} from 'react';
import {createPortal} from 'react-dom';
import {ArrowUp, Crosshair, MapPin, Maximize2, Minus, Plus, X} from 'lucide-react';
import {Dialog} from '../Dialog';
import {useGame} from '../../game/store';
import {useMultiplayer} from '../../network/state';
import {nexusRoom} from '../../game/nexus';
import {input} from '../../game/input';
import {useLearning} from '../../network/learning-state';
import {useField} from '../learning/field';
import {canVisit} from '../../game/curriculum/visit';
import {distanceXZ} from '../../game/world';
import {direction} from '../../game/map/navigation';
import {callouts, HOME, pan, projection, SIZE, zoomAt, type Point} from '../../game/map/projection';
import {useSurvey, type Survey} from './useSurvey';
import {Chart} from './Chart';
import './map.css';

const close = () => useGame.getState().setPanel(null);
const distance = (a: Point, b: Point) => Math.hypot(a.x-b.x, a.y-b.y);
const midpoint = (a: Point, b: Point) => ({x: (a.x+b.x)/2, y: (a.y+b.y)/2});
interface Props extends Survey {selected?: string; choose: (id?: string) => void}

function MapBoard({map, reading, states, selected, choose}: Props) {
  const [view, setView] = useState(HOME);
  const board = useRef<HTMLDivElement>(null);
  const fingers = useRef(new Map<number, Point>());
  const tap = useRef<Point | null>(null);
  const [x,,z] = reading.position;
  const labels = useMemo(() => {
    const p = projection(map.bounds, view);
    return callouts(map.places.map(place => p.at(place.position)), 14, p.at([x,0,z]));
  }, [map, view, x, z]);
  const shift = (x: number, y: number) => setView(v => pan(v, x, y));
  const zoom = (by: number) => setView(v => zoomAt(v, by));

  function local(event: PointerEvent) {
    const rect = board.current!.getBoundingClientRect();
    return {x: (event.clientX-rect.left)*SIZE/rect.width, y: (event.clientY-rect.top)*SIZE/rect.height};
  }
  function start(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || fingers.current.size >= 2) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const point = local(e);
    tap.current = fingers.current.size ? null : point;
    fingers.current.set(e.pointerId, point);
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    const old = fingers.current.get(e.pointerId);
    if (!old) return;
    const next = local(e);
    if (tap.current && distance(tap.current, next) < 6) return;
    tap.current = null;
    fingers.current.set(e.pointerId, next);
    if (fingers.current.size === 1) shift(next.x-old.x, next.y-old.y);
    else {
      const other = [...fingers.current.values()].find(p => p !== next)!;
      const center = midpoint(old, other);
      const ratio = distance(next, other) / Math.max(1, distance(old, other));
      setView(v => pan(zoomAt(v, ratio, center), (next.x-old.x)/2, (next.y-old.y)/2));
    }
  }
  function end(e: PointerEvent<HTMLDivElement>) {
    if (!fingers.current.delete(e.pointerId)) return;
    const point = local(e);
    if (tap.current && distance(tap.current, point) < 6) {
      let closest = 22 * SIZE / board.current!.clientWidth;
      let id: string | undefined;
      labels.forEach((at, index) => {
        const d = distance(point, at);
        if (d <= closest) { closest = d; id = map.places[index].id; }
      });
      if (id) choose(id);
    }
    tap.current = null;
  }
  function cancel(e: PointerEvent) {
    if (fingers.current.delete(e.pointerId)) tap.current = null;
  }
  return <div className="map-viewport">
    <div className="map-square" ref={board} tabIndex={0} role="group"
      aria-label="North-up field map. Plus and minus to zoom, arrows to pan, Home to reset. Choose a place from the list."
      onPointerDown={start} onPointerMove={move} onPointerUp={end} onLostPointerCapture={cancel} onPointerCancel={cancel}
      onWheel={e => {
        if (e.ctrlKey || !e.deltaY) return;
        const r = e.currentTarget.getBoundingClientRect();
        const anchor = {x:(e.clientX-r.left)*SIZE/r.width, y:(e.clientY-r.top)*SIZE/r.height};
        setView(v => zoomAt(v, e.deltaY < 0 ? 1.2 : 1/1.2, anchor));
      }}
      onKeyDown={e => {
        switch (e.key) {
          case '+': case '=': zoom(1.4); break;
          case '-': zoom(1/1.4); break;
          case 'ArrowLeft': shift(40,0); break;
          case 'ArrowRight': shift(-40,0); break;
          case 'ArrowUp': shift(0,40); break;
          case 'ArrowDown': shift(0,-40); break;
          case 'Home': setView(HOME); break;
          default: return;
        }
        e.preventDefault();
      }}>
      <Chart {...{map, reading, states, labels, selected, view}}/>
    </div>
    <span className="map-north">↑ N</span>
    <div className="map-tools">
      <button aria-label="Zoom in" disabled={view.zoom >= 5} onClick={() => zoom(1.4)}><Plus size={20}/></button>
      <button aria-label="Reset map" onClick={() => setView(HOME)}><Crosshair size={18}/><span>{view.zoom.toFixed(1)}×</span></button>
      <button aria-label="Zoom out" disabled={view.zoom <= 1} onClick={() => zoom(1/1.4)}><Minus size={20}/></button>
    </div>
  </div>;
}

function Atlas(props: Props) {
  const {map, reading, states, selected, choose} = props;
  const current = map.places.find(p => p.id === selected);
  const [filter, setFilter] = useState('');
  const query = filter.trim().toLowerCase();
  const results = map.places.map((place,i) => ({place, i})).filter(({place}) =>
    [place.name, place.subject, place.concept].join(' ').toLowerCase().includes(query));
  const due = states.filter(s => s.due).length;
  return <Dialog title={map.name + ' field map'} onClose={close} wide eyebrow="FIELD MAP  /  DRAG TO PAN  ·  M TO CLOSE">
    <div className="map-body">
      <section className="map-plot" aria-label="Map and legend">
        <MapBoard {...props}/>
        <div className="map-key">
          <span>▲ {reading.arena?.spectating ? 'Watching' : 'You'}</span><span>◎ Objective</span>
          <span>● Landmark</span><span>■ Lab</span><span>◆ Travel</span>
          {reading.players.some(p => p.role === 'ally') && <span>✚ Squad</span>}
          {reading.players.some(p => p.role === 'visitor') && <span>• Visitor</span>}
          {reading.arena && <span>Triangle · opponent / Solid · storm / Dashed · next</span>}
        </div>
      </section>
      <section className="map-directory" aria-label="Landmarks and progress">
        <div className="map-heading"><div><h2>{map.name}</h2>
          <p>{map.places.length} places · {due} due for revision</p></div>
          {current && <button className="map-clear" onClick={() => choose()}><X size={16}/> Clear waypoint</button>}
        </div>
        <input type="search" aria-label="Find a landmark or concept" placeholder="Find a landmark or concept" value={filter}
          onChange={e => setFilter(e.target.value)} onKeyDown={e => {
            if (e.key === 'Escape') { e.preventDefault(); filter ? setFilter('') : close(); }
          }}/>
        <div className="map-results">
          <p>{current ? 'Waypoint · ' + current.name : 'Choose a number or place to set a waypoint.'} Distances are direct.</p>
          {reading.players.map(p => <div key={p.id} className="map-person">{p.role === 'ally' ? '✚ Squad' : p.role === 'visitor' ? 'Visitor' : '▲ Opponent'} · {p.name}
            {p.down && ' · Down'} · {Math.ceil(distanceXZ(reading.position, p.position))} m</div>)}
          {!results.length && <p role="status">No matching place in this zone.</p>}
          {results.map(({place, i}) => {
            const state = states[i];
            const nav = direction(reading.position, place.position, reading.yaw);
            return <button key={place.id} className="map-place" aria-pressed={selected === place.id}
              onClick={() => choose(place.id)}>
              <span className={'map-index '+place.kind}>{i+1}</span>
              <span><strong>{place.name}</strong>
                <span>{place.subject} · {place.concept}</span>
                <small className={state.due ? 'review-due' : ''}>{state.due ? '! ' : state.done ? '✓ ' : ''}{state.text}</small>
              </span>
              <b>{selected === place.id && <MapPin size={15}/>} {nav.distance} m {nav.floor}</b>
            </button>;
          })}
          <p>Visits last for this run. Cards stay on this device. Verified lab progress appears when available.</p>
        </div>
      </section>
    </div>
  </Dialog>;
}

function Navigation() {
  const open = useGame(s => s.panel === 'map');
  const world = useGame(s => s.world);
  const zone = useMultiplayer(s => nexusRoom(s.room) ? 'nexus' : s.room?.mode === 'arena' || s.snapshot?.arena ? 'arena' : world);
  const survey = useSurvey(zone, open);
  const {map, reading, states} = survey;
  const [selected, setSelected] = useState<string|undefined>(()=>useGame.getState().arrival);
  const current = map.places.find(p => p.id === selected);
  const nav = current && direction(reading.position, current.position, reading.yaw);
  const goal = reading.objective && direction(reading.position, reading.objective, reading.yaw);
  const show = () => { input.reset(); useGame.getState().setPanel('map'); };
  const canStudy = current?.entry && canVisit(useGame.getState(), !!useMultiplayer.getState().room, current.entry);
  function inspect() {
    if (!current?.entry || !canVisit(useGame.getState(), !!useMultiplayer.getState().room, current.entry)) return show();
    input.reset();
    useField.setState(s => ({target: current.entry!, request: s.request + 1}));
    setSelected(undefined);
    useLearning.setState({open: true});
  }
  const choose = (id?: string) => {
    setSelected(id);
    if (id) close();
  };
  useEffect(() => { if (selected && !current) setSelected(undefined); }, [current, selected]);
  return <>
    <button className="minimap-panel nav-mini" onClick={show} aria-label={'Open field map · '+map.name}
      aria-keyshortcuts="M" aria-haspopup="dialog" aria-expanded={open}
      aria-description={goal ? 'Current objective '+goal.distance+' metres away' : undefined}>
      <span className="nav-title">↑ N <Maximize2 size={13}/></span>
      <Chart {...{map, states, reading, selected}} view={HOME}/>
      <span className="nav-goal">{goal ? '◎ '+goal.distance+' m' : 'Map · M'}</span>
    </button>
    {current && nav && !open && <>
      {nav.distance > 1 && <div className="nav-edge" aria-hidden="true">
        <span style={{left: (50+nav.edge.x*50)+'%', top: (50+nav.edge.y*50)+'%'}}>
          <ArrowUp size={16} style={{transform: 'rotate('+nav.degrees+'deg)'}}/>{nav.distance} m
        </span>
      </div>}
      <div className="nav-route" role="group" aria-label="Active waypoint">
        <button onClick={inspect}><MapPin size={16}/><span>{canStudy ? 'Study here' : current.name}</span>
          <b>{nav.distance} m {nav.floor}</b></button>
        <button aria-label="Clear waypoint" onClick={() => choose()}><X size={17}/></button>
      </div>
    </>}
    {open && createPortal(<Atlas {...survey} selected={selected} choose={choose}/>, document.body)}
  </>;
}
export default memo(Navigation);
