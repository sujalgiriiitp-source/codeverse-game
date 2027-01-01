import {useEffect,useState} from 'react';
import type {RankReport} from '../../game/learning/ranks';
import {realtime} from '../../network/client';
import {useMultiplayer} from '../../network/state';

export function Ranks({onStudy}:{onStudy:()=>void}) {
  const [data,setData]=useState<RankReport|null>();
  const [attempt,reload]=useState(0);
  const id=useMultiplayer(s=>s.profile?.id);
  useEffect(()=>{
    if(!id)return;
    let live=true;
    const token=realtime.access;
    setData(undefined);
    realtime.api<RankReport>('/api/progress/ranks').then(result=>{
      if(live&&token===realtime.access)setData(result);
    },()=>{if(live)setData(null);});
    return ()=>{live=false;};
  },[id,attempt]);
  if(!id)return <p>Sign in to see personal ranks from verified play. Local cards remain available in Concepts.</p>;
  if(data===undefined)return <p role="status">Loading your verified ranks…</p>;
  if(!data)return <p role="alert">Ranks could not load. <button onClick={()=>reload(attempt+1)}>Retry</button></p>;
  const {arena,mastery}=data;
  return <section className="rank-report" aria-label="My ranks">
    <article>
      <h3>Arena rank</h3>
      <small>{arena.season}</small>
      <h4>{arena.division??'Unranked'}</h4>
      {arena.rating===null?<p>Finish a ranked AlgoArena championship to receive a rating.</p>:
        <p>{arena.rating} Elo · {arena.played} ranked {arena.played===1?'match':'matches'}</p>}
      <p>Only finalized ranked survival matches affect this division. It resets each season.</p>
      <h5>Recent rating changes</h5>
      {!arena.history.length&&<p>No rating changes this season.</p>}
      <ol>{arena.history.map((x,i)=><li key={i}>
        <time dateTime={x.at}>{new Date(x.at).toLocaleDateString()}</time> · Round {x.round}
        <strong>{x.delta>0?'+':''}{x.delta} → {x.rating} Elo</strong>
      </li>)}</ol>
    </article>
    <article>
      <h3>Mastery rank</h3>
      <small>Across all seasons · verified labs</small>
      <h4>{mastery.earned} / {mastery.total}</h4>
      <progress aria-label="Mastered labs" value={mastery.earned} max={mastery.total}/>
      <p>Earn one rank per lab with 3 independent solves on 3 variants across at least 2 UTC days. XP, local cards and guided rescues cannot raise this rank.</p>
      {!!mastery.due.length&&<p>Review due · {mastery.due.join(', ')}. Earned ranks stay yours.</p>}
      <button onClick={onStudy}>Open skill tree</button>
      <details><summary>Evidence by lab</summary>
        <ul>{mastery.labs.map(l=><li key={l.name}>{l.subject} / {l.name}
          <strong>{l.earned?'Earned · ':''}Solves {l.solves} · Variants {l.variants} · Days {l.days}</strong>
        </li>)}</ul>
      </details>
      <h5>Recent independent practice days</h5>
      {!mastery.history.length&&<p>No independent lab days yet.</p>}
      <ol>{mastery.history.map(x=><li key={x.day+x.name}>{x.name}<strong>{x.day} UTC</strong></li>)}</ol>
    </article>
    <button onClick={()=>reload(attempt+1)}>Refresh ranks</button>
  </section>;
}
