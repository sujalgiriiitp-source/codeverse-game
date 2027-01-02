import {memo, useId, useMemo} from 'react';
import {projection, SIZE, type View, type Point} from '../../game/map/projection';
import type {Region} from '../../game/map/places';
import type {Survey} from './useSurvey';

export const Ground = memo(function Ground({map, view}: {map: Region; view: View}) {
  const id = useId();
  const p = projection(map.bounds, view);
  const step = 5 * p.scale;
  const {minX, maxX, minZ, maxZ} = map.bounds;
  return <>
    <defs><pattern id={id} patternUnits="userSpaceOnUse" x={p.x(0)} y={p.y(0)} width={step} height={step}>
      <path d={`M0 ${step}V0H${step}`} stroke="#30525a" strokeWidth="1.5" fill="none"/>
    </pattern></defs>
    <rect width={SIZE} height={SIZE} fill="#091b23"/>
    <rect x={p.x(minX)} y={p.y(minZ)} width={(maxX-minX)*p.scale} height={(maxZ-minZ)*p.scale}
      fill={`url(#${id})`} stroke="#51777b" strokeDasharray="4 5" strokeWidth="2"/>
    {map.walls.map(w => <rect key={w.id} x={p.x(w.x-w.w/2)} y={p.y(w.z-w.d/2)}
      width={w.w*p.scale} height={w.d*p.scale} fill="#2b4751" stroke="#51727b" strokeWidth="1.4"/>)}
  </>;
});

interface Symbols {
  map: Region;
  states: Survey['states'];
  view: View;
  labels?: Point[];
  selected?: string;
}
const Symbols = memo(function Symbols({map, states, view, labels, selected}: Symbols) {
  const p = projection(map.bounds, view);
  return <>{map.places.map((place, i) => {
    const anchor = p.at(place.position), at = labels?.[i] ?? anchor;
    const {done, due} = states[i];
    const color = selected === place.id ? '#ffb85a' : due ? '#ffc977' : done ? '#9fef91' :
      place.kind === 'lab' ? '#8ee9ff' : place.kind === 'travel' ? '#e0baff' : '#dcf5ef';
    const radius = labels ? 14 : 9;
    return <g key={place.id}>
      {at !== anchor && <>
        <path d={`M${anchor.x} ${anchor.y}L${at.x} ${at.y}`} stroke={color} strokeWidth="1.7"/>
        <circle cx={anchor.x} cy={anchor.y} r="3" fill={color}/>
      </>}
      <g transform={`translate(${at.x} ${at.y})`}>
        <rect x={-radius} y={-radius} width={radius*2} height={radius*2}
          rx={place.kind === 'lab' || place.kind === 'travel' ? 3 : radius} transform={place.kind === 'travel' ? 'rotate(45)' : undefined}
          fill={color} stroke="#09181d" strokeWidth="2"/>
        {labels ? <text textAnchor="middle" y="5.5" fontSize="16" fontWeight="800" fill="#0a1d26">{i+1}</text> :
          due ? <path d="M0 -6v8m0 2v3" stroke="#222" strokeWidth="4"/> :
          done ? <path d="M-5 0l4 4 6-9" stroke="#122b23" strokeWidth="3" fill="none"/> : null}
      </g>
    </g>;
  })}</>;
});

interface ChartProps extends Symbols {reading: Survey['reading']}
export function Chart({map, states, reading, view, labels, selected}: ChartProps) {
  const p = useMemo(() => projection(map.bounds, view), [map, view]);
  const player = p.at(reading.position);
  const pin = map.places.find(place => place.id === selected);
  const goal = reading.objective && p.at(reading.objective);
  const storm = reading.arena?.storm;
  const pinAt = pin && p.at(pin.position);
  const k = labels ? .8 : 1.2;
  return <svg className="nav-chart" viewBox="0 0 400 400" aria-hidden="true">
    <Ground map={map} view={view}/>
    {storm && <g fill="none" strokeWidth="3">
      <circle cx={p.x(storm.x)} cy={p.y(storm.z)} r={storm.radius*p.scale} stroke="#d598ff"/>
      <circle cx={p.x(storm.x)} cy={p.y(storm.z)} r={storm.nextRadius*p.scale} stroke="#80f3bc" strokeDasharray="6 5"/>
    </g>}
    <g transform={`translate(${player.x} ${player.y}) rotate(${-reading.yaw*180/Math.PI})`}>
      <path d="M0 0L-34 -64Q0 -79 34 -64Z" fill="#b2fbff" fillOpacity=".21" stroke="#8ee9ff" strokeOpacity=".5"/>
    </g>
    {pinAt && <path d={`M${player.x} ${player.y} L${pinAt.x} ${pinAt.y}`} stroke="#ffbe64" strokeWidth="3" strokeDasharray="5 5"/>}
    <Symbols map={map} states={states} view={view} labels={labels} selected={selected}/>
    {goal && <g transform={`translate(${goal.x} ${goal.y})`} fill="none" stroke="#d7ff7f" strokeWidth="4">
      <circle r="18"/><path d="M0 -25v9M0 25v-9M-25 0h9M25 0h-9"/>
    </g>}
    {reading.players.map(person => {
      const {x,y} = p.at(person.position);
      return <g key={person.id} transform={`translate(${x} ${y})`} stroke="#041820" strokeWidth="2">
        {person.role === 'opponent' ? <path d="M0 -10L10 8H-10Z" fill="#ff8b80"/> :
          person.role === 'visitor' ? <circle r="6" fill="#afbbcc"/> :
          <path d="M-5 -12H5V-5H12V5H5V12H-5V5H-12V-5H-5Z" fill={person.down ? '#ffbc6a' : '#4cfce6'}/>}
      </g>;
    })}
    <g transform={`translate(${player.x} ${player.y}) rotate(${180-reading.heading*180/Math.PI}) scale(${k})`}>
      <circle r="14" fill="#081d28" stroke="#77d9f8" strokeWidth="2"/>
      <path d="M0 -17L10 10L0 6L-10 10Z" fill="#fff" stroke="#102932" strokeWidth="2"/>
    </g>
    {pinAt && <g transform={`translate(${pinAt.x} ${pinAt.y})`} stroke="#ffb149" fill="none" strokeWidth="4">
      <path d="M-19 -8V-19H-8M8 -19H19V-8M19 8V19H8M-8 19H-19V8"/>
    </g>}
  </svg>;
}
