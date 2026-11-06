import {adventureMission,BOSS_NAMES,INDEX_EXIT,} from './catalog';
import {newMechanism,mechanismView,operateMechanism,submitJoin,hintMechanism,type Mechanism,type MechanismView} from './mechanisms';
import {spatialDistance,recordPosition,adventureSurface} from './geometry';
import type {CombatState,Enemy} from '../combat/types';
import {spawnProjectile,unlockWeapon} from '../combat/engine';
import {distanceXZ,type V3} from '../world';
export class AdventureError extends Error {}
export interface AdventureActor {id:string;name:string;position:V3;connected:boolean;combat:CombatState}
export interface AdventureRun {
 id:string;mission:string;seed:number;stage:number;status:'active'|'failed'|'complete';revision:number;roster:{id:string;name:string}[];
 mechanisms:Record<string,Mechanism>;records:Record<string,string[]>;evidence:Record<string,{run:string;concept:string;variant:number;independent:boolean;mistakes:number;hints:number}>;learned:string[];collected:string[];routeOpen:boolean;checkpoint:number;stageAt:number;wave:boolean;
 bossCycle:number;exposedUntil:number;lastHealthPhase:number;message:string;event:{active:boolean;collected:string[];complete:boolean};
}
export interface AdventureView {id:string;mission:string;title:string;status:AdventureRun['status'];stage:number;stageTitle:string;revision:number;target:V3;routeOpen:boolean;checkpoint:number;message:string;operator?:string;roster:{id:string;name:string;ready:boolean;mistakes:number;hints:number}[];records:string[];mechanism?:MechanismView;hint?:string;boss?:{name:string;health:number;maxHealth:number;shielded:boolean;phase:number;telegraph?:{position:V3;at:number;radius:number}};event:{active:boolean;collected:string[];complete:boolean}}
export const STAGES=['Reach the mission entrance','Collect the maintenance cache','Restore your assigned mechanism','Cross the restored route','Defeat the defenders','Retrieve the energy core'];
export function createAdventure(id:string,mission:string,seed:number,roster:{id:string;name:string}[],time=0):AdventureRun{
 const m=adventureMission(mission);if(!m||roster.length<1||roster.length>4||new Set(roster.map(p=>p.id)).size!==roster.length)throw new AdventureError('Invalid adventure roster.');
 return {id,mission,seed,stage:0,status:'active',revision:0,roster,mechanisms:Object.fromEntries(roster.map((p,i)=>[p.id,newMechanism(m.kind,seed+i*17)])),evidence:{},records:Object.fromEntries(roster.map(p=>[p.id,[]])),learned:[],collected:[],routeOpen:false,checkpoint:0,stageAt:time,wave:false,bossCycle:0,exposedUntil:0,lastHealthPhase:0,message:m.intro,event:{active:false,collected:[],complete:false}};
}
export function adventureTarget(run:AdventureRun):V3{const m=adventureMission(run.mission)!;if(m.kind==='index'&&run.stage>=4)return INDEX_EXIT;return run.stage<2?m.entry:run.stage===2?m.terminal:run.stage===3?[m.core[0],m.core[1],m.core[2]+.7]:run.stage===4?m.terminal:m.core;}
const eligible=(run:AdventureRun,actors:AdventureActor[])=>actors.filter(a=>run.roster.some(p=>p.id===a.id)&&a.connected&&a.combat.player.status==='alive');
function stage(run:AdventureRun,next:number,time:number){run.stage=next;run.checkpoint=next;run.stageAt=time;run.revision++;run.message=STAGES[next]+'.';}
export function makeAdventureEnemy(id:string,position:V3,health:number,boss?:Enemy['boss']):Enemy{return {id,operation:'defender',active:true,state:'patrol',position:[...position],home:[...position],health,maxHealth:health,heading:0,nextThink:0,nextShot:2,disabledUntil:0,hurtAt:-100,lastSeen:0,target:[...position],path:[],pathAt:0,patrolIndex:0,coverUntil:0,boss,shielded:!!boss,phase:1};}
function spawnWave(run:AdventureRun,c:CombatState,time:number){const m=adventureMission(run.mission)!;c.enemies.splice(0,c.enemies.length);const pos:V3=[m.core[0],adventureSurface(m.world,m.core[0],m.core[2]+1,m.core[1],{mission:run.mission,routeOpen:run.routeOpen}),m.core[2]+1];
 if(m.boss)c.enemies.push(makeAdventureEnemy('adventure-boss',pos,200+80*run.roster.length,m.boss));
 else for(let i=0;i<Math.min(4,1+run.roster.length);i++)c.enemies.push(makeAdventureEnemy('adventure-drone-'+i,[pos[0]+(i%2?1:-1)*1.1,pos[1],pos[2]+Math.floor(i/2)],45));
 for(const e of c.enemies){e.nextShot=time+2;e.nextThink=time;}run.wave=true;run.event.active=false;
 if(m.boss){run.bossCycle++;resetMechanisms(run);run.message=BOSS_NAMES[m.boss]+': restore your assigned terminal to disable its shield. Red ground markers telegraph incoming shots.';}
}
function resetMechanisms(run:AdventureRun){const m=adventureMission(run.mission)!;run.mechanisms=Object.fromEntries(run.roster.map((p,i)=>[p.id,newMechanism(m.kind,run.seed+i*17+run.bossCycle*31)]));run.revision++;}
export function tickAdventure(run:AdventureRun,c:CombatState,actors:AdventureActor[],time:number,dt:number){
 if(run.status!=='active')return;const active=eligible(run,actors),m=adventureMission(run.mission)!;
 if(!active.length){if(actors.length&&actors.every(a=>a.combat.player.status==='dead')){run.status='failed';run.message='Signal lost. Retry from the last secured checkpoint.';run.revision++;}return;}
 if(run.stage===0&&active.some(a=>spatialDistance(a.position,m.entry)<3))stage(run,1,time);
 if(run.stage===2&&run.roster.every(p=>run.mechanisms[p.id].done)){run.learned=run.roster.map(p=>p.id);run.routeOpen=true;for(const a of active){a.combat.player.energy=Math.min(100,a.combat.player.energy+25);if(m.kind==='join')unlockWeapon(a.combat,'logic');if(m.kind==='binary')a.combat.precision=true;if(m.kind==='keys'){a.combat.shieldUnlocked=true;a.combat.player.shield=50;}if(m.kind==='deadlock'){a.combat.empUnlocked=true;a.combat.player.energy=Math.max(60,a.combat.player.energy);}if(m.kind==='scheduling')a.combat.player.speedUntil=time+15;if(m.kind==='memory')a.combat.player.shield=Math.max(30,a.combat.player.shield);if(m.kind==='index')a.combat.player.speedUntil=time+15;if(m.kind==='sorting')a.combat.player.shield=Math.max(30,a.combat.player.shield);}stage(run,3,time);run.message='Validated learning restored the physical route. Cross it to reach the encounter.';}
 if(run.stage===3&&active.some(a=>spatialDistance(a.position,m.core)<2)){stage(run,4,time);spawnWave(run,c,time);}
 if(run.stage===4){
  if(!run.wave)spawnWave(run,c,time);
  const boss=c.enemies.find(e=>e.boss&&e.state!=='dead');
  if(boss){
   const phase=boss.health>boss.maxHealth*2/3?1:boss.health>boss.maxHealth/3?2:3;boss.phase=phase;
   if(phase>run.lastHealthPhase){run.lastHealthPhase=phase;if(phase>1){boss.shielded=true;run.bossCycle++;resetMechanisms(run);run.message='New shield phase: a fresh terminal instance is active. Keep moving between telegraphs.';}}
   if(!boss.shielded&&time>=run.exposedUntil){boss.shielded=true;run.bossCycle++;resetMechanisms(run);run.message='Shield recharged. Restore the fresh mechanism for another attack window.';}
   const assigned=run.roster[(run.bossCycle-1)%run.roster.length];
   if(boss.shielded&&run.mechanisms[assigned.id].done){boss.shielded=false;run.exposedUntil=time+14;run.revision++;run.message='Shield disabled for 14 seconds. Use movement, cover and weapons to hit the glowing central core.';}
   stepBoss(boss,c,active,time,dt);
  }
  const escaped=m.kind==='index'&&active.some(a=>spatialDistance(a.position,INDEX_EXIT)<2.2);if(escaped)for(const e of c.enemies)e.active=false;
  if(escaped||c.enemies.length&&c.enemies.every(e=>e.state==='dead')){stage(run,5,time);run.message='Defenders offline. Approach the core and interact to secure your mission.';}
 }
}
function stepBoss(e:Enemy,c:CombatState,actors:AdventureActor[],time:number,dt:number){
 const target=actors.reduce((a,b)=>distanceXZ(a.position,e.position)<distanceXZ(b.position,e.position)?a:b),phase=e.phase??1;
 const angle=time*(e.boss==='sentinel'?.65:.3),radius=e.boss==='sentinel'?1.2:.55;e.position[0]=e.home[0]+Math.sin(angle)*radius;e.position[2]=e.home[2]+Math.cos(angle)*radius;e.heading=Math.atan2(target.position[0]-e.position[0],target.position[2]-e.position[2]);e.state='attack';
 if(e.disabledUntil>time)return;
 if(!e.telegraph&&time>=e.nextShot){e.telegraph={position:[...target.position],at:time+Math.max(.95,1.65-phase*.12),radius:e.boss==='titan'?2.4:1.5};e.nextShot=time+Math.max(2.7,4.6-phase*.4);}
 if(e.telegraph&&time>=e.telegraph.at){const origin:V3=[e.position[0],e.position[1]+1.3,e.position[2]],aim:V3=[e.telegraph.position[0]-origin[0],e.telegraph.position[1]+.9-origin[1],e.telegraph.position[2]-origin[2]],count=e.boss==='guardian'?3:e.boss==='sentinel'?5:4;
  for(let i=0;i<count;i++){const a=(i-(count-1)/2)*.13,dx=aim[0]*Math.cos(a)-aim[2]*Math.sin(a),dz=aim[0]*Math.sin(a)+aim[2]*Math.cos(a);spawnProjectile(c,e.id,'enemy',origin,[dx,aim[1],dz],10+phase*3,13+phase,.18);}
  e.telegraph=undefined;
 }
 // Rotation/position are time-based; dt is deliberately not used to add client damage.
 void dt;
}
function learningEvidence(run:AdventureRun,id:string,m:Mechanism){const mapping:Record<string,string>={join:'sql-join',binary:'binary-search',bfs:'graph-bfs',scheduling:'cpu-scheduling'};if(run.stage===2&&m.done&&!run.evidence[id]&&mapping[m.kind])run.evidence[id]={run:run.id,concept:mapping[m.kind],variant:m.seed%8,independent:m.mistakes===0&&m.hints===0,mistakes:m.mistakes,hints:m.hints};}
export function adventureAction(run:AdventureRun,c:CombatState,actors:AdventureActor[],id:string,type:string,data:Record<string,unknown>,time:number){
 if(run.status!=='active')throw new AdventureError('Start or retry an active mission.');const a=eligible(run,actors).find(a=>a.id===id),m=adventureMission(run.mission);if(!a||!m)throw new AdventureError('Only a connected, alive assigned participant can act.');
 if(data.revision!==run.revision)throw new AdventureError('Mission changed. Use the latest synchronized checkpoint.');
 if(type==='cache'){if(run.stage!==1||spatialDistance(a.position,m.entry)>3)throw new AdventureError('Approach the current maintenance cache.');if(run.collected.includes(id))throw new AdventureError('Your cache was already collected.');run.collected.push(id);unlockWeapon(a.combat,'blaster');a.combat.player.energy=Math.max(60,a.combat.player.energy);a.combat.player.reserve=Math.min(240,a.combat.player.reserve+24);a.combat.player.pickupAt=time;if(run.roster.every(p=>run.collected.includes(p.id)))stage(run,2,time);}
 else if(type==='record'){const table=String(data.table);if(m.kind!=='join'||run.stage!==2||!['students','marks'].includes(table)||spatialDistance(a.position,recordPosition(m.terminal,table))>1.2||run.records[id].includes(table))throw new AdventureError('Approach the uncollected table record on the upper floor.');run.records[id].push(table);a.combat.player.pickupAt=time;run.message='Recovered '+table+' records for your SQL terminal.';}
 else if(type==='step'||type==='sql'||type==='run'||type==='hint'){
  const boss=c.enemies.find(e=>e.boss&&e.state!=='dead');if(run.stage!==2&&!(run.stage===4&&boss?.shielded))throw new AdventureError('The mechanism is not active at this stage.');if(spatialDistance(a.position,m.terminal)>7)throw new AdventureError('Approach your physical terminal on the correct floor.');const mech=run.mechanisms[id];if(m.kind==='join'&&run.records[id].length<2)throw new AdventureError('Recover both upper-floor table records first.');
  if(type==='hint'){if(mech.hints>=4)throw new AdventureError('All four fallback hints are visible.');mech.hints++;run.message=hintMechanism(mech,mech.hints);}
  else if(type==='sql'||type==='run'){if(typeof data.source!=='string'||data.source.length>4000)throw new AdventureError('Restricted SQL is limited to 4,000 characters.');const result=submitJoin(mech,data.source,type==='sql');run.message=result.message;learningEvidence(run,id,mech);run.revision++;return result;}
  else {if(typeof data.operation!=='string')throw new AdventureError('Choose a physical mechanism operation.');const result=operateMechanism(mech,data.operation);run.message=result.message;learningEvidence(run,id,mech);}
 }
 else if(type==='core'){if(run.stage!==5||spatialDistance(a.position,m.kind==='index'?INDEX_EXIT:m.core)>2.8)throw new AdventureError('Defeat the defenders or escape the index patrol, then approach the recovered core.');if(!run.roster.every(p=>run.collected.includes(p.id)&&run.learned.includes(p.id)))throw new AdventureError('Every assigned player must contribute.');run.status='complete';run.message=m.recap;run.checkpoint=5;}
 else if(type==='event'){if(run.stage!==2||spatialDistance(a.position,m.entry)>3||run.event.collected.includes(id))throw new AdventureError('Optional recovery cache unavailable here.');run.event.active=true;run.event.collected.push(id);a.combat.player.shield=Math.min(50,a.combat.player.shield+20);a.combat.player.pickupAt=time;run.event.complete=run.roster.every(p=>run.event.collected.includes(p.id));run.message='Lost data recovered: +20 shield. This optional event does not complete your learning role.';}
 else throw new AdventureError('Unknown adventure action.');run.revision++;
}
export function adventureView(run:AdventureRun,c:CombatState,id:string):AdventureView{const m=adventureMission(run.mission)!,mech=run.mechanisms[id],boss=c.enemies.find(e=>e.boss),activeMechanism=run.stage===2||run.stage===4&&!!boss?.shielded;
 return {id:run.id,mission:run.mission,title:m.title,status:run.status,stage:run.stage,stageTitle:run.status==='complete'?'Mission secured':run.status==='failed'?'Retry checkpoint':m.kind==='index'&&run.stage===4?'Escape pursuing drones to northern extraction':STAGES[run.stage],revision:run.revision,target:adventureTarget(run),routeOpen:run.routeOpen,checkpoint:run.checkpoint,message:run.message,operator:run.stage===4?run.roster[(run.bossCycle-1)%run.roster.length]?.name:undefined,roster:run.roster.map(p=>({...p,ready:!!run.mechanisms[p.id]?.done,mistakes:run.mechanisms[p.id]?.mistakes??0,hints:run.mechanisms[p.id]?.hints??0})),records:run.records[id]??[],mechanism:mech&&activeMechanism&&(m.kind!=='join'||run.records[id]?.length===2)?mechanismView(mech):undefined,hint:mech?.hints?hintMechanism(mech,mech.hints):undefined,boss:boss?{name:BOSS_NAMES[boss.boss!],health:boss.health,maxHealth:boss.maxHealth,shielded:!!boss.shielded,phase:boss.phase??1,telegraph:boss.telegraph}:undefined,event:run.event};
}
export function resumeAdventure(saved:AdventureRun,id:string,time:number):AdventureRun{const run=structuredClone(saved);run.id=id;run.status='active';run.stage=run.checkpoint;run.stageAt=time;run.wave=false;run.lastHealthPhase=0;run.exposedUntil=0;run.revision++;run.message='Checkpoint restored. Live defenders restart; completed route and personal learning remain.';return run;}
