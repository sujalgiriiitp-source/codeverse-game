import {evaluateDispatch,dispatchStation} from '../src/game/learning/dispatch';
import {TeachBack} from './learning/rescue';
import {randomUUID} from 'node:crypto';
import {spawnBody,stepBody,type Body} from '../src/game/physics';
import {SPAWN,distanceXZ,missionById,type Collider,type ItemKind,type MissionId,type V3} from '../src/game/world';
import {worldColliders,worldLoot,getSite,type TopicId} from '../src/game/universe/worlds';
import {terrainHeight,walkableHeight} from '../src/game/universe/surfaces';
import {createPuzzle,applyPuzzleAction,type PuzzleState} from '../src/game/universe/puzzles';
import {handlingRewards} from '../src/game/learning/handling';
import {earnedMastery} from './learning/mastery';
import {topicReward} from '../src/game/universe/progress';
import {activateSpeed,advancePlayerTimers,beginRevive,createCombat,damageEnemy,damagePlayer,equipWeapon,firePlayer,rechargeShield,reloadWeapon,rewardConcept,unlockWeapon,updateEnemy,useEMP} from '../src/game/combat/engine';
import {segmentBox,segmentSphere,visible} from '../src/game/combat/navigation';
import type {CombatState,Enemy,WeaponId} from '../src/game/combat/types';
import type {InputCommand,NetworkPlayer,RoomInfo,RoomSnapshot,TeamMission} from '../src/network/protocol';
import {EMOTES,validMove} from '../src/network/protocol';
import type {Database} from './db';
import {requireCondition} from './db';
import type {Profile} from './auth';
import type {Social} from './social';
const emptyInventory=():Record<ItemKind,number>=>({shield:0,health:0,boost:0,hint:0,blaster:0,plasma:0,ammo:0,logicBoost:0,revive:0});
export interface RuntimePlayer {profile:Profile;body:Body;combat:CombatState;inventory:Record<ItemKind,number>;collected:string[];solved:MissionId[];puzzles:Partial<Record<TopicId,PuzzleState>>;inputs:InputCommand[];lastInputAt?:number;received:number;ack:number;ready:boolean;disconnectedAt:number|null;emote:string;emoteUntil:number}
export class RoomSimulation {
 readonly teachBack=new TeachBack(this);
 cancelRevives(id:string){
  this.teachBack.leave(id);
  for(const [target,actor] of this.revives)if(target===id||actor===id){
   const p=this.players.get(target);
   if(p)p.combat.player.reviving=false;
   this.revives.delete(target);
  }
 }
 time=0;players=new Map<string,RuntimePlayer>();encounter:CombatState;revives=new Map<string,string>();
 mission:TeamMission={status:'waiting',tasks:[],kills:0,recap:''};round=randomUUID();dirty=new Set<string>();private completing=false;
 constructor(public info:RoomInfo,public db:Database,public social:Social,public emit:(type:string,payload:unknown)=>void){this.encounter=createCombat('easy',info.world);this.encounter.operations.forEach(o=>o.status='locked');}
 async add(p:Profile){const existing=this.players.get(p.id);if(existing){existing.disconnectedAt=null;existing.inputs=[];existing.received=existing.ack;this.reassignMissingRoles();return existing;}
  requireCondition(this.players.size<this.info.capacity,'Room is full.',409);
  const c=createCombat('easy',this.info.world),rows=(await this.db.query('SELECT topic,state,completed FROM learning_progress WHERE user_id=$1',[p.id])).rows;
  // Derive handling once per campaign join from this account's evidence.
  // A due review never takes away a skill the learner already demonstrated.
  if(this.info.mode==='combat'||this.info.mode==='coop'||this.info.mode==='adventure'){
   for(const row of rows)if(row.completed)handlingRewards.complete(c.player,String(row.topic));
   const mastery=await this.db.query(
    'SELECT concept,independent,variants,review_days FROM lab_mastery WHERE user_id=$1 AND independent>=3',[p.id]);
   for(const row of mastery.rows)if(earnedMastery(row))handlingRewards.master(c.player,String(row.concept));
  }
  const gear=(await this.db.query('SELECT state FROM player_inventory WHERE user_id=$1',[p.id])).rows[0]?.state as Record<string,unknown>|undefined;
  const saved=gear??{},inventory={...emptyInventory(),...(saved.inventory as Record<ItemKind,number>??{})},solved=rows.filter(r=>['primary','join','index','normalization'].includes(String(r.topic))&&r.completed).map(r=>r.topic) as MissionId[];
  c.solved=[...solved];c.shieldUnlocked=solved.includes('primary')||rows.some(r=>r.topic==='stack'&&r.completed);c.empUnlocked=this.info.world==='dbms'||rows.some(r=>r.topic==='deadlock'&&r.completed);c.precision=rows.some(r=>['binary','lab:binary-search'].includes(String(r.topic))&&r.completed);
  const owned=Array.isArray(saved.owned)?saved.owned.filter((w):w is WeaponId=>['blaster','plasma','logic'].includes(String(w))):[];for(const w of owned)unlockWeapon(c,w);if(solved.includes('join')||rows.some(r=>r.topic==='sorting'&&r.completed))unlockWeapon(c,'logic');
  for(const [key,max] of [['energy',100],['reserve',240],['magazine',12]] as const)if(typeof saved[key]==='number')c.player[key]=Math.max(0,Math.min(max,saved[key] as number));
  const index=this.players.size,body=spawnBody([SPAWN[0]+index*.9,0,SPAWN[2]]);c.player.position=[...body.position];
  c.enemies=this.encounter.enemies;c.projectiles=this.encounter.projectiles;c.impacts=this.encounter.impacts;
  const r:RuntimePlayer={profile:p,body,combat:c,inventory,collected:Array.isArray(saved.collected)?saved.collected.filter((v):v is string=>typeof v==='string'):[],solved,puzzles:Object.fromEntries(rows.filter(r=>!solved.includes(r.topic as MissionId)).map(r=>[String(r.topic),r.state])),inputs:[],received:0,ack:0,ready:false,disconnectedAt:null,emote:'',emoteUntil:0};
  this.players.set(p.id,r);this.reassignMissingRoles();this.emit('notice',`${p.username} joined ${this.info.name}.`);return r;
 }
 input(id:string,batch:unknown){const p=this.player(id);requireCondition(Array.isArray(batch)&&batch.length>0&&batch.length<=6&&p.inputs.length+batch.length<=15,'Input batch exceeds its budget.');let seq=p.received;
  for(const c of batch){requireCondition(c&&Number.isInteger(c.seq)&&c.seq===seq+1&&validMove(c.input),'Invalid or duplicate input sequence.');seq=c.seq;}
  p.received=seq;p.inputs.push(...batch.map(c=>({seq:c.seq,input:{x:c.input.x,z:c.input.z,yaw:c.input.yaw,pitch:c.input.pitch,run:c.input.run,jump:c.input.jump,boost:false,aim:c.input.aim===true,crouch:c.input.crouch===true,slide:c.input.slide===true}})));
 }
 player(id:string){const p=this.players.get(id);requireCondition(p,'Join a room first.',403);return p;}
 surface(p:RuntimePlayer,x:number,z:number){return walkableHeight(this.info.world,x,z,this.time,p.body.position[1],!!p.puzzles.stack?.done);}
 colliders(){// Exploration remains accessible. Knowledge barriers are personal side routes offline.
  return worldColliders(this.info.world,['primary','array','linked'],true);
 }
 // A gap between batches is not a release. Retain velocity for up to two
 // 20 Hz ticks, without granting movement or repeating any jump/slide intent.
 protected stepMovement(p:RuntimePlayer,dt:number,walls:Collider[],active=true){
  const c=p.combat;
  c.time=this.time;
  const command=p.disconnectedAt===null?p.inputs.shift():undefined;
  if(command){
   p.ack=command.seq;
   p.lastInputAt=this.time;
  }
  const enabled=active&&c.player.status==='alive'&&p.disconnectedAt===null;
  const waiting=p.lastInputAt!==undefined&&this.time-p.lastInputAt<=.100001;
  const mode=!enabled?'disabled':command?(c.player.owned.length?'armed':'free'):waiting?'waiting':'disabled';
  const control=command?.input??{x:0,z:0,yaw:0,run:false,jump:false,boost:false};
  p.body=stepBody(p.body,{...control,boost:c.player.speedUntil>this.time},dt,walls,
   (x,z)=>this.surface(p,x,z),mode);
  if(p.body.traversal)c.player.reloadUntil=0;
  c.player.position=[...p.body.position];
 }
 tick(dt=.05){const walls=this.colliders();for(let n=0;n<3;n++){const step=Math.min(dt,.05)/3;this.time+=step;this.encounter.time=this.time;
  for(const p of this.players.values()){
   this.stepMovement(p,step,walls);
   if(p.emoteUntil<this.time)p.emote='';
  }
  if(this.info.mode==='combat'||this.info.mode==='coop'||this.info.mode==='adventure'){
   const targets=[...this.players.values()].filter(p=>p.disconnectedAt===null&&p.combat.player.status==='alive');
   for(const e of this.encounter.enemies){if(!targets.length)break;const target=targets.reduce((a,b)=>distanceXZ(a.body.position,e.position)<distanceXZ(b.body.position,e.position)?a:b);this.encounter.player=target.combat.player;updateEnemy(this.encounter,e,step,walls);if(this.info.mode!=='adventure')e.position[1]=terrainHeight(this.info.world,e.position[0],e.position[2]);}
   this.projectiles(step);
  }
  for(const [targetId,actorId] of this.revives){const target=this.players.get(targetId),actor=this.players.get(actorId);if(!target||!actor||target.disconnectedAt!==null||target.combat.player.status==='dead'||actor.combat.player.status!=='alive'||actor.disconnectedAt!==null||distanceXZ(actor.body.position,target.body.position)>2.8||!visible([actor.body.position[0],actor.body.position[1]+1,actor.body.position[2]],[target.body.position[0],target.body.position[1]+1,target.body.position[2]],walls)){
    if(target)target.combat.player.reviving=false;this.revives.delete(targetId);
   }else if(target.combat.player.status==='alive'){this.revives.delete(targetId);this.emit('notice',`${actor.profile.username} revived ${target.profile.username}.`);}
  }
  for(const p of this.players.values())advancePlayerTimers(p.combat);
  this.teachBack.tick();
 }
 this.mission.kills=this.encounter.kills;
 }
 private projectiles(dt:number){const walls=this.colliders();for(const shot of this.encounter.projectiles){if(!shot.active)continue;const from=shot.position,to=from.map((v,i)=>v+shot.velocity[i]*dt) as V3;let at=1.01,enemy:Enemy|undefined,player:RuntimePlayer|undefined;
  for(const wall of walls){const t=segmentBox(from,to,wall,shot.radius);if(t!==null&&t<at){at=t;enemy=undefined;player=undefined;}}
  if(shot.owner.startsWith('player:'))for(const e of this.encounter.enemies){if(!e.active||e.state==='dead')continue;const t=segmentSphere(from,to,[e.position[0],e.position[1]+1.15,e.position[2]],(e.boss?1.1:.65)+shot.radius);if(t!==null&&t<at){at=t;enemy=e;}}
  else for(const p of this.players.values()){if(p.combat.player.status!=='alive'||p.disconnectedAt!==null)continue;const t=segmentSphere(from,to,[p.body.position[0],p.body.position[1]+1.1,p.body.position[2]],.5+shot.radius);if(t!==null&&t<at){at=t;player=p;}}
  if(at<=1){shot.active=false;shot.position=from.map((v,i)=>v+(to[i]-v)*at) as V3;if(enemy){const actor=this.players.get(shot.owner.slice(7));this.encounter.player=actor?.combat.player??this.encounter.player;if(damageEnemy(this.encounter,enemy,shot.damage))for(const p of this.players.values())this.dirty.add(p.profile.id);}if(player){damagePlayer(player.combat,shot.damage);if(player.combat.player.status==='knocked')this.emit('notice',`${player.profile.username} is knocked. Approach your teammate to revive them.`);this.dirty.add(player.profile.id);}}
  else{shot.position=to;shot.life-=dt;if(shot.life<=0||to[1]<-6||to[1]>40)shot.active=false;}
 }}
 async persist(id:string){const p=this.players.get(id);if(!p)return;const c=p.combat.player;await this.db.query(`INSERT INTO player_inventory(user_id,state) VALUES($1,$2) ON CONFLICT(user_id) DO UPDATE SET state=$2,updated_at=now()`,[id,JSON.stringify({inventory:p.inventory,collected:p.collected,owned:c.owned,energy:c.energy,magazine:c.magazine,reserve:c.reserve})]);this.dirty.delete(id);}
 async action(id:string,type:string,value:Record<string,unknown>){const p=this.player(id),c=p.combat,actor=c.player;requireCondition(p.disconnectedAt===null,'Reconnect before acting.',409);
  if(type==='rescueAnswer'){this.teachBack.answer(id,value);return;}
  if(type==='rescueTopics'){this.teachBack.prefer(id,value.ids);return;}
  if(type==='revive'){const target=this.player(String(value.target));requireCondition(target.disconnectedAt===null&&!this.revives.has(target.profile.id)&&![...this.revives.values()].includes(id)&&actor.status==='alive'&&target.profile.id!==id&&target.combat.player.status==='knocked'&&distanceXZ(p.body.position,target.body.position)<2.8&&visible([p.body.position[0],p.body.position[1]+1,p.body.position[2]],[target.body.position[0],target.body.position[1]+1,target.body.position[2]],this.colliders()),'Approach a knocked teammate with a clear path.');requireCondition(beginRevive(target.combat,'teammate'),'Revival already in progress.');this.revives.set(target.profile.id,id);void this.teachBack.begin(p,target);this.emit('notice',`${p.profile.username} is reviving ${target.profile.username}.`);return;}
  if(type==='recover'){requireCondition(actor.status!=='alive','Checkpoint recovery is available after a knock.');this.cancelRevives(id);p.body=spawnBody(SPAWN,p.body.heading);Object.assign(actor,{position:[...SPAWN],health:100,shield:0,status:'alive',reviving:false,invulnerableUntil:this.time+6});this.dirty.add(id);return;}
  if(type==='item'&&value.kind==='revive'){requireCondition(p.inventory.revive>0&&beginRevive(c),'A token and knocked state are required.');p.inventory.revive--;await this.persist(id);return;}
  requireCondition(actor.status==='alive','Recover or ask a teammate for revival first.');
  if(type==='fire'){requireCondition(!p.body.traversal,'Finish climbing before firing.');requireCondition(this.info.mode==='combat'||this.info.mode==='coop'||this.info.mode==='adventure','This is a peaceful room.');const d=value.direction;requireCondition(Array.isArray(d)&&d.length===3&&d.every(v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1.01),'Invalid aim.');const prior=new Set(c.projectiles.filter(s=>s.active));if(firePlayer(c,d as V3,p.body.crouched,this.colliders()))for(const shot of c.projectiles)if(shot.active&&!prior.has(shot)&&shot.owner==='player')shot.owner=`player:${id}`;this.dirty.add(id);return;}
  if(type==='reload'){requireCondition(!p.body.traversal,'Finish climbing before reloading.');reloadWeapon(c);this.dirty.add(id);return;}if(type==='equip'){requireCondition(equipWeapon(c,String(value.weapon) as WeaponId),'Collect that weapon first.');return;}
  if(type==='shield'){requireCondition(rechargeShield(c),'Learn Primary Key or Stack, and earn 15 energy.');for(const teammate of this.players.values())if(distanceXZ(teammate.body.position,p.body.position)<8&&teammate.combat.player.status==='alive')teammate.combat.player.shield=Math.max(25,teammate.combat.player.shield);this.emit('notice',`${p.profile.username} energized nearby squad shields.`);return;}
  if(type==='emp'){requireCondition(useEMP(c),'Learn Deadlock in this world; EMP needs 40 energy and a ready cooldown.');return;}
  if(type==='emote'){requireCondition(EMOTES.includes(value.emote as typeof EMOTES[number]),'Invalid emote.');p.emote=String(value.emote);p.emoteUntil=this.time+3;return;}
  if(type==='pickup'){const item=worldLoot(this.info.world,this.info.mode==='learning'||this.info.mode==='practice'?'learning':'combat').find(l=>l.id===value.id);requireCondition(item&&distanceXZ(p.body.position,item.position)<2.8&&!p.collected.includes(item.id),'Approach an uncollected cache.');p.collected.push(item.id);p.inventory[item.kind]++;if(item.kind==='blaster'||item.kind==='plasma')unlockWeapon(c,item.kind);await this.social.reward(id,`loot:${this.info.world}:${item.id}`,10,{kind:item.kind});await this.persist(id);return;}
  if(type==='item'){const kind=value.kind as ItemKind;requireCondition(Object.hasOwn(p.inventory,kind)&&p.inventory[kind]>0,'That item is unavailable.');if(kind==='blaster'||kind==='plasma'){requireCondition(equipWeapon(c,kind),'Weapon unavailable.');return;}
   requireCondition(['health','shield','boost','ammo','logicBoost','hint'].includes(kind),'Unsupported item.');if(kind==='health'){requireCondition(actor.health<100,'Health is full.');actor.health=Math.min(100,actor.health+30);}if(kind==='shield'){requireCondition(actor.shield<50,'Shield is full.');actor.shield=50;}if(kind==='boost')activateSpeed(c);if(kind==='ammo'){actor.reserve=Math.min(240,actor.reserve+24);actor.energy=Math.min(100,actor.energy+10);}if(kind==='logicBoost'){actor.logicUntil=this.time+15;actor.energy=Math.min(100,actor.energy+25);}requireCondition(kind!=='hint','Nex explanations are available freely in online workbenches.');p.inventory[kind]--;await this.persist(id);return;
  }
  requireCondition(false,'Unknown gameplay action.');
 }
 async learnDBMS(id:string,topic:MissionId,answer:unknown){const p=this.player(id),definition=missionById(topic);requireCondition(this.info.world==='dbms'&&definition&&p.combat.player.status==='alive'&&distanceXZ(p.body.position,definition.position)<4,'Approach the DBMS terminal.');
  const station=dispatchStation(topic,this.info.mode);
  const dispatch=station?evaluateDispatch(station,answer,id):null;
  const correct=dispatch?.correct??(Number.isInteger(answer)&&answer===definition.answer);
  if(!correct)return {topic,correct:false,action:dispatch&&Number.isInteger(answer)?answer:undefined,feedback:dispatch?.feedback??definition.hint};
  const recap=dispatch?.explanation??definition.explanation;
  const first=!p.solved.includes(topic);if(first){await this.db.transaction(async tx=>{await tx.query('INSERT INTO learning_progress(user_id,topic,state,completed) VALUES($1,$2,$3,true) ON CONFLICT(user_id,topic) DO UPDATE SET completed=true,state=$3,updated_at=now()',[id,topic,JSON.stringify({correct:true,dispatch:dispatch?.evidence})]);await this.social.reward(id,`concept:${topic}`,250,{recap},tx);});p.solved.push(topic);handlingRewards.complete(p.combat.player,topic);rewardConcept(p.combat,topic);if(topic==='index')p.inventory.boost++;this.dirty.add(id);await this.persist(id);}
  const task=this.mission.tasks.find(t=>t.id===topic);if(task&&!task.complete&&task.assignedTo===id){task.complete=true;task.contribution=p.profile.username;if(topic==='join')for(const teammate of this.players.values())unlockWeapon(teammate.combat,'logic');}
  return {topic,correct:true,feedback:recap};
 }
 async learnPuzzle(id:string,topic:TopicId,command:string){const p=this.player(id),site=getSite(topic);requireCondition(site&&site.world===this.info.world&&p.combat.player.status==='alive'&&distanceXZ(p.body.position,site.position)<8,'Approach the learning beacon.');requireCondition(typeof command==='string'&&command.length<=80,'Invalid puzzle operation.');const before=p.puzzles[topic]??createPuzzle(topic),after=applyPuzzleAction(before,command);
  await this.db.transaction(async tx=>{await tx.query('INSERT INTO learning_progress(user_id,topic,state,completed) VALUES($1,$2,$3,$4) ON CONFLICT(user_id,topic) DO UPDATE SET state=$3,completed=$4,updated_at=now()',[id,topic,JSON.stringify(after),after.done]);if(after.done&&!before.done)await this.social.reward(id,`topic:${topic}`,300,{recap:site.recap},tx);});p.puzzles[topic]=after;
  if(after.done&&!before.done){handlingRewards.complete(p.combat.player,topic);const reward=topicReward(topic);if(reward.item)p.inventory[reward.item]++;if(reward.ability==='shield'){p.combat.shieldUnlocked=true;p.combat.player.shield=50;}if(reward.ability==='emp')p.combat.empUnlocked=true;if(reward.ability==='precision')p.combat.precision=true;if(reward.ability==='logic')unlockWeapon(p.combat,'logic');this.dirty.add(id);await this.persist(id);}
  return {topic,puzzle:after};
 }
 reassignMissingRoles(){
  const available=[...this.players.values()].filter(p=>p.disconnectedAt===null);if(!available.length)return;
  for(const task of this.mission.tasks)if(!task.complete&&!this.players.has(task.assignedTo)){
   const next=available.reduce((a,b)=>this.mission.tasks.filter(t=>!t.complete&&t.assignedTo===a.profile.id).length<=this.mission.tasks.filter(t=>!t.complete&&t.assignedTo===b.profile.id).length?a:b);
   task.assignedTo=next.profile.id;this.emit('notice',`${next.profile.username} is now assigned: ${task.title}.`);
  }
 }
 startMission(id:string){requireCondition(this.info.owner===id&&this.mission.status==='waiting'&&this.info.mode==='coop','Only the owner can start a new cooperative mission.',403);const active=[...this.players.values()];requireCondition(active.length>=2&&active.every(p=>p.disconnectedAt===null&&p.ready),'Two or more connected, ready players are required.');
  requireCondition(this.info.world==='dbms','Database Restoration currently runs in DBMS City. Other worlds support shared exploration, learning, practice and combat.');this.info.status='active';this.mission={status:'active',kills:0,recap:'',tasks:['primary','join','index','validate'].map((task,i)=>({id:task,title:task==='validate'?'Validate the restored INNER JOIN result':missionById(task as MissionId).title,assignedTo:active[i%active.length].profile.id,complete:false}))};this.encounter.enemies.forEach(e=>{if(e.active){e.health=e.maxHealth;e.state='patrol';}});this.emit('notice','Database Restoration started. Each assigned task and three shared defenders contribute to one objective.');
 }
 validateFinal(id:string,correct:boolean){const task=this.mission.tasks.find(t=>t.id==='validate'),p=this.player(id);requireCondition(this.mission.status==='active'&&task?.assignedTo===id,'This validation role belongs to another teammate.',403);requireCondition(this.mission.tasks.filter(t=>t.id!=='validate').every(t=>t.complete),'Restore Primary Key, JOIN and Index first.');requireCondition(p.disconnectedAt===null&&p.combat.player.status==='alive','Recover before validating the final result.');requireCondition(distanceXZ(p.body.position,[0,0,5.5])<4,'Return to the Primary Key control terminal.');requireCondition(correct,'The restored result must contain only Asha with score 92.');task.complete=true;task.contribution=p.profile.username;}
 async checkCompletion(){if(this.completing||this.mission.status!=='active'||!this.mission.tasks.every(t=>t.complete)||this.encounter.kills<3)return;this.completing=true;const recap='Unique keys identify records; INNER JOIN matches shared IDs; an index supports lookup. Every teammate contributed to restoring the network.';
  try{await this.db.transaction(async tx=>{await tx.query("UPDATE game_rooms SET status='complete' WHERE id=$1",[this.info.id]);for(const id of new Set(this.mission.tasks.filter(t=>t.complete).map(t=>t.assignedTo)))await this.social.reward(id,`team:${this.round}`,600,{room:this.info.id,tasks:this.mission.tasks.filter(t=>t.assignedTo===id),recap},tx);});this.mission.status='complete';this.info.status='complete';this.mission.recap=recap;this.emit('missionComplete',this.mission);}finally{this.completing=false;}
 }
 snapshot(id:string):RoomSnapshot {const p=this.player(id),players:NetworkPlayer[]=[...this.players.values()].map(v=>({id:v.profile.id,username:v.profile.username,avatar:v.profile.avatar,body:v.body,health:v.combat.player.health,shield:v.combat.player.shield,status:v.combat.player.status,weapon:v.combat.player.weapon,armed:v.combat.player.owned.includes(v.combat.player.weapon),pose:{shotAt:v.combat.player.shotAt,hurtAt:v.combat.player.hurtAt,pickupAt:v.combat.player.pickupAt,reloadUntil:v.combat.player.reloadUntil,revivedAt:v.combat.player.revivedAt,reviving:v.combat.player.reviving},emote:v.emote,ack:v.ack,connected:v.disconnectedAt===null,ready:v.ready,reviving:v.combat.player.reviving,reviveAt:v.combat.player.reviveAt,knockUntil:v.combat.player.knockUntil}));return {type:'snapshot',room:{...this.info,count:this.players.size},time:this.time,players,enemies:this.info.mode==='learning'||this.info.mode==='practice'?[]:this.encounter.enemies,projectiles:this.encounter.projectiles.filter(s=>s.active),mission:this.mission,self:{combat:p.combat.player,inventory:p.inventory,collected:p.collected,solved:p.solved,ready:p.ready,liftUnlocked:!!p.puzzles.stack?.done}};}
}
