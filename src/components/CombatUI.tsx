import {TeachBack} from './learning/TeachBack';
import {handlingRewards,handlingTier} from '../game/learning/handling';
import {useMultiplayer} from '../network/state';
import {ArrowRight,Check,Crosshair,HeartPulse,RotateCcw,Shield,Sparkles,Zap} from 'lucide-react';
import {useGame} from '../game/store';
import {currentObjective,OPERATION_INFO} from '../game/combat/engine';
import {useSyncExternalStore} from 'react';
import {subscribeAim,readSight} from '../game/input';
import {WEAPONS,RELOAD_SECONDS} from '../game/combat/config';
import {Dialog} from './Dialog';
import type {WeaponId} from '../game/combat/types';
export const CONCEPT_REWARDS={primary:'Defensive shield · 50 shield now; F recharges it for 15 energy',join:'Logic Pulse · weapon slot 3, 18 energy per shot',index:'Speed Boost · one earned charge; activate from inventory',normalization:'Normalization barrier · 12 seconds of protection'};

export function CombatMissionCard(){
  const c=useGame(s=>s.combat);useGame(s=>s.combatRevision);const charges=useGame(s=>s.inventory.boost),objective=currentObjective(c);
  if(c.operations[2].status==='ready'&&c.solved.includes('index')){
    if(c.collected<3)objective.text='Collect three caches before activating the escape boost.';
    else if(!charges&&c.player.speedUntil<=c.time)objective.text='Return to Index Garden and interact to recharge your escape boost.';
  }
  return <section className="objective-card combat-objective"><div className="tiny-label">COMBAT OPERATION <span>{c.operations.filter(o=>o.status==='complete').length} / 3</span></div><h3>{objective.title}</h3><p>{objective.text}</p><strong className="operation-progress">{objective.progress}</strong>{c.operations[0].status==='active'&&<div className="terminal-status">DATABASE INTEGRITY <b>{c.terminalHealth}%</b><div><i style={{width:`${c.terminalHealth}%`}}/></div></div>}</section>;
}
export function CombatConsole(){
  const aiming=useSyncExternalStore(subscribeAim,readSight,readSight);
  const team=useMultiplayer(n=>!!n.room);
  const arena=useMultiplayer(n=>n.snapshot?.arena);const s=useGame(),c=s.combat,p=c.player;if(s.mode!=='combat'||arena?.phase==='complete')return null;
  const goal=!arena&&p.owned.includes(p.weapon)?handlingRewards.goal(p.weapon,s.world):undefined;
  const tier=handlingTier(p,p.weapon);
  const reload=Math.max(0,p.reloadUntil-c.time),protection=Math.max(0,p.invulnerableUntil-c.time);
  return <>
    <div className={`combat-reticle ${aiming&&!reload?'sighted':''} ${c.time-p.shotAt<.12?'firing':''}`} aria-hidden="true"><i/><i/><i/><i/>
      {reload>0&&<span className="reload-progress" style={{transform:`scaleX(${1-reload/RELOAD_SECONDS})`}}/>}
    </div>
    <div className={`damage-vignette ${c.time-p.hurtAt<.28?'visible':''}`} aria-hidden="true"/>
    <div className="combat-console"><div className="weapon-readout"><Crosshair size={17}/><strong>{p.owned.length?WEAPONS[p.weapon].name:'COLLECT A WEAPON'}</strong><span>{!p.owned.length?'':p.weapon==='plasma'?`${p.magazine} / ${p.reserve}`:p.weapon==='logic'?`${Math.floor(p.energy/18)} PULSES`:'∞ BOLTS'}</span></div>
      {goal&&<div className="handling-lesson" title={goal.subject+' · '+goal.name}>
        <span>{goal.name}</span><strong>{tier?`−${tier*10}% sway`:`Train · ${goal.zone.toUpperCase()}`}</strong>
      </div>}
      <div className="weapon-rack" aria-label="Equip weapon">{(['blaster','plasma','logic'] as WeaponId[]).map((w,i)=><button key={w} className={p.owned.includes(w)&&p.weapon===w?'equipped':''} disabled={!p.owned.includes(w)||p.status!=='alive'} onClick={()=>s.equip(w)} aria-pressed={p.owned.includes(w)&&p.weapon===w} aria-label={`Equip ${WEAPONS[w].name}`}><kbd>{i+1}</kbd>{w==='logic'?'LOGIC':w.toUpperCase()}{!p.owned.includes(w)&&<span>LOCKED</span>}</button>)}</div>
      <div className="energy-readout"><span>ABILITY ENERGY</span><div><i style={{width:`${p.energy}%`}}/></div><b>{Math.floor(p.energy)} / 100</b></div>
      <div className="combat-abilities"><button disabled={p.weapon!=='plasma'||!!reload||p.reserve===0||p.magazine===12} onClick={s.reload} aria-label="Reload plasma rifle"><RotateCcw size={14}/>{reload?`RELOAD ${reload.toFixed(1)}s`:'R · RELOAD'}</button><button disabled={(!s.solved.includes('primary')&&!c.shieldUnlocked)||p.shield>=50||p.energy<15||p.shieldReadyAt>c.time} onClick={s.defense} aria-label="Activate defensive shield"><Shield size={14}/>F · SHIELD {p.shieldReadyAt>c.time?Math.ceil(p.shieldReadyAt-c.time)+'s':''}</button><button disabled={c.empUnlocked===false||p.energy<40||p.empReadyAt>c.time} onClick={s.special} aria-label="Activate EMP shockwave"><Zap size={14}/>Q · EMP {p.empReadyAt>c.time?Math.ceil(p.empReadyAt-c.time)+'s':''}</button></div>
    </div>
    <div className="combat-buffs" aria-live="polite">{c.precision&&<span><Crosshair size={13}/>PRECISION ASSIST</span>}{s.universe.abilities.includes('navigation')&&<span>NAVIGATION</span>}{protection>0&&<span><Shield size={13}/>PROTECTION {Math.ceil(protection)}s</span>}{p.speedUntil>c.time&&<span><Zap size={13}/>SPEED {Math.ceil(p.speedUntil-c.time)}s</span>}{p.logicUntil>c.time&&<span><Sparkles size={13}/>DAMAGE +50%</span>}</div>
    {s.world==='dbms'&&c.operations[0].status==='failed'&&p.status==='alive'&&<div className="operation-retry"><button className="primary-button" onClick={s.recover}>Retry from checkpoint <RotateCcw size={16}/></button></div>}
    {team&&!arena&&<TeachBack/>}
    {!arena&&p.status!=='alive'&&<Dialog title={p.status==='knocked'?'Explorer knocked':'Signal lost'} dismissible={false} onClose={()=>undefined}><div className="panel-content recovery-panel"><HeartPulse size={36}/><span className="eyebrow">{team?'TEAM RECOVERY':'SINGLE PLAYER RECOVERY'}</span><h2>{p.status==='knocked'?'Your signal is fading.':'Signal lost.'}</h2><p>{p.status==='knocked'?`${Math.max(0,Math.ceil(p.knockUntil-c.time))} seconds until signal loss. A Revive Token restores 60 health.`:'Recover at the last secured checkpoint to continue.'}</p>
      {team&&p.status==='knocked'&&<p>{p.reviving?'Revival continues automatically. A teammate may send a rule for bonus health.':'A nearby teammate can revive you. Checkpoint recovery is always available.'}</p>}
      {p.reviving?<div className="revive-progress"><i style={{width:`${Math.min(100,100*(1-(p.reviveAt-c.time)/2.5))}%`}}/><span>REVIVING… {Math.max(0,p.reviveAt-c.time).toFixed(1)}s</span></div>:<button className="primary-button" disabled={p.status!=='knocked'||!s.inventory.revive} onClick={s.selfRevive}>Self-revive · {s.inventory.revive??0} token(s) <HeartPulse size={17}/></button>}
      <button className="secondary-button" onClick={s.recover}>Recover at checkpoint <RotateCcw size={17}/></button><p className="fine-print">Completed operations and collected equipment are preserved. The current operation restarts.</p></div></Dialog>}
  </>;
}
export function CombatCompletion(){
  const s=useGame();return <Dialog title="Combat operations complete" onClose={s.toLobby} wide><div className="completion-content"><div className="completion-emblem"><Shield size={70}/></div><span className="eyebrow">DBMS CITY / NETWORK SECURED</span><h2>KNOWLEDGE.<br/><span>UNDER PRESSURE.</span></h2><p>You defended the database, reconnected JOIN Tower and escaped the garden.</p><div className="completion-stats"><div><strong>3 / 3</strong><small>OPERATIONS COMPLETE</small></div><div><strong>{s.combat.kills}</strong><small>SENTINELS DEFEATED</small></div><div><strong>{s.combat.player.deaths}</strong><small>KNOCKS THIS SESSION</small></div></div><div className="recap-grid">{s.combat.operations.map(o=><article key={o.id}><Check size={18}/><h3>{OPERATION_INFO[o.id].title}</h3><p>{OPERATION_INFO[o.id].recap}</p></article>)}</div><div className="completion-actions"><button className="secondary-button" onClick={()=>s.start(true,'combat')}><RotateCcw size={16}/> Replay combat operations</button><button className="primary-button" onClick={s.toLobby}>Back to lobby <ArrowRight size={17}/></button></div></div></Dialog>;
}
