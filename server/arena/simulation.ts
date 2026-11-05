import {randomUUID} from 'node:crypto';
import {RoomSimulation} from '../simulation';
import type {Database} from '../db';
import {requireCondition} from '../db';
import type {Social} from '../social';
import type {Profile} from '../auth';
import {ARENA_DURATIONS,type ArenaSettings,type ArenaScore,type ArenaSnapshot,type ArenaPhase} from '../../src/game/arena/protocol';
import {ARENA_WALLS,ARENA_LOOT,ARENA_SPAWNS,ARENA_TERMINALS,ARENA_CENTER,type ArenaLoot} from '../../src/game/arena/map';
import {arenaChallenges,judgeArena} from './challenges';
import {stepBody} from '../../src/game/physics';
import {distanceXZ,type ItemKind,type V3} from '../../src/game/world';
import {advancePlayerTimers,beginRevive,createCombat,damagePlayer,equipWeapon,firePlayer,rechargeShield,reloadWeapon,unlockWeapon} from '../../src/game/combat/engine';
import {segmentBox,segmentSphere,visible} from '../../src/game/combat/navigation';
import type {WeaponId} from '../../src/game/combat/types';
import type {RoomInfo,RoomSnapshot} from '../../src/network/protocol';
export interface ArenaTestTiming {countdown?:number;landing?:number;duration?:number}
export class ArenaSimulation extends RoomSimulation {
 phase:ArenaPhase='waiting';settings:ArenaSettings;phaseAt=0;activeAt=0;winner:string|null=null;reason='';
 assignments=new Map<string,string>();scores=new Map<string,ArenaScore>();claims:Record<string,string>={};
 loot:ArenaLoot[]=structuredClone(ARENA_LOOT);private answered=new Set<string>();private settled=false;private settling=false;private startRecorded=false;private endedAt:number|null=null;
 private attacker=new Map<string,string>();private spectating=new Map<string,string>();
 readonly matchDuration:number;
 constructor(info:RoomInfo,db:Database,social:Social,emit:(type:string,payload:unknown)=>void,settings:ArenaSettings,private timing:ArenaTestTiming={}){
  super(info,db,social,emit);this.settings=settings;this.matchDuration=timing.duration??ARENA_DURATIONS[settings.duration];this.encounter.enemies=[];
 }
 override colliders(){return ARENA_WALLS;}
 assign(ids:string[],team:string){requireCondition(this.phase==='waiting','Match admission is closed.',409);for(const id of ids){requireCondition(!this.assignments.has(id),'Already assigned to a match.',409);this.assignments.set(id,team);}}
 override async add(profile:Profile){if(this.players.has(profile.id))return super.add(profile);
  requireCondition(this.assignments.has(profile.id)&&this.phase==='waiting','Join through arena matchmaking with a complete party.',403);
  const p=await super.add(profile),c=createCombat('easy','dbms');c.enemies=[];c.projectiles=this.encounter.projectiles;c.impacts=this.encounter.impacts;c.operations.forEach(o=>o.status='locked');c.empUnlocked=false;
  p.combat=c;p.inventory={shield:0,health:0,boost:0,hint:0,blaster:0,plasma:0,ammo:0,logicBoost:0,revive:0};p.collected=[];p.solved=[];p.puzzles={};
  this.place(profile.id);p.body.position=[(this.players.size-1-3.5)*1.1,0,20];p.combat.player.position=[...p.body.position];this.scores.set(profile.id,{id:profile.id,username:profile.username,team:this.assignments.get(profile.id)!,status:'alive',kills:0,correct:0,objectives:0,placement:null,xp:0,survivalSeconds:0,concepts:[]});
  await this.db.query('INSERT INTO arena_participants(match_id,user_id,team) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[this.info.id,profile.id,this.assignments.get(profile.id)]);return p;
 }
 private place(id:string){const p=this.player(id),teams=[...new Set(this.assignments.values())],team=this.assignments.get(id)!,teamIndex=teams.indexOf(team),members=[...this.assignments].filter(([,t])=>t===team).map(([i])=>i),spawn=ARENA_SPAWNS[teamIndex%4];
  p.body={position:[spawn[0]+(members.indexOf(id)%2)*1.1,0,spawn[2]-Math.floor(members.indexOf(id)/2)*1.1],velocityY:0,grounded:true,heading:Math.PI,moving:false,running:false};p.combat.player.position=[...p.body.position];
 }
 override async persist(_id:string){/* Competitive equipment never overwrites personal exploration gear. */}
 catalog(){return arenaChallenges(this.settings.topic,this.settings.difficulty);}
 private active(){return this.phase==='active'||this.phase==='final';}
 depart(id:string,disconnect:boolean){if(disconnect)return;
  if(this.active()||this.phase==='countdown'||this.phase==='landing'){this.eliminate(id,'left');this.resolveTeams();this.checkWinner();}
  else if(this.phase==='waiting'){this.assignments.delete(id);this.scores.delete(id);}
 }
 private eligibleTeams(){return [...new Set([...this.scores.values()].filter(s=>s.status!=='dead'&&s.status!=='left').map(s=>s.team))];}
 private completeTeams(){const teams=[...new Set(this.assignments.values())];return teams.every(team=>[...this.assignments].filter(([,t])=>t===team).length===this.settings.partySize);}
 override startMission(id:string){this.start(id);}
 start(id:string){requireCondition(id===this.info.owner,'Only the organizer starts this arena.',403);requireCondition(this.phase==='waiting','Match already started.',409);
  requireCondition(Date.now()>=this.settings.startsAt,'The scheduled competition has not opened yet.',409);
  requireCondition(this.scores.size>=this.settings.partySize*2&&this.completeTeams()&&[...this.players.values()].every(p=>p.ready&&p.disconnectedAt===null),'At least two complete, connected, ready teams are required.',409);
  this.phase='countdown';this.phaseAt=this.time;this.info.status='active';this.emit('notice','AlgoArena ready. Server countdown started; there are no question timers.');
 }
 storm(){const elapsed=this.activeAt>0?(this.endedAt??this.time)-this.activeAt:0,ratio=Math.max(0,elapsed/this.matchDuration),phase=Math.min(4,Math.floor(ratio*5)),radii=[42,30,21,12,4,0],within=Math.max(0,Math.min(1,ratio*5-phase));
  return {x:ARENA_CENTER[0],z:ARENA_CENTER[2],radius:radii[phase]+(radii[phase+1]-radii[phase])*within,nextRadius:radii[phase+1],damage:phase<2?3:phase<4?7:18,phase};
 }
 override tick(dt=.05){const step=Math.min(.05,Math.max(0,dt))/3;
  for(let n=0;n<3;n++){
   this.time+=step;this.encounter.time=this.time;
   if(this.phase==='waiting'&&this.settings.autoStart&&this.scores.size>=this.settings.partySize*2&&this.players.size===this.scores.size&&[...this.players.values()].every(p=>p.ready&&p.disconnectedAt===null)&&Date.now()>=this.settings.startsAt)this.start(this.info.owner);
   if(this.phase==='countdown'&&this.time-this.phaseAt>=(this.timing.countdown??8)){this.phase='landing';this.phaseAt=this.time;for(const id of this.players.keys())this.place(id);}
   if(this.phase==='landing'&&this.time-this.phaseAt>=(this.timing.landing??2)){this.phase='active';this.activeAt=this.time;this.emit('notice','Landmarks online. Loot first, learn for tactical abilities, and survive the Knowledge Storm.');}
   if(this.active()&&(this.time-this.activeAt)/this.matchDuration>=.8)this.phase='final';
   for(const [id,p] of this.players){
    const scoreForTime=this.scores.get(id);if(this.active()&&scoreForTime&&scoreForTime.status!=='dead'&&scoreForTime.status!=='left')scoreForTime.survivalSeconds+=step;
    const c=p.combat;c.time=this.time;const command=p.inputs.shift(),input=command?.input??{x:0,z:0,yaw:p.body.heading-Math.PI,run:false,jump:false,boost:false},moving=this.active()&&c.player.status==='alive'&&p.disconnectedAt===null;
    p.body=stepBody(p.body,{...input,x:moving?input.x:0,z:moving?input.z:0,jump:moving&&input.jump,boost:c.player.speedUntil>this.time},step,this.colliders());c.player.position=[...p.body.position];if(command)p.ack=command.seq;
    if(command&&c.player.owned.length)p.body.heading=input.yaw+Math.PI;
    if(p.emoteUntil<this.time)p.emote='';

    if(this.active()&&c.player.status==='alive'){const storm=this.storm();if(Math.hypot(p.body.position[0]-storm.x,p.body.position[2]-storm.z)>storm.radius){const shield=c.player.shield,invulnerable=c.player.invulnerableUntil;c.player.shield=0;c.player.invulnerableUntil=0;this.hit(id,storm.damage*step);c.player.shield=shield;c.player.invulnerableUntil=invulnerable;}}
    const score=this.scores.get(id);if(score&&score.status!=='left')score.status=c.player.status;
   }
   if(this.active()){this.bolts(step);this.reviving();for(const [id,p] of this.players){advancePlayerTimers(p.combat);if(p.combat.player.status==='dead'&&this.scores.get(id)?.status!=='dead')this.eliminate(id,'dead',this.attacker.get(id));const score=this.scores.get(id);if(score&&score.status!=='left')score.status=p.combat.player.status;}this.resolveTeams();this.checkWinner();if(this.active()&&this.time-this.activeAt>=this.matchDuration+30){this.phase='complete';this.endedAt=this.time;this.reason='Time limit reached with multiple surviving teams: draw.';this.info.status='complete';}}
  }
 }
 private hit(id:string,damage:number,source?:string){const p=this.player(id);if(p.combat.player.status==='dead')return;
  if(p.combat.player.status==='knocked'){if(source)this.eliminate(id,'dead',source);return;}
  const lost=damagePlayer(p.combat,damage);if(lost&&source)this.attacker.set(id,source);
  if((p.combat.player.status as string)==='knocked'){this.emit('notice',p.profile.username+' is knocked. Teammates can revive nearby.');if(this.settings.partySize===1)this.eliminate(id,'dead',source);}
 }
 private bolts(dt:number){for(const shot of this.encounter.projectiles){if(!shot.active)continue;const actor=shot.owner.slice(7),from=shot.position,to=from.map((v,i)=>v+shot.velocity[i]*dt) as V3;let at=1.01,target:string|undefined;
  for(const wall of this.colliders()){const t=segmentBox(from,to,wall,shot.radius);if(t!==null&&t<at){at=t;target=undefined;}}
  for(const [id,p] of this.players){if(id===actor||this.assignments.get(id)===this.assignments.get(actor)||p.combat.player.status==='dead')continue;const t=segmentSphere(from,to,[p.body.position[0],p.body.position[1]+1.1,p.body.position[2]],.5+shot.radius);if(t!==null&&t<at){at=t;target=id;}}
  if(at<=1){shot.active=false;shot.position=from.map((v,i)=>v+(to[i]-v)*at) as V3;if(target)this.hit(target,shot.damage,actor);}
  else{shot.position=to;shot.life-=dt;if(shot.life<=0||to[1]<.05||to[1]>40)shot.active=false;}
 }}
 private reviving(){for(const [targetId,actorId] of this.revives){const target=this.players.get(targetId),actor=this.players.get(actorId);if(!target||!actor||actor.combat.player.status!=='alive'||actor.disconnectedAt!==null||distanceXZ(actor.body.position,target.body.position)>2.8||!visible([actor.body.position[0],1,actor.body.position[2]],[target.body.position[0],1,target.body.position[2]],this.colliders())){if(target)target.combat.player.reviving=false;this.revives.delete(targetId);}else if(target.combat.player.status==='alive'){this.revives.delete(targetId);this.emit('notice',actor.profile.username+' revived '+target.profile.username);}}}
 private eliminate(id:string,status:'dead'|'left',killer?:string){const score=this.scores.get(id),p=this.players.get(id);if(!score||score.status==='dead'||score.status==='left')return;
  score.status=status;score.placement=null;if(p){p.combat.player.status='dead';p.combat.player.health=0;p.combat.player.reviving=false;
   if(this.active()){const kinds=new Set<ItemKind>([...p.combat.player.owned.filter((w):w is 'blaster'|'plasma'=>w!=='logic'),...Object.keys(p.inventory).filter(k=>p.inventory[k as ItemKind]>0) as ItemKind[]]);for(const kind of kinds)this.loot.push({id:'drop-'+randomUUID(),kind,position:[...p.body.position]});}
  }
  if(killer&&killer!==id&&this.scores.has(killer)&&this.assignments.get(killer)!==score.team)this.scores.get(killer)!.kills++;
  this.emit('notice',score.username+' eliminated. Spectator mode is available.');
 }
 private resolveTeams(){for(const team of new Set(this.assignments.values())){const members=[...this.scores.values()].filter(s=>s.team===team);if(!members.some(s=>this.players.get(s.id)?.combat.player.status==='alive'&&s.status!=='left')){for(const s of members)if(s.status!=='dead'&&s.status!=='left')this.eliminate(s.id,'dead',this.attacker.get(s.id));const rank=this.eligibleTeams().length+1;for(const s of members)if(s.placement===null||s.placement>rank)s.placement=rank;}}}
 private checkWinner(){if(!this.active()||this.scores.size<this.settings.partySize*2)return;const teams=this.eligibleTeams();if(teams.length<=1){this.phase='complete';this.endedAt=this.time;this.winner=teams[0]??null;this.reason=teams.length?'Last surviving team.':'No surviving teams: draw.';this.info.status='complete';for(const s of this.scores.values())if(s.team===this.winner)s.placement=1;this.emit('notice',this.winner?'Victory: '+[...this.scores.values()].filter(s=>s.team===this.winner).map(s=>s.username).join(', '):this.reason);}}
 override async action(id:string,type:string,value:Record<string,unknown>){const p=this.player(id),c=p.combat,actor=c.player;
  if(type==='arenaStart'){this.start(id);return;}
  if(type==='emote'){requireCondition(p.disconnectedAt===null&&actor.status==='alive'&&['wave','ready','celebrate'].includes(String(value.emote)),'Invalid emote.');p.emote=String(value.emote);p.emoteUntil=this.time+3;return;}
  if(type==='arenaSpectate'){requireCondition(actor.status==='dead','Only eliminated players may spectate.');const target=this.players.get(String(value.target));requireCondition(target&&target.combat.player.status!=='dead','Choose a surviving player.');this.spectating.set(id,target.profile.id);return;}
  requireCondition(this.active()&&p.disconnectedAt===null,'Wait for the match or reconnect before acting.',409);
  if(type==='revive'){const target=this.player(String(value.target));requireCondition(actor.status==='alive'&&this.assignments.get(id)===this.assignments.get(target.profile.id)&&id!==target.profile.id&&target.combat.player.status==='knocked'&&distanceXZ(p.body.position,target.body.position)<2.8&&visible([p.body.position[0],1,p.body.position[2]],[target.body.position[0],1,target.body.position[2]],this.colliders()),'Approach a knocked teammate with a clear path.');requireCondition(beginRevive(target.combat,'teammate'),'Already reviving.');this.revives.set(target.profile.id,id);return;}
  if(type==='item'&&value.kind==='revive'){requireCondition(p.inventory.revive>0&&actor.status==='knocked'&&beginRevive(c),'A token and recoverable knocked state are required.');p.inventory.revive--;return;}
  requireCondition(actor.status==='alive','Eliminated players cannot act; ask a living teammate for revival.');
  if(type==='arenaAnswer'){await this.answer(id,String(value.objective),value.source);return;}
  if(type==='pickup'){const loot=this.loot.find(l=>l.id===value.id);requireCondition(loot&&!loot.claimedBy&&distanceXZ(p.body.position,loot.position)<2.8,'Approach an available loot cache.');loot.claimedBy=id;p.inventory[loot.kind]++;if(loot.kind==='plasma'||loot.kind==='blaster')unlockWeapon(c,loot.kind);return;}
  if(type==='fire'){const d=value.direction;requireCondition(Array.isArray(d)&&d.length===3&&d.every(v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1.01),'Invalid aim.');const prior=new Set(c.projectiles.filter(s=>s.active));if(firePlayer(c,d as V3))for(const s of c.projectiles)if(s.active&&!prior.has(s)&&s.owner==='player')s.owner='player:'+id;return;}
  if(type==='reload'){reloadWeapon(c);return;}if(type==='equip'){requireCondition(equipWeapon(c,String(value.weapon) as WeaponId),'Collect that weapon first.');return;}
  if(type==='shield'){requireCondition(rechargeShield(c),'Earn the shield ability at a contested objective first.');return;}
  if(type==='emp'){requireCondition(c.empUnlocked&&actor.energy>=40&&actor.empReadyAt<=this.time,'Earn the EMP ability and energy first.');actor.energy-=40;actor.empReadyAt=this.time+12;actor.empAt=this.time;for(const s of c.projectiles)if(s.active&&this.assignments.get(s.owner.slice(7))!==this.assignments.get(id)&&distanceXZ(s.position,p.body.position)<8)s.active=false;return;}
  if(type==='item'){const kind=String(value.kind) as ItemKind;requireCondition(p.inventory[kind]>0&&['shield','health','ammo','boost','logicBoost','hint'].includes(kind),'Item unavailable.');
   if(kind==='shield'){requireCondition(actor.shield<50,'Shield is full.');actor.shield=50;}
   if(kind==='health'){requireCondition(actor.health<100,'Health is full.');actor.health=Math.min(100,actor.health+30);}
   if(kind==='ammo'){actor.reserve=Math.min(240,actor.reserve+24);actor.energy=Math.min(100,actor.energy+10);}
   if(kind==='boost')actor.speedUntil=this.time+10;if(kind==='logicBoost')actor.logicUntil=this.time+10;
   if(kind==='hint')this.emit('notice','Nex: use each terminal’s concept hint. Hints never stop another player’s editor.');p.inventory[kind]--;return;
  }requireCondition(false,'Unsupported competitive action. Recovery, practice XP and client-reported hits are not allowed.');
 }
 private async answer(id:string,objective:string,source:unknown){const p=this.player(id),terminal=ARENA_TERMINALS.find(t=>t.id===objective);requireCondition(terminal&&this.catalog().some(t=>t.id===objective)&&distanceXZ(p.body.position,terminal.position)<4,'Approach the relevant active terminal.');const result=judgeArena(objective,source);requireCondition(result.correct,result.feedback);const key=id+':'+objective;requireCondition(!this.answered.has(key),'You already completed this learning action.',409);
  const team=this.assignments.get(id)!;let claimed=false,earned=false;
  await this.db.transaction(async tx=>{
   const accepted=(await tx.query('INSERT INTO arena_submissions(id,match_id,user_id,objective,correct) VALUES($1,$2,$3,$4,true) ON CONFLICT DO NOTHING RETURNING id',[randomUUID(),this.info.id,id,objective])).rows;if(!accepted.length)return;earned=true;
   claimed=(await tx.query('INSERT INTO arena_objectives(match_id,objective,team,user_id) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING objective',[this.info.id,objective,team,id])).rows.length>0;
   await this.social.reward(id,'arena:'+this.info.id+':'+objective,75,{recap:result.feedback,topic:terminal.topic,objective},tx);
  });requireCondition(earned,'Learning action already recorded.',409);this.answered.add(key);const score=this.scores.get(id)!;score.correct++;score.xp+=75;score.concepts.push(terminal.name);
  if(claimed){this.claims[objective]=team;score.objectives++;for(const [pid,member] of this.players)if(this.assignments.get(pid)===team&&member.combat.player.status!=='dead'){const c=member.combat;c.player.energy=Math.min(100,c.player.energy+25);if(terminal.topic==='dbms'){c.shieldUnlocked=true;c.player.shield=Math.max(c.player.shield,35);if(objective==='join')unlockWeapon(c,'logic');}else if(terminal.topic==='dsa'){c.player.speedUntil=this.time+12;if(objective==='sort')unlockWeapon(c,'logic');}else c.empUnlocked=true;}this.emit('notice',p.profile.username+' secured '+terminal.name+'. Combat remains active.');}
  this.emit('arenaObjective',{objective,team:claimed?team:this.claims[objective],contributor:id,correct:true,claimed,feedback:result.feedback});
 }
 override async checkCompletion(){if(this.phase!=='waiting'&&this.phase!=='complete'&&!this.startRecorded){await this.db.query("UPDATE arena_matches SET status='active',started_at=COALESCE(started_at,now()) WHERE id=$1",[this.info.id]);this.startRecorded=true;}if(this.phase!=='complete'||this.settled||this.settling)return;this.settling=true;
  try{const result={winner:this.winner,reason:this.reason,leaderboard:[...this.scores.values()]};await this.db.transaction(async tx=>{await tx.query("UPDATE arena_matches SET status='complete',winner=$2,result=$3,ended_at=now() WHERE id=$1",[this.info.id,this.winner,JSON.stringify(result)]);await tx.query("UPDATE game_rooms SET status='complete' WHERE id=$1",[this.info.id]);for(const s of this.scores.values())await tx.query('UPDATE arena_participants SET result=$3 WHERE match_id=$1 AND user_id=$2',[this.info.id,s.id,JSON.stringify(s)]);});this.settled=true;this.emit('arenaComplete',result);}finally{this.settling=false;}
 }
 arenaSnapshot(id:string):ArenaSnapshot {const own=this.players.get(id),selected=this.spectating.get(id),fallback=[...this.players.values()].find(p=>p.combat.player.status!=='dead')?.profile.id,spectating=own?.combat.player.status==='dead'?(selected&&this.players.get(selected)?.combat.player.status!=='dead'?selected:fallback)??null:null;
  return {phase:this.phase,settings:this.settings,countdown:Math.max(0,(this.timing.countdown??8)-(this.time-this.phaseAt)),elapsed:this.phase==='waiting'||this.phase==='countdown'||this.phase==='landing'?0:Math.max(0,(this.endedAt??this.time)-this.activeAt),duration:this.matchDuration,storm:this.storm(),teamsRemaining:this.eligibleTeams().length,playersRemaining:[...this.scores.values()].filter(s=>s.status==='alive'||s.status==='knocked').length,winner:this.winner,reason:this.reason,leaderboard:[...this.scores.values()],loot:this.loot.filter(l=>!l.claimedBy),claims:this.claims,challengeIds:this.catalog().map(c=>c.id),spectating};
 }
 override snapshot(id:string):RoomSnapshot {const snapshot=super.snapshot(id),arena=this.arenaSnapshot(id),view=this.players.get(arena.spectating??id)!.body.position,team=this.assignments.get(id);return {...snapshot,self:{...snapshot.self,arenaAbilities:{shield:!!this.player(id).combat.shieldUnlocked,emp:!!this.player(id).combat.empUnlocked,precision:!!this.player(id).combat.precision}},enemies:[],players:snapshot.players.filter(p=>p.id===id||this.assignments.get(p.id)===team||distanceXZ(p.body.position,view)<26),projectiles:snapshot.projectiles.filter(s=>distanceXZ(s.position,view)<35),arena:{...arena,loot:arena.loot.filter(l=>distanceXZ(l.position,view)<26)}};}
}
