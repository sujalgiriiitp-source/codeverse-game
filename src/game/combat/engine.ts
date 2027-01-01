import {WORLDS} from '../universe/worlds';
import {terrainHeight} from '../universe/surfaces';
import {SPAWN,CHALLENGES,type Collider,type MissionId,type V3} from '../world';
import {BLEED_SECONDS,CLIP_SIZE,DIFFICULTY,IMPACT_CAPACITY,PROJECTILE_CAPACITY,RELOAD_SECONDS,REVIVE_SECONDS,WEAPONS} from './config';
import {distance,findPath,moveToward,nearestCover,segmentBox,segmentSphere,visible} from './navigation';
import type {CombatEvent,CombatState,Difficulty,Enemy,OperationId,WeaponId} from './types';

const anchors:{operation:OperationId;positions:V3[]}[]=[
  {operation:'defender',positions:[[-4,0,8],[4,0,5],[2,0,-2]]},
  {operation:'assault',positions:[[12,0,-14],[20,0,-16],[15,0,-10]]},
  {operation:'escape',positions:[[-12,0,-5],[-18,0,-10],[-8,0,-9]]},
];
export const OPERATION_INFO:Record<OperationId,{title:string;reward:string;recap:string}>={
  defender:{title:'Data Defender',reward:'+25 energy · +600 XP · checkpoint secured',recap:'A primary key identifies one row uniquely and cannot be NULL. Your reliable identity powered the defensive shield.'},
  assault:{title:'JOIN Tower Assault',reward:'+25 energy · +600 XP · escape route unlocked',recap:'INNER JOIN returns only matching keys from both tables. Connecting those records powered Logic Pulse.'},
  escape:{title:'Index Garden Escape',reward:'Operation complete · +600 XP',recap:'An index maps search keys to record locations. Faster lookup powered a burst of movement speed; indexes also cost storage and write work.'},
};
function event(s:CombatState,type:CombatEvent['type'],message?:string){s.events.push({id:++s.eventId,type,message});if(s.events.length>20)s.events.shift();}
function enemyCenter(e:Enemy):V3{return [e.position[0],e.position[1]+1.15,e.position[2]];}
function playerCenter(s:CombatState):V3{return [s.player.position[0],s.player.position[1]+1.1,s.player.position[2]];}
function makeEnemies(difficulty:Difficulty):Enemy[]{
  return anchors.flatMap(({operation,positions})=>positions.map((position,i)=>({
    id:`${operation}-${i}`,operation,active:operation==='defender',state:'patrol',position:[...position] as V3,home:[...position] as V3,
    health:DIFFICULTY[difficulty].health,maxHealth:DIFFICULTY[difficulty].health,heading:0,nextThink:i*.065,nextShot:2+i*.35,
    disabledUntil:0,hurtAt:-100,lastSeen:-100,target:[...position] as V3,path:[],pathAt:0,patrolIndex:i,coverUntil:0,
  })));
}
/** New worlds share the same enemy FSM, projectiles, damage and navigation. */
function arenaEnemies(difficulty:Difficulty,arena:'dbms'|'dsa'|'os'){
 const enemies=makeEnemies(difficulty);if(arena==='dbms')return enemies;
 const positions:V3[]=[[-18,0,3],[18,0,2],[-10,0,-10],[9,0,-9],[-17,0,-23],[17,0,-24]];
 return enemies.slice(0,positions.length).map((e,i)=>({...e,id:`${arena}-enemy-${i}`,archetype:WORLDS[arena].enemyNames[i%3],active:true,position:[...positions[i]] as V3,home:[...positions[i]] as V3,target:[...positions[i]] as V3}));
}
export function createCombat(difficulty:Difficulty='easy',arena:'dbms'|'dsa'|'os'='dbms'):CombatState{
  return {arena,empUnlocked:arena==='dbms',time:0,difficulty,player:{position:[...SPAWN],health:100,shield:0,status:'alive',energy:20,weapon:'blaster',owned:[],magazine:CLIP_SIZE,reserve:24,
    reloadUntil:0,nextShot:0,shotAt:-100,hurtAt:-100,pickupAt:-100,knockedAt:-100,knockUntil:0,reviving:false,reviveAt:0,revivedAt:-100,
    invulnerableUntil:7,speedUntil:0,logicUntil:0,shieldReadyAt:0,empReadyAt:0,empAt:-100,deaths:0,respawns:0},
    enemies:arenaEnemies(difficulty,arena),projectiles:Array.from({length:PROJECTILE_CAPACITY},()=>({active:false,owner:'player',weapon:'blaster',position:[0,0,0],velocity:[0,0,0],damage:0,life:0,radius:.1})),
    impacts:Array.from({length:IMPACT_CAPACITY},()=>({active:false,position:[0,0,0],until:0,color:'#fff',size:.2})),
    operations:[{id:'defender',status:'ready',hold:0,rewarded:false},{id:'assault',status:'locked',hold:0,rewarded:false},{id:'escape',status:'locked',hold:0,rewarded:false}],
    solved:[],collected:0,indexBoostActivated:false,terminalHealth:100,checkpoint:[...SPAWN],eventId:0,events:[],kills:0,victoryAt:-100,droppedShots:0,revisionAt:0};
}
export function effect(s:CombatState,position:V3,color:string,size=.4){
  const fx=s.impacts.find(e=>!e.active)??s.impacts[0];Object.assign(fx,{active:true,position:[...position],color,size,until:s.time+.3});
}
export function spawnProjectile(s:CombatState,owner:string,weapon:WeaponId|'enemy',position:V3,direction:V3,damage:number,speed:number,radius:number){
  const slot=s.projectiles.find(p=>!p.active);if(!slot){s.droppedShots++;return false;}
  const length=Math.hypot(...direction);if(length<.001||!Number.isFinite(length))return false;
  Object.assign(slot,{active:true,owner,weapon,position:[...position],velocity:direction.map(n=>n/length*speed) as V3,damage,life:2.8,radius});return true;
}
export function equipWeapon(s:CombatState,id:WeaponId){
  if(s.player.status!=='alive'||!s.player.owned.includes(id))return false;
  if(s.player.weapon!==id){s.player.weapon=id;s.player.reloadUntil=0;s.player.shotAt=-100;}
  return true;
}
export function unlockWeapon(s:CombatState,id:WeaponId){
  if(!s.player.owned.includes(id))s.player.owned.push(id);
  if(s.player.owned.length===1)s.player.weapon=id;
}
export function reloadWeapon(s:CombatState){
  const p=s.player;if(p.status!=='alive'||p.weapon!=='plasma'||p.reloadUntil>s.time||p.magazine>=CLIP_SIZE||p.reserve<1)return false;
  p.reloadUntil=s.time+RELOAD_SECONDS;event(s,'notice','Reloading plasma cells…');return true;
}
function muzzleHeight(crouched:boolean) { return crouched ? .87 : 1.35; }

