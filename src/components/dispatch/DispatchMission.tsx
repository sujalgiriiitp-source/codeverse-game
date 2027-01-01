import {useMemo} from 'react';
import {ArrowRight,BookOpen,Check,CircleDot,X} from 'lucide-react';
import {useCameraPreferences} from '../../game/camera';
import {dispatchJob,displayOrder,type Station,type Trial} from '../../game/learning/dispatch';
import {useGame} from '../../game/store';
import {missionById} from '../../game/world';
import {useMultiplayer} from '../../network/state';
import {Dialog} from '../Dialog';

function FlightBoard({trial}:{trial?:Trial}) {
  const still=useCameraPreferences(s=>s.reducedMotion);
  const targets=trial?.destinations??[];
  const port=targets[0]??'Depot';
  return <div className="dispatch-board">
    <div className="dispatch-track" aria-hidden="true">
      <svg viewBox="0 0 64 48" style={{left:port==='North'?'12%':port==='South'?'88%':'50%',transition:still?'none':undefined}}>
        <path stroke="#80d8dd" strokeWidth="3" d="M9 10v10l23 7 23-7V10"/>
        <path stroke="#e6fcff" strokeWidth="3" strokeLinecap="round" d="M2 9h15m30 0h15"/>
        <rect x="17" y="14" width="30" height="13" rx="6" fill="#e9f3fa"/>
        <rect x="25" y="17" width="14" height="6" rx="3" fill="#174057"/>
        <path fill="#ffca79" d="M22 28h20v15H22z"/>
        <path stroke="#75552d" strokeWidth="3" d="M32 28v8"/>
      </svg>
    </div>
    <div className="dispatch-ports">{['North','Depot','South'].map(name=>
      <span key={name} className={name===port?'current':''}>{name}{targets.length>1?' ×'+targets.filter(t=>t===name||(name==='Depot'&&t==='NULL')).length:''}</span>)}</div>
    <div role="status" className="dispatch-trace">{trial?
      'Preview · '+port+' · '+trial.trace:'Select a plan to preview its route.'}</div>
  </div>;
}

export function DispatchMission({station}:{station:Station}) {
  const s=useGame();
  const user=useMultiplayer(m=>m.room?m.profile?.id??'':'');
  const job=useMemo(()=>dispatchJob(station,user),[station,user]);
  const order=useMemo(()=>displayOrder(user,station),[station,user]);
  const site=missionById(station);
  const trial=s.answerCorrect?job.trials.find(t=>t.accepted):
    s.selectedAnswer===null?undefined:job.trials[s.selectedAnswer];
  return <Dialog title={site.title} onClose={s.closeChallenge} wide>
    <div className="dispatch-panel">
      <section>
        <div className="tiny-label">CITY DISPATCH / {site.title.toUpperCase()}</div>
        <h2>{job.title}</h2>
        <p>{job.task}</p>
        <div className="dispatch-records">{job.records.map(record=>
          <table key={record.caption}>
            <caption>{record.caption}</caption>
            <thead><tr>{record.columns.map(col=><th scope="col" key={col}>{col}</th>)}</tr></thead>
            <tbody>{record.rows.map((row,i)=><tr key={i}>{row.map((cell,j)=><td key={j}>{cell}</td>)}</tr>)}</tbody>
          </table>)}</div>
      </section>
      <section>
        <FlightBoard trial={trial}/>
        {s.answerCorrect?<div role="status">
          <h3><Check size={18}/>{station==='primary'&&!user?'Gate unlocked':'Signal restored'}</h3>
          <p>{trial?.result} {job.explanation}</p>
          <button className="primary-button" onClick={s.closeChallenge}>Continue exploring <ArrowRight size={16}/></button>
        </div>:<>
          <div className="dispatch-options" role="group" aria-label="Dispatch plans">{order.map(i=>
            <button key={i} aria-pressed={s.selectedAnswer===i} data-rejected={s.selectedAnswer===i&&!!s.feedback} onClick={()=>s.chooseAnswer(i)}>
              {job.trials[i].choice}{s.selectedAnswer===i&&(s.feedback?<X size={16}/>:<CircleDot size={16}/>)}
            </button>)}</div>
          {s.feedback&&<p className="dispatch-error" role="alert">{s.feedback}</p>}
          {s.hintVisible&&<p role="status">{job.hint}</p>}
          <div className="dispatch-actions">
            <button className="secondary-button" disabled={!s.inventory.hint||s.hintVisible} onClick={()=>s.useItem('hint')}>
              <BookOpen size={16}/> Hint ({s.inventory.hint})</button>
            <button className="primary-button" disabled={!trial} onClick={s.submitAnswer}>Run plan <ArrowRight size={16}/></button>
          </div>
        </>}
      </section>
    </div>
  </Dialog>;
}
