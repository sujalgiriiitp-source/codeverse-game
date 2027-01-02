import {useState} from 'react';
import type {Place} from '../../game/map/places';
import {sitesFor,type WorldId} from '../../game/universe/worlds';
import {dropMap,type Destination} from '../../game/lobby/drop';
import {HOME,callouts,projection} from '../../game/map/projection';
import {Ground} from '../map/Chart';

export function lesson(place:Place,world:WorldId) {
  const site=sitesFor(world).find(s=>s.id===place.id);
  const node=place.entry?.node;
  return {
    title:node?.title ?? place.name,
    goal:node?.objectives[0] ?? site?.topics ?? place.concept,
    prompt:node?.items[0]?.prompt ?? 'How does this work? Explain '+place.concept.toLowerCase()+'.',
    answer:node ? node.items[0].choices[node.items[0].answer]+' — '+node.items[0].explanation : site?.recap,
    example:node?.example ?? site?.hint,
  };
}

export function Revision({world,places,initial}:{world:WorldId;places:Place[];initial:Place}) {
  const [index,setIndex]=useState(places.indexOf(initial));
  const [open,reveal]=useState(false);
  const card=lesson(places[index],world);
  return <section className="cv-sheet">
    <small>QUICK RECALL · {index+1} / {places.length}</small>
    <h2>{card.title}</h2><p>{card.prompt}</p>
    <div aria-live="polite">{open && <><strong>{card.answer}</strong><p>{card.example}</p></>}</div>
    <div className="cv-actions">
      <button className="cv-bright" onClick={()=>reveal(!open)}>{open?'Hide answer':'Reveal answer'}</button>
      <button onClick={()=>{setIndex((index+1)%places.length);reveal(false);}}>Next card →</button>
    </div>
    <p>Practice only. Collect cards at landmarks to schedule reviews.</p>
  </section>;
}

interface Picker {
  world:WorldId; mode:Destination['mode']; initial:string; squad:boolean; busy:boolean;
  commit:(choice:Destination)=>void;
}
export function DropPicker({world,mode,initial,squad,busy,commit}:Picker) {
  const [id,select]=useState(initial);
  const [map]=useState(()=>dropMap(world,mode));
  const projectionMap=projection(map.bounds);
  const anchors=map.places.map(p=>projectionMap.at(p.position));
  const labels=callouts(anchors,23);
  const chosen=map.places.find(p=>p.id===id) ?? map.places[0];
  return <section className="cv-sheet">
    <small>{squad?'SQUAD':'SOLO'} DROP · {mode.toUpperCase()}</small>
    <h2>{map.name}</h2>
    <div className="cv-map">
      <svg viewBox="0 0 400 400" aria-hidden="true">
        <Ground map={map} view={HOME}/>
        <text x={12} y={20} fill="white" fontSize={15}>↑ N</text>
        {labels.map(({x,y},i)=>{
          const p=map.places[i],active=p.id===chosen.id,anchor=anchors[i];
          return <g key={p.id} onClick={()=>select(p.id)} style={{cursor:'pointer'}}>
            <line x1={anchor.x} y1={anchor.y} x2={x} y2={y} stroke="white" strokeWidth={2}/>
            <circle cx={anchor.x} cy={anchor.y} r={4} fill="white"/>
            <circle cx={x} cy={y} r={21} fill={active?'#dcff83':'#173139'} stroke={active?'white':'#82c7c0'} strokeWidth={active?4:2}/>
            <text x={x} y={y+7} fill={active?'#092129':'white'} textAnchor="middle" fontSize={21} fontWeight={800}>{i+1}</text>
          </g>;
        })}
      </svg>
      <div role="group" aria-label="Choose a landmark">{map.places.map((p,i)=>
        <button key={p.id} aria-pressed={chosen.id===p.id} onClick={()=>select(p.id)}>{i+1} · {p.name}</button>)}</div>
    </div>
    <p aria-live="polite"><strong>{chosen.name}</strong> · {lesson(chosen,world).goal}</p>
    <button className="cv-bright" disabled={busy} onClick={()=>commit({world,mode,landmark:chosen.id})}>
      {squad?'Set squad goal & reset ready':'Drop here'}</button>
  </section>;
}