export function firePlayer(s:CombatState,direction:V3,crouched=false,walls?:Collider[]){
  const p=s.player,w=WEAPONS[p.weapon];
  if(p.status!=='alive'||!p.owned.includes(p.weapon)||p.nextShot>s.time||p.reloadUntil>s.time)return false;
  if(p.weapon==='plasma'&&p.magazine===0){reloadWeapon(s);return false;}
  if(p.energy<w.energy)return false;
  const length=Math.hypot(...direction);if(length<.001||!Number.isFinite(length))return false;
  const dir=direction.map(n=>n/length) as V3;
  const shoulder:V3=[p.position[0],p.position[1]+muzzleHeight(crouched),p.position[2]];
  let origin:V3=[shoulder[0]+dir[0]*.55,shoulder[1]+dir[1]*.55,shoulder[2]+dir[2]*.55];
  // A long muzzle must not spawn a bolt beyond a thin wall at point-blank range.
  if(walls)for(const wall of walls){
    if(segmentBox(shoulder,origin,wall,w.radius)!==null){origin=shoulder;break;}
  }
  if(!spawnProjectile(s,'player',p.weapon,origin,dir,w.damage*(p.logicUntil>s.time?1.5:1),w.speed,w.radius))return false;
  p.energy-=w.energy;if(p.weapon==='plasma')p.magazine--;p.nextShot=s.time+w.cooldown;p.shotAt=s.time;event(s,p.weapon);return true;
}
/** Aim along the camera reticle, then converge the muzzle on that world-space point. */
export function aimDirection(s:CombatState,origin:V3,direction:V3,colliders:Collider[],crouched=false,
  players?:readonly {id:string;status:string;body:{position:V3}}[],selfId?:string):V3{
  const end=direction.map((d,i)=>origin[i]+d*65) as V3;let nearest=1;
  for(const c of colliders){const t=segmentBox(origin,end,c);if(t!==null)nearest=Math.min(nearest,t);}
  for(const e of s.enemies){if(!e.active||e.state==='dead')continue;const t=segmentSphere(origin,end,enemyCenter(e),e.boss?1.1:.72);if(t!==null)nearest=Math.min(nearest,t);}
  if(players)for(const other of players){
    if(other.id===selfId||other.status==='dead')continue;
    const [x,y,z]=other.body.position;
    const hit=segmentSphere(origin,end,[x,y+1.1,z],.5);
    if(hit!==null)nearest=Math.min(nearest,hit);
  }
  const target=origin.map((n,i)=>n+(end[i]-n)*nearest) as V3,muzzle=playerCenter(s);
  muzzle[1]=s.player.position[1]+muzzleHeight(crouched);
  const vector=target.map((n,i)=>n-muzzle[i]) as V3,length=Math.hypot(...vector);
  return length>.01?vector.map(n=>n/length) as V3:direction;
}
export function damagePlayer(s:CombatState,damage:number){
  const p=s.player;if(p.status!=='alive'||p.invulnerableUntil>s.time||!Number.isFinite(damage)||damage<=0)return 0;
  const absorbed=Math.min(p.shield,damage);p.shield-=absorbed;const lost=Math.min(p.health,damage-absorbed);p.health-=lost;p.hurtAt=s.time;event(s,'hurt');
  if(p.health===0){p.status='knocked';p.knockedAt=s.time;p.knockUntil=s.time+BLEED_SECONDS;p.reloadUntil=0;p.reviving=false;p.deaths++;event(s,'knock','You are knocked. Use a Revive Token or recover at your checkpoint.');}
  return lost+absorbed;
}
export function damageEnemy(s:CombatState,e:Enemy,damage:number){
  if(e.shielded||!e.active||e.state==='dead'||!Number.isFinite(damage)||damage<=0)return false;
  e.health=Math.max(0,e.health-damage);e.hurtAt=s.time;e.lastSeen=s.time;e.nextThink=0;e.pathAt=0;
  if(e.health===0){e.state='dead';s.kills++;s.player.energy=Math.min(100,s.player.energy+12);effect(s,enemyCenter(e),'#ffbd88',1);return true;}
  e.state=e.health/e.maxHealth<.34?'retreat':'chase';return false;
}
export function useEMP(s:CombatState){
  const p=s.player;if(s.empUnlocked===false||p.status!=='alive'||p.energy<40||p.empReadyAt>s.time)return false;
  p.energy-=40;p.empReadyAt=s.time+12;p.empAt=s.time;
  for(const e of s.enemies)if(e.active&&e.state!=='dead'&&distance(e.position,p.position)<=11){e.disabledUntil=s.time+5;e.state='disabled';e.path=[];}
  // EMP also dissipates incoming energy bolts in its radius.
  for(const shot of s.projectiles)if(shot.active&&shot.owner!=='player'&&distance(shot.position,p.position)<11)shot.active=false;
  event(s,'emp','EMP shockwave: nearby sentinels disabled for 5 seconds.');return true;
}
export function rechargeShield(s:CombatState){
  const p=s.player;if(p.status!=='alive'||(!s.solved.includes('primary')&&!s.shieldUnlocked)||p.shield>=50||p.energy<15||p.shieldReadyAt>s.time)return false;
  p.shield=50;p.energy-=15;p.shieldReadyAt=s.time+12;effect(s,playerCenter(s),'#8cbaff',1.4);return true;
}
export function rewardConcept(s:CombatState,id:MissionId){
  if(s.solved.includes(id))return false;s.solved.push(id);const p=s.player;p.energy=Math.min(100,p.energy+25);
  if(id==='primary')p.shield=50;
  if(id==='join')unlockWeapon(s,'logic');
  if(id==='normalization')p.invulnerableUntil=Math.max(p.invulnerableUntil,s.time+12);
  event(s,'success',id==='index'?'Index decoded. Use the earned Speed Boost to begin the escape.':id==='join'?'INNER JOIN decoded. Logic Pulse is available in your weapon rack.':id==='primary'?'Primary key verified. Defensive shield unlocked.':'Normalization stabilized. Protection active for 12 seconds.');return true;
}
export function activateSpeed(s:CombatState){s.player.speedUntil=s.time+15;if(s.solved.includes('index'))s.indexBoostActivated=true;}
export function beginRevive(s:CombatState,source:'self'|'teammate'='self'){
  const p=s.player;if(p.status!=='knocked'||p.reviving)return false;
  p.reviving=true;p.reviveAt=s.time+REVIVE_SECONDS;event(s,'notice',source==='self'?'Self-revive started.':'Revival started.');return true;
}
function finishRevive(s:CombatState){
  const p=s.player;p.status='alive';p.health=60;p.shield=0;p.reviving=false;p.revivedAt=s.time;p.invulnerableUntil=s.time+4;event(s,'success','Back on your feet. Four seconds of recovery protection.');
}
export function restoreOperations(s:CombatState,ids:OperationId[]){
  let prefix=true;
  for(const op of s.operations){if(prefix&&ids.includes(op.id)){op.status='complete';op.rewarded=true;s.enemies.filter(e=>e.operation===op.id).forEach(e=>{e.active=false;e.health=0;e.state='dead';});}
    else {op.status=prefix?'ready':'locked';prefix=false;}}
  if(s.operations[1].status==='ready'){s.operations[1].status='active';s.enemies.filter(e=>e.operation==='assault').forEach(e=>{e.active=true;});}
  if(s.operations[0].status==='complete')s.checkpoint=[0,0,-8];
  if(s.operations[1].status==='complete')s.checkpoint=[0,0,-12];
}
export function recoverCheckpoint(s:CombatState){
  const p=s.player;p.position=[...s.checkpoint];p.health=100;p.shield=0;p.status='alive';p.reviving=false;p.reloadUntil=0;p.revivedAt=s.time;p.invulnerableUntil=s.time+6;p.respawns++;
  p.magazine=CLIP_SIZE;p.reserve=Math.max(24,p.reserve);p.energy=Math.max(20,p.energy);s.terminalHealth=100;
  for(const shot of s.projectiles)shot.active=false;
  const fresh=arenaEnemies(s.difficulty,s.arena??'dbms');
  if(s.arena&&s.arena!=='dbms'){for(const e of s.enemies)if(e.state!=='dead')Object.assign(e,fresh.find(n=>n.id===e.id),{nextShot:s.time+2});event(s,'notice','Recovered at the world landing zone. Learning and defeated enemies are preserved.');return;}
  for(const op of s.operations){if(op.status==='complete')continue;if(op.status==='failed')op.status='active';op.hold=0;
    s.enemies.filter(e=>e.operation===op.id).forEach(e=>{const initial=fresh.find(n=>n.id===e.id)!;Object.assign(e,initial,{active:op.status==='active'||op.status==='ready',nextShot:s.time+2,nextThink:s.time});});
  }
  event(s,'notice','Recovered at the last checkpoint. Completed operations and equipment are preserved.');
}
function completed(s:CombatState,id:OperationId){
  const op=s.operations.find(o=>o.id===id)!;if(op.status==='complete')return;op.status='complete';op.rewarded=true;s.player.energy=Math.min(100,s.player.energy+25);
  event(s,'success',`${OPERATION_INFO[id].title} complete. ${OPERATION_INFO[id].reward}`);
}
function updateOperations(s:CombatState,dt:number){
  const [defender,assault,escape]=s.operations,p=s.player;
  if(defender.status==='ready'&&s.solved.includes('primary')&&p.owned.length&&s.collected){
    defender.status='active';
    // The defense wave is a new encounter; pre-clearing patrols cannot skip it.
    const fresh=makeEnemies(s.difficulty);for(const e of s.enemies.filter(e=>e.operation==='defender'))Object.assign(e,fresh.find(n=>n.id===e.id),{active:true,nextThink:s.time,nextShot:s.time+1.5});
    event(s,'notice','Data Defender active. Stay near the Primary Key terminal, protect it, and defeat three sentinels.');}
  if(defender.status==='active'){
    if(s.terminalHealth<=0){defender.status='failed';event(s,'notice','The database terminal went offline. Recover at the checkpoint to retry.');return;}
    if(p.status==='alive'&&distance(p.position,CHALLENGES[0].position)<7)defender.hold=Math.min(18,defender.hold+dt);
    if(defender.hold>=18&&s.enemies.filter(e=>e.operation==='defender').every(e=>e.state==='dead')){
      completed(s,'defender');s.checkpoint=[0,0,-8];assault.status='active';s.enemies.filter(e=>e.operation==='assault').forEach(e=>{e.active=true;e.nextShot=s.time+1;});
    }
  }
  if(assault.status==='active'&&s.solved.includes('join')&&s.enemies.filter(e=>e.operation==='assault').every(e=>e.state==='dead')){
    completed(s,'assault');s.checkpoint=[0,0,-12];escape.status='ready';
  }
  if(escape.status==='ready'&&s.solved.includes('index')&&s.indexBoostActivated&&p.speedUntil>s.time&&s.collected>=3){
    escape.status='active';s.enemies.filter(e=>e.operation==='escape').forEach(e=>{e.active=true;e.nextShot=s.time+1;});event(s,'notice','Index Garden Escape: pursuers activated. Reach northern extraction; you do not need to defeat them.');
  }
  if(escape.status==='active'&&p.status==='alive'&&distance(p.position,[0,0,-29])<3){completed(s,'escape');s.victoryAt=s.time;}
}
export function currentObjective(s:CombatState):{title:string;text:string;progress:string}{
  const [d,a,e]=s.operations;
  if(d.status==='failed')return {title:'Database terminal offline',text:'Retry the current operation from your checkpoint.',progress:'Recovery required'};
  if(d.status==='ready')return {title:'Data Defender · gear up',text:!s.player.owned.length?'Collect the Energy Blaster near the landing zone.':!s.collected?'Collect a cache to power the terminal.':'Solve the Primary Key challenge to power your shield.',progress:'EQUIP → LEARN → DEFEND'};
  if(d.status==='active')return {title:'Defend the database terminal',text:'Stay within 7 m of the Primary Key terminal and defeat its sentinels.',progress:`${Math.floor(d.hold)} / 18 s secured · ${s.enemies.filter(n=>n.operation==='defender'&&n.state==='dead').length} / 3 defeated`};
  if(a.status==='active')return {title:'JOIN Tower Assault',text:s.solved.includes('join')?'Equip Logic Pulse (3) and defeat the tower defenders.':'Reach JOIN Tower and connect Students to Marks using INNER JOIN.',progress:`${s.enemies.filter(n=>n.operation==='assault'&&n.state==='dead').length} / 3 defenders defeated`};
  if(e.status==='ready')return {title:'Index Garden Escape · prepare',text:!s.solved.includes('index')?'Solve the Index Garden challenge.':!s.indexBoostActivated||s.player.speedUntil<=s.time?'Use a Speed Boost from your inventory.':'Collect at least three useful loot caches.',progress:`${Math.min(3,s.collected)} / 3 caches · speed ${s.player.speedUntil>s.time?'active':'needed'}`};
  if(e.status==='active')return {title:'Escape to northern extraction',text:'Outrun the pursuing sentinels. Head north to the extraction ring.',progress:`${Math.ceil(distance(s.player.position,[0,0,-29]))} m to extraction`};
  return {title:'All operations complete',text:'The city network is secure. Review your DBMS field notes.',progress:'3 / 3 OPERATIONS'};
}
function chooseTarget(s:CombatState,e:Enemy):V3{
  if((!s.arena||s.arena==='dbms')&&e.operation==='defender'&&s.operations[0].status==='active'&&distance(e.position,s.player.position)>8)return [0,0,5.5];
  return s.player.position;
}
function thinkEnemy(s:CombatState,e:Enemy,colliders:Collider[]){
  const previous=e.state;
  const config=DIFFICULTY[s.difficulty],target=chooseTarget(s,e),d=distance(e.position,target),los=visible(enemyCenter(e),[target[0],target[1]+1.1,target[2]],colliders);
  const targetingTerminal=e.operation==='defender'&&s.operations[0].status==='active'&&target!==s.player.position;
  const awake=s.player.status==='alive'||targetingTerminal;
  if(awake&&((d<config.detect&&los)||s.time-e.hurtAt<5||e.operation==='escape'&&s.operations[2].status==='active'))e.lastSeen=s.time;
  if(e.health/e.maxHealth<.34&&awake){
    const awayX=e.position[0]-target[0],awayZ=e.position[2]-target[2],awayLength=Math.hypot(awayX,awayZ)||1;
    e.state='retreat';e.target=nearestCover(e.position,target,colliders)??[Math.max(-25,Math.min(25,e.position[0]+awayX/awayLength*8)),0,Math.max(-31,Math.min(21,e.position[2]+awayZ/awayLength*8))];
    if(distance(e.position,e.target)<1){e.state='cover';e.coverUntil=Math.max(e.coverUntil,s.time+1.2);}
  }else if(e.state==='cover'&&s.time<e.coverUntil){/* finish a short cover dwell */}
  else if(awake&&s.time-e.lastSeen<5){
    if(s.time-e.hurtAt<.8&&s.difficulty!=='easy'){
      const cover=nearestCover(e.position,target,colliders);
      if(cover){e.state='cover';e.target=cover;e.coverUntil=s.time+1.5;}else {e.state=d<=config.range&&los?'attack':'chase';e.target=[...target];}
    }else {e.state=d<=config.range&&los?'attack':'chase';e.target=[...target];}
  }else {
    e.state='patrol';if(distance(e.position,e.target)<.8||distance(e.target,e.home)>4){e.patrolIndex++;const a=e.patrolIndex*Math.PI/2;e.target=[e.home[0]+Math.cos(a)*2.5,0,e.home[2]+Math.sin(a)*2.5];}
  }
  if(s.time>=e.pathAt&&e.state!=='attack'){
    e.path=visible([e.position[0],1,e.position[2]],[e.target[0],1,e.target[2]],colliders)?[[...e.target]]:findPath(e.position,e.target,colliders);e.pathAt=s.time+.9;
  }
  if(e.state==='attack'&&previous!=='attack')e.nextShot=Math.max(e.nextShot,s.time+config.reaction);
}
export function updateEnemy(s:CombatState,e:Enemy,dt:number,colliders:Collider[]){
  if(e.boss||!e.active||e.state==='dead')return;
  if(e.disabledUntil>s.time){e.state='disabled';return;}
  if(e.state==='disabled'){e.state='patrol';e.nextThink=0;e.nextShot=Math.max(e.nextShot,s.time+DIFFICULTY[s.difficulty].reaction);}
  if(s.time>=e.nextThink){thinkEnemy(s,e,colliders);e.nextThink=s.time+.2;}
  const config=DIFFICULTY[s.difficulty];
  if(e.state==='attack'){
    const target=chooseTarget(s,e);e.heading=Math.atan2(target[0]-e.position[0],target[2]-e.position[2]);
    if(s.time>=e.nextShot){const origin=enemyCenter(e),aim:V3=[target[0]-origin[0],target[1]+1.1-origin[1],target[2]-origin[2]];
      if(visible(origin,[target[0],target[1]+1.1,target[2]],colliders))spawnProjectile(s,e.id,'enemy',origin,aim,config.damage,18,.14);
      e.nextShot=s.time+config.cooldown;
    }
  }else {
    if((e.state==='cover'||e.state==='retreat')&&e.health<e.maxHealth*.5&&!visible(enemyCenter(e),playerCenter(s),colliders))e.health=Math.min(e.maxHealth*.5,e.health+dt*4);
    while(e.path.length&&distance(e.position,e.path[0])<.6)e.path.shift();
    const next=e.path[0];if(next){e.heading=Math.atan2(next[0]-e.position[0],next[2]-e.position[2]);e.position=moveToward(e.position,next,config.speed*(e.state==='patrol'?.5:e.state==='retreat'?1.2:1),dt,colliders);}
  }
}
function updateProjectiles(s:CombatState,dt:number,colliders:Collider[]){
  for(const shot of s.projectiles){if(!shot.active)continue;
    const from=shot.position,to=from.map((n,i)=>n+shot.velocity[i]*dt) as V3;let tHit=1.01,enemy:Enemy|undefined,target:'world'|'player'|'terminal'='world';
    for(const c of colliders){const t=segmentBox(from,to,c,shot.radius);if(t!==null&&t<tHit){tHit=t;enemy=undefined;target='world';}}
    if(shot.owner==='player'){
      for(const e of s.enemies){if(!e.active||e.state==='dead')continue;const t=segmentSphere(from,to,enemyCenter(e),(e.boss?1.1:.65)+shot.radius+(s.precision?.22:0));if(t!==null&&t<tHit){tHit=t;enemy=e;}}
    }else {
      if(s.player.status==='alive'){const t=segmentSphere(from,to,playerCenter(s),.5+shot.radius);if(t!==null&&t<tHit){tHit=t;target='player';}}
      if(s.operations[0].status==='active'){const t=segmentSphere(from,to,[0,1.1,5.5],.75+shot.radius);if(t!==null&&t<tHit){tHit=t;target='terminal';}}
    }
    if(tHit<=1){shot.position=from.map((n,i)=>n+(to[i]-n)*tHit) as V3;shot.active=false;
      if(enemy)damageEnemy(s,enemy,shot.damage);else if(target==='player')damagePlayer(s,shot.damage);else if(target==='terminal')s.terminalHealth=Math.max(0,s.terminalHealth-shot.damage);
      effect(s,shot.position,shot.owner==='player'?'#d7ff7f':'#ff748c',shot.weapon==='logic'?1:.35);
    }else{shot.position=to;shot.life-=dt;if(shot.life<=0||to[1]<(s.adventure?-5:.05)||to[1]>40)shot.active=false;}
  }
}
/** Shared authoritative timers, reused by the co-op server without duplicating the AI tick. */
export function advancePlayerTimers(s:CombatState){const p=s.player;
    if(p.reloadUntil&&s.time>=p.reloadUntil){const amount=Math.min(CLIP_SIZE-p.magazine,p.reserve);p.magazine+=amount;p.reserve-=amount;p.reloadUntil=0;}
    if(p.status==='knocked'){
      if(p.reviving&&s.time>=p.reviveAt)finishRevive(s);
      else if(s.time>=p.knockUntil){p.status='dead';p.reviving=false;event(s,'knock','Signal lost. Recover at your secured checkpoint.');}
    }

}
/** Simulation time stops with dialogs, pause, or background blur. No wall-clock combat timers. */
export function stepCombat(s:CombatState,dt:number,colliders:Collider[]){
  if(!Number.isFinite(dt)||dt<=0||s.operations.every(o=>o.status==='complete'))return;
  let remaining=Math.min(dt,.1);
  while(remaining>1e-8){const step=Math.min(1/60,remaining);remaining-=step;s.time+=step;
    advancePlayerTimers(s);
    for(const e of s.enemies){updateEnemy(s,e,step,colliders);if(!s.adventure&&s.arena&&s.arena!=='dbms')e.position[1]=terrainHeight(s.arena,e.position[0],e.position[2]);}
    updateProjectiles(s,step,colliders);if(!s.adventure&&(!s.arena||s.arena==='dbms'))updateOperations(s,step);
    for(const fx of s.impacts)if(fx.active&&fx.until<=s.time)fx.active=false;
  }
}
