import {useEffect,useState} from 'react';
import {realtime} from '../../network/client';
import {useRescue} from '../../network/rescue';
import {useMultiplayer} from '../../network/state';
import {useGame} from '../../game/store';
import {useLearning} from '../../network/learning-state';
import {Dialog} from '../Dialog';

export function TeachBack() {
  const {view,open}=useRescue();
  const overlay=useMultiplayer(s=>!!s.panel);
  const blocked=useGame(s=>s.paused||!!s.panel||!!s.activeChallenge||!!s.activePuzzle||s.combat.player.status!=='alive');
  const learning=useLearning(s=>s.open);
  const time=useMultiplayer(s=>s.snapshot?.time??0);
  const [pending,wait]=useState(false);
  const [error,report]=useState('');
  useEffect(()=>{wait(false);report('');},[view]);
  if(!view||blocked||overlay||learning)return null;
  const done=view.phase==='done',seconds=Math.max(0,Math.ceil(view.expires-time));
  const active=view.phase===view.role;
  const close=()=>useRescue.setState(done?{view:null,open:false}:{open:false});
  if(!done&&!seconds)return null;
  if(!open)return <button className="rescue-chip" onClick={()=>useRescue.setState({open:true})}>
    {active?'Resume teach-back':view.phase==='teach'?'Waiting for a rule':'Waiting for application'} · {seconds}s
  </button>;
  function answer(choice:number) {
    if(!view||pending)return;
    if(!realtime.send('rescueAnswer',{id:view.id,stage:view.phase,choice})){
      report('Connection lost. Standard recovery still applies.');return;
    }
    wait(true);
  }
  return <Dialog title="Squad teach-back" onClose={close}>
    <section className="rescue" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();close();}}}>
      <header><span>{view.landmark}</span>{!done&&<strong role="timer" aria-label="Bonus time remaining">{seconds}s left</strong>}</header>
      <h2>{done?(view.bonus?'Recovered · +'+view.bonus+' HP':'Standard recovery'):
        !active?'Waiting for '+view.partner:view.role==='teach'?'Teach '+view.partner:'Apply the rule'}</h2>
      <p>{view.title}</p>
      {done?<><p role="status">{view.feedback}</p>
        {view.reviewed&&<p>Guided practice · revisit tomorrow</p>}
        <button onClick={close}>Return to squad</button></>:<>
        {view.rule&&<blockquote>{view.partner} · {view.rule}</blockquote>}
        {active&&<><h3>{view.prompt}</h3>
          {view.choices?.map((text,i)=><button key={i} disabled={pending} onClick={()=>answer(i)}>{text}</button>)}</>}
        {error&&<p role="alert">{error}</p>}
        <p>Up to +{view.bonus} HP for the rescued player. Standard revival continues automatically. The match stays live.</p>
        <button onClick={close}>Minimize and play</button>
      </>}
    </section>
  </Dialog>;
}
