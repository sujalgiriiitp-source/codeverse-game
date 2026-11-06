import {randomUUID,randomBytes,randomInt,createHash} from 'node:crypto';
import {requireCondition,uuid,type Database,type SQL} from '../db';
import {profile} from '../auth';
import {blocked,type Social} from '../social';
import {RoomSimulation} from '../simulation';
import {ArenaSimulation} from '../arena/simulation';
import {ChampionshipRoom,ChampionshipSurvivalRoom} from './room';
import {evaluate,publicAttempt,type AttemptRow} from '../learning/curriculum';
import {simulation} from '../learning/simulations';
import {reviewAfter} from '../learning/mastery';
import {labConcept} from '../../src/game/learning/catalog';
import {distanceXZ} from '../../src/game/world';
import {bracketPairs,division,eloDelta,seasonAt,transition,utcTimestamp} from '../../src/game/championships/rules';
import {CHAMPIONSHIP_POOLS,CHAMPIONSHIP_TERMINALS,type ChampionshipEvent,type ChampionshipHub,type ChampionshipMatchView,type ChampionshipSnapshot,type ChampionshipTeam} from '../../src/game/championships/protocol';
import type {RoomInfo} from '../../src/network/protocol';
interface Work {stage:number;attempt:AttemptRow;incorrect:number}
interface Match extends ChampionshipMatchView {seed:number;variant:number;work:Record<string,Work>;startedAt?:number;reason?:string;arenaScores?:Record<string,{objectives:number;correct:number;placement:number|null;kills:number}>}
interface Event extends Omit<ChampionshipEvent,'matches'> {matches:Match[];inviteCode:string;deadline:string|null}
interface Callbacks {online:(id:string)=>boolean;room:(id:string)=>string|null;join:(id:string,room:string,code?:string)=>Promise<void>;broadcast:(room:string,type:string,payload:unknown)=>void;refresh:(ids:string[])=>Promise<void>}
export class ChampionshipEngine {
 events=new Map<string,Event>();private lastTick=-Infinity;private chain:Promise<unknown>=Promise.resolve();season:ReturnType<typeof seasonAt>;
 constructor(public db:Database,private social:Social,private rooms:Map<string,RoomSimulation>,private callbacks:Callbacks,private organizers=new Set<string>(),private now=Date.now){this.season=seasonAt(now());}
 private stamp(){return new Date(this.now()).toISOString();}
 private serial<T>(fn:()=>Promise<T>){const next=this.chain.then(fn);this.chain=next.catch(()=>{});return next;}
 async initialize(){
  await this.db.query('INSERT INTO championship_seasons(id,name,starts_at,ends_at) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',[this.season.id,this.season.name,this.season.startsAt,this.season.endsAt]);
  for(const row of (await this.db.query('SELECT state FROM championship_events ORDER BY created_at DESC LIMIT 200')).rows){const event=row.state as unknown as Event;
   if(['WAITING_LOBBY','READY_CHECK','LIVE'].includes(event.status))await this.cancel(event,'Server restarted; transient matches voided, no champion or rating awarded.');
   this.events.set(event.id,event);
  }
 }
 private async ensureSeason(){const season=seasonAt(this.now());if(season.id!==this.season.id){await this.db.query('INSERT INTO championship_seasons(id,name,starts_at,ends_at) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING',[season.id,season.name,season.startsAt,season.endsAt]);this.season=season;}}
 private async save(e:Event,tx:SQL=this.db){await tx.query('UPDATE championship_events SET state=$2,status=$3,updated_at=$4 WHERE id=$1',[e.id,JSON.stringify(e),e.status,this.stamp()]);}
 private team(e:Event,id:string){return e.teams.find(t=>t.members.some(m=>m.id===id));}
 private owner(e:Event,id:string){requireCondition(e.organizer===id,'Only this event organizer may change its lifecycle.',403);}
 private authorized(e:Event,id:string,code?:unknown){requireCondition(e.format!=='private'||e.organizer===id||!!this.team(e,id)||code===e.inviteCode,'Private event invitation required.',403);}
 private standings(e:Event,m:Match){return m.teams.map(id=>{const t=e.teams.find(t=>t.id===id)!;return {team:id,name:t.name,progress:e.mode==='coding'?t.members.reduce((n,p)=>n+(m.work[p.id]?.stage??0),0):t.members.reduce((n,p)=>n+((this.rooms.get(m.room) instanceof ArenaSimulation?(this.rooms.get(m.room) as ArenaSimulation).scores.get(p.id)?.objectives:m.arenaScores?.[p.id]?.objectives)??0),0),total:e.mode==='coding'?t.members.length*3:0,incorrect:t.members.reduce((n,p)=>n+(m.work[p.id]?.incorrect??0),0),...(e.mode==='algoarena'?{placement:t.members.map(p=>this.rooms.get(m.room) instanceof ArenaSimulation?(this.rooms.get(m.room) as ArenaSimulation).scores.get(p.id)?.placement:m.arenaScores?.[p.id]?.placement).find(v=>v!=null)??undefined}:{})};});}
 private publicEvent(e:Event,id:string):ChampionshipEvent {const {deadline:_deadline,...base}=e;return {...base,inviteCode:e.organizer===id||this.team(e,id)?e.inviteCode:undefined,myTeam:this.team(e,id)?.id,matches:e.matches.map(m=>({id:m.id,room:m.room,round:m.round,teams:m.teams,status:m.status,winner:m.winner,standings:this.standings(e,m)}))};}
 async hub(id:string):Promise<ChampionshipHub>{await this.ensureSeason();const ratings=(await this.db.query('SELECT mode,rating FROM championship_ratings WHERE user_id=$1 AND season=$2',[id,this.season.id])).rows;return {events:[...this.events.values()].filter(e=>e.organizer===id||this.team(e,id)||e.format!=='private'&&e.status!=='DRAFT').map(e=>this.publicEvent(e,id)),canOrganize:this.organizers.has(id),season:this.season,ratings:ratings.map(r=>({mode:String(r.mode),rating:Number(r.rating),division:division(Number(r.rating))}))};}
 run(id:string,path:string,data:Record<string,unknown>,method:string){return this.serial(()=>this.route(id,path,data,method));}
 private async route(id:string,path:string,data:Record<string,unknown>,method:string):Promise<unknown>{
  if(path==='/api/championships'&&method==='GET')return this.hub(id);
  requireCondition(method==='POST','Use POST.',405);
  if(path.endsWith('/create'))return this.create(id,data);
  let event:Event|undefined;
  if(path.endsWith('/invite'))event=[...this.events.values()].find(e=>e.inviteCode===String(data.code).toUpperCase());
  else{requireCondition(uuid(data.event),'Invalid championship ID.');event=this.events.get(data.event);}
  requireCondition(event,'Championship unavailable.',404);this.authorized(event,id,String(data.code??'').toUpperCase());
  if(path.endsWith('/invite'))return this.publicEvent(event,id);
  const e=structuredClone(event);
  if(path.endsWith('/open')){this.owner(e,id);e.status=transition(e.status,'REGISTRATION_OPEN');}
  else if(path.endsWith('/cancel')){this.owner(e,id);requireCondition(!['COMPLETED','RESULTS_FINALIZED','CANCELLED'].includes(e.status),'This result is already settled.',409);await this.cancel(e,'Organizer cancelled; no championship rating changes.');return this.publicEvent(e,id);}
  else if(path.endsWith('/register')){await this.register(e,id,data);this.events.set(e.id,e);return this.publicEvent(e,id);}
  else if(path.endsWith('/withdraw')){const t=this.team(e,id);requireCondition(t?.captain===id&&e.status==='REGISTRATION_OPEN','The captain may withdraw before registrations close.',403);await this.db.transaction(async tx=>{await tx.query('DELETE FROM championship_roster WHERE team_id=$1',[t.id]);await tx.query('DELETE FROM championship_teams WHERE id=$1',[t.id]);e.teams=e.teams.filter(team=>team.id!==t.id);await this.save(e,tx);});this.events.set(e.id,e);return this.publicEvent(e,id);}
  else if(path.endsWith('/close')){this.owner(e,id);e.status=transition(e.status,'REGISTRATION_CLOSED');}
  else if(path.endsWith('/start')){this.owner(e,id);if(e.status==='REGISTRATION_OPEN')e.status=transition(e.status,'REGISTRATION_CLOSED');else requireCondition(e.status==='REGISTRATION_CLOSED','Open and close registration before assigning matches.',409);await this.prepare(e);return this.publicEvent(e,id);}
  else if(path.endsWith('/join')){const t=this.team(e,id),m=e.matches.find(m=>m.teams.includes(t?.id??'')&&['waiting','live'].includes(m.status));requireCondition(t&&m,'No active assigned match for this player.',403);const room=this.rooms.get(m.room);requireCondition(room,'This match is no longer running.',409);await this.callbacks.join(id,m.room,room.info.inviteCode);return {event:this.publicEvent(e,id),room:room.info};}
  else if(path.endsWith('/action'))return this.action(e,id,data);
  else if(path.endsWith('/finalize')){this.owner(e,id);if(e.status==='RESULTS_FINALIZED')return this.publicEvent(e,id);requireCondition(e.status==='COMPLETED','The final needs a validated winner.',409);await this.finalize(e);this.events.set(e.id,e);return this.publicEvent(e,id);}
  else requireCondition(false,'Unknown championship action.',404);
  await this.save(e);this.events.set(e.id,e);return this.publicEvent(e,id);
 }
 private async create(id:string,d:Record<string,unknown>){
  await this.ensureSeason();  const format=String(d.format??'private') as Event['format'],mode=String(d.mode??'coding') as Event['mode'],subject=String(d.subject??'mixed') as Event['subject'],teamSize=Number(d.teamSize??1),maxTeams=Number(d.maxTeams??2),windowMinutes=Number(d.windowMinutes??20),title=String(d.title??'').trim();
  requireCondition(['practice','private','scheduled','ranked'].includes(format)&&['coding','algoarena'].includes(mode)&&Object.hasOwn(CHAMPIONSHIP_POOLS,subject)&&[1,2,3,4].includes(teamSize)&&[2,4].includes(maxTeams)&&[5,10,20,30,60].includes(windowMinutes)&&title.length>=3&&title.length<=48,'Invalid bounded championship settings.');
  requireCondition(!['scheduled','ranked'].includes(format)||this.organizers.has(id),'Public scheduled/ranked organization requires a backend-granted organizer role.',403);
  requireCondition(Number((await this.db.query('SELECT count(*) AS n FROM championship_events WHERE organizer=$1 AND created_at>=$2',[id,this.stamp().slice(0,10)+'T00:00:00Z'])).rows[0].n)<3,'Daily organizer event budget reached.',429);
  let startsAt:string|null=null;try{if(d.startsAt)startsAt=utcTimestamp(d.startsAt);}catch{requireCondition(false,'Choose a timestamp including its timezone.');}
  requireCondition(!startsAt||Date.parse(startsAt)>=this.now()&&Date.parse(startsAt)<=this.now()+7*86400000,'Schedule within the next seven days.');requireCondition(format!=='scheduled'||startsAt,'Scheduled events need an actual start timestamp.');
  const registrationClosesAt=startsAt??new Date(this.now()+86400000).toISOString();
  const e:Event={id:randomUUID(),organizer:id,title,format,mode,subject,teamSize,maxTeams,windowMinutes,startsAt,registrationClosesAt,createdAt:this.stamp(),status:'DRAFT',season:this.season.id,teams:[],matches:[],leaderboard:[],inviteCode:randomBytes(5).toString('hex').toUpperCase(),deadline:null};
  await this.db.query('INSERT INTO championship_events(id,organizer,season,state,status,created_at) VALUES($1,$2,$3,$4,$5,$6)',[e.id,id,e.season,JSON.stringify(e),e.status,e.createdAt]);this.events.set(e.id,e);return this.publicEvent(e,id);
 }
 private async cancel(e:Event,reason:string){e.status='CANCELLED';e.reason=reason;const running=e.matches.filter(m=>m.status!=='complete');for(const m of running){m.status='void';m.winner=undefined;m.reason=reason;}await this.db.transaction(async tx=>{for(const m of running){await tx.query("UPDATE championship_matches SET status='void',result=$2 WHERE id=$1",[m.id,JSON.stringify({reason})]);await tx.query("UPDATE game_rooms SET status='complete' WHERE id=$1",[m.room]);}await this.save(e,tx);});this.events.set(e.id,e);for(const m of running){const room=this.rooms.get(m.room);if(room){room.info.status='complete';if(room instanceof ArenaSimulation){room.phase='complete';room.winner=null;room.reason=reason;}}}}
 private async register(e:Event,id:string,d:Record<string,unknown>){
  requireCondition(e.status==='REGISTRATION_OPEN'&&this.now()<Date.parse(e.registrationClosesAt),'Registration is closed.',409);requireCondition(e.teams.length<e.maxTeams,'Tournament team capacity reached.',409);
  const party=await this.social.party(id);let ids=[id];if(e.teamSize>1){requireCondition(party&&party.leader===id&&party.capacity===e.teamSize&&party.members.length===e.teamSize&&party.members.every(p=>p.ready&&this.callbacks.online(p.id)),'The captain needs the exact complete online ready party.',403);ids=party.members.map(p=>p.id);}else requireCondition(!party||party.capacity===1,'Leave the larger squad before solo registration.',409);
  requireCondition(ids.every(p=>!this.team(e,p)),'A player is already registered in this event.',409);requireCondition(ids.every(p=>![...this.events.values()].some(other=>other.id!==e.id&&!['RESULTS_FINALIZED','CANCELLED'].includes(other.status)&&this.team(other,p))),'A player already has an unfinished championship registration.',409);
  for(const member of ids){requireCondition(this.callbacks.online(member),'Connect each real participant before registering.',409);for(const existing of e.teams.flatMap(t=>t.members))requireCondition(!await blocked(this.db,member,existing.id),'A privacy preference prevents this registration.',403);}
  const t:ChampionshipTeam={id:randomUUID(),captain:id,name:String(d.teamName??'Team '+(e.teams.length+1)).trim(),seed:e.teams.length+1,members:[]};requireCondition(t.name.length>=2&&t.name.length<=32,'Team name must be 2–32 characters.');for(const member of ids){const p=await profile(this.db,member);t.members.push({id:p.id,username:p.username,avatar:p.avatar});}
  e.teams.push(t);await this.db.transaction(async tx=>{await tx.query('INSERT INTO championship_teams(id,event_id,captain,name) VALUES($1,$2,$3,$4)',[t.id,e.id,id,t.name]);for(const member of ids)await tx.query('INSERT INTO championship_roster(event_id,team_id,user_id) VALUES($1,$2,$3)',[e.id,t.id,member]);await this.save(e,tx);});
 }
 private attempt(e:Event,m:Match,id:string,stage:number):AttemptRow{const t=this.team(e,id)!,index=t.members.findIndex(p=>p.id===id),concept=CHAMPIONSHIP_POOLS[e.subject][stage];return {id:randomUUID(),user_id:id,room_id:m.room,concept,variant:(m.variant+stage)%8,seed:m.seed+stage*31+index*17,operations:[],hints:0,wrong_count:0,submitted:false,created_at:this.stamp()};}
 private async prepare(e:Event){
  requireCondition([2,4].includes(e.teams.length)&&e.teams.every(t=>t.members.length===e.teamSize),'Two or four actual complete teams are required; no empty brackets.',409);
  requireCondition(e.teams.flatMap(t=>t.members).every(p=>!this.callbacks.room(p.id)),'Registered participants must leave other rooms before assignment.',409);
  e.status=transition(e.status,'WAITING_LOBBY');e.deadline=new Date((e.startsAt?Date.parse(e.startsAt):this.now())+e.windowMinutes*60000).toISOString();await this.makeRound(e,bracketPairs(e.teams.sort((a,b)=>a.seed-b.seed).map(t=>t.id)),1);
 }
 private async makeRound(e:Event,pairs:string[][],round:number){
  requireCondition(this.rooms.size+pairs.length<=100,'Server room budget reached.',503);
  const created:{m:Match;r:RoomSimulation}[]=[];
  for(const teams of pairs){const ids=teams.flatMap(t=>e.teams.find(x=>x.id===t)!.members.map(p=>p.id)),roomId=randomUUID();const info:RoomInfo={id:roomId,owner:ids[0],name:e.title.slice(0,30)+' R'+round,world:'dbms',topic:'general',mode:e.mode==='coding'?'championship':'arena',privacy:'private',capacity:ids.length,count:0,status:'waiting',inviteCode:randomBytes(5).toString('hex').toUpperCase()};
   const m:Match={id:randomUUID(),room:roomId,round,teams,status:'waiting',standings:[],seed:randomInt(1,100000),variant:randomInt(0,8),work:{}};e.matches.push(m);for(const id of ids)m.work[id]={stage:0,attempt:this.attempt(e,m,id,0),incorrect:0};
   let r:RoomSimulation;
   if(e.mode==='coding'){const c=new ChampionshipRoom(info,this.db,this.social,(type,payload)=>this.callbacks.broadcast(roomId,type,payload));ids.forEach(id=>c.allowed.add(id));c.view=id=>this.snapshot(e.id,m.id,id);r=c;}
   else{const a=new ChampionshipSurvivalRoom(info,this.db,this.social,(type,payload)=>this.callbacks.broadcast(roomId,type,payload),{partySize:e.teamSize as 1|2|3|4,duration:'quick',topic:e.subject==='mixed'?'all':e.subject,difficulty:'beginner',startsAt:e.startsAt?Date.parse(e.startsAt):0,autoStart:false});a.view=id=>this.snapshot(e.id,m.id,id);for(const team of teams)a.assign(e.teams.find(t=>t.id===team)!.members.map(p=>p.id),team);r=a;}
   created.push({m,r});
  }
  await this.db.transaction(async tx=>{for(const {m,r} of created){const i=r.info;await tx.query('INSERT INTO game_rooms(id,owner,name,world,topic,mode,privacy,capacity,invite_code) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',[i.id,i.owner,i.name,i.world,i.topic,i.mode,i.privacy,i.capacity,i.inviteCode]);await tx.query("INSERT INTO championship_matches(id,event_id,room_id,round,status) VALUES($1,$2,$3,$4,'waiting')",[m.id,e.id,m.room,round]);if(r instanceof ArenaSimulation)await tx.query('INSERT INTO arena_matches(id,organizer,settings) VALUES($1,$2,$3)',[i.id,i.owner,JSON.stringify(r.settings)]);}await this.save(e,tx);});
  this.events.set(e.id,e);for(const {m,r} of created)this.rooms.set(m.room,r);
 }
 snapshot(event:string,match:string,id:string):ChampionshipSnapshot {const e=this.events.get(event)!,m=e.matches.find(m=>m.id===match)!,w=m.work[id],t=this.team(e,id)!;return {event:e.id,title:e.title,match:m.id,team:t.id,mode:e.mode,status:m.status,round:m.round,stage:w.stage,stages:3,routeOpen:Object.values(m.work).some(w=>w.stage>=1),position:CHAMPIONSHIP_TERMINALS[Math.min(2,w.stage)],attempt:e.mode==='coding'&&w.stage<3&&m.status==='live'?publicAttempt(w.attempt):undefined,ownComplete:w.stage===3,standings:this.standings(e,m),winner:m.winner,deadline:e.deadline};}
 private async action(e:Event,id:string,d:Record<string,unknown>){
  const m=e.matches.find(m=>m.id===d.match),t=this.team(e,id);requireCondition(e.mode==='coding'&&m?.status==='live'&&t&&m.teams.includes(t.id)&&e.status==='LIVE','Join your active assigned Coding Arena match.',403);const room=this.rooms.get(m.room),w=m.work[id];requireCondition(room&&this.callbacks.room(id)===m.room&&room.player(id).disconnectedAt===null,'Reconnect to your assigned match.',403);requireCondition(w.stage<3,'Your three owned tasks are complete.',409);requireCondition(!e.deadline||this.now()<Date.parse(e.deadline),'The global event window has closed.',409);
  const p=room.player(id),target=CHAMPIONSHIP_TERMINALS[w.stage];requireCondition(Math.abs(p.body.position[1]-target[1])<1&&distanceXZ(p.body.position,target)<3.2,'Approach the active physical championship terminal.',403);
  requireCondition(uuid(d.nonce)&&!(await this.db.query('SELECT 1 FROM championship_submissions WHERE match_id=$1 AND user_id=$2 AND nonce=$3',[m.id,id,d.nonce])).rows.length,'Duplicate or invalid submission nonce.',409);
  const kind=String(d.kind),concept=labConcept(w.attempt.concept)!;requireCondition(['step','run','submit'].includes(kind),'Choose a supported tournament operation.');requireCondition(concept.kind==='sql'||concept.kind==='flow'?kind!=='step':kind==='step','Use this task’s actual supported interaction.');
  const budget=Number((await this.db.query('SELECT count(*) AS n FROM championship_submissions WHERE user_id=$1 AND created_at>=$2',[id,this.stamp().slice(0,10)+'T00:00:00Z'])).rows[0].n);requireCondition(budget<360,'Daily championship operation budget reached.',429);
  let correct=false,accepted=false,message='',actual:unknown;
  if(kind==='step'){requireCondition(typeof d.operation==='string'&&d.operation.length<=20,'Select a physical operation.');const s=simulation(concept.kind,w.attempt.seed,w.attempt.variant,w.attempt.operations);correct=d.operation===s.expected;if(correct)w.attempt.operations.push(d.operation);accepted=correct&&simulation(concept.kind,w.attempt.seed,w.attempt.variant,w.attempt.operations).view.complete;message=correct?'Physical decision accepted.':'Incorrect decision; the validated trace did not advance.';}
  else{requireCondition(typeof d.source==='string'&&d.source.length<=4000&&d.language===publicAttempt(w.attempt).language,'Use the task’s bounded language, at most 4,000 characters.');const executed=Number((await this.db.query("SELECT (SELECT count(*) FROM championship_submissions WHERE user_id=$1 AND kind IN ('run','submit') AND created_at>=$2)+(SELECT count(*) FROM lab_events WHERE user_id=$1 AND kind IN ('run','submit') AND created_at>=$2)+(SELECT count(*) FROM adventure_actions WHERE user_id=$1 AND kind IN ('sql','run') AND created_at>=$2) AS n",[id,this.stamp().slice(0,10)+'T00:00:00Z'])).rows[0].n);requireCondition(executed<60,'Daily shared restricted-execution quota reached.',429);const result=evaluate(w.attempt,d.source,kind==='submit');correct=result.status==='Accepted';accepted=correct&&kind==='submit';actual=result.actual;message=correct?accepted?'Accepted against sample and hidden datasets.':'Sample run passed. Submit for hidden grading.':result.status+': solution not accepted. Hidden expected results remain confidential.';}
  if(!correct){w.incorrect++;w.attempt.wrong_count++;}
  const stage=w.stage,proof=structuredClone(w.attempt);
  if(accepted){w.stage++;if(w.stage<3)w.attempt=this.attempt(e,m,id,w.stage);}
  if(t.members.every(p=>m.work[p.id].stage===3)){m.status='complete';m.winner=t.id;m.reason='First complete team of validated owned objectives.';}
  let xp=0;await this.db.transaction(async tx=>{await tx.query('INSERT INTO championship_submissions(id,match_id,user_id,nonce,stage,kind,fingerprint,correct,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',[randomUUID(),m.id,id,d.nonce,stage,kind,createHash('sha256').update(String(d.source??d.operation)).digest('hex'),correct,this.stamp()]);if(accepted)xp=await this.learning(tx,id,m,stage,concept.id,proof);if(m.status==='complete'){await tx.query('UPDATE championship_matches SET status=$2,result=$3 WHERE id=$1',[m.id,m.status,JSON.stringify({winner:m.winner,reason:m.reason,standings:this.standings(e,m)})]);await tx.query("UPDATE game_rooms SET status='complete' WHERE id=$1",[m.room]);}await this.save(e,tx);});
  if(m.status==='complete')room.info.status='complete';
  this.events.set(e.id,e);if(xp)await this.callbacks.refresh([id]).catch(()=>{});return {correct,accepted,message,actual,xp,view:this.snapshot(e.id,m.id,id)};
 }
 private async learning(tx:SQL,id:string,m:Match,stage:number,concept:string,proof:AttemptRow){const first=(await tx.query('INSERT INTO championship_learning_evidence(match_id,user_id,stage,concept) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING user_id',[m.id,id,stage,concept])).rows.length;if(!first)return 0;
  await tx.query('INSERT INTO lab_mastery(user_id,concept,first_encounter) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[id,concept,this.stamp()]);const row=(await tx.query('SELECT * FROM lab_mastery WHERE user_id=$1 AND concept=$2 FOR UPDATE',[id,concept])).rows[0],independent=proof.wrong_count===0,review=reviewAfter(row,proof.variant,independent,this.now());await tx.query('UPDATE lab_mastery SET encounters=encounters+1,successes=successes+1,independent=independent+$3,mistakes=mistakes+$4,variants=$5,review_days=$6,last_review=$7,due=$8,interval_days=$9 WHERE user_id=$1 AND concept=$2',[id,concept,independent?1:0,proof.wrong_count,JSON.stringify(review.variants),JSON.stringify(review.days),this.stamp(),review.due,review.interval]);await tx.query('INSERT INTO learning_progress(user_id,topic,state,completed) VALUES($1,$2,$3,true) ON CONFLICT(user_id,topic) DO UPDATE SET state=$3,completed=true,updated_at=now()',[id,'lab:'+concept,JSON.stringify({validated:true,source:'championship',match:m.id})]);return await this.social.reward(id,'champ-study:'+concept+':'+this.stamp().slice(0,10),25,{concept,match:m.id},tx)?25:0;
 }
 private async completeMatch(e:Event,m:Match){await this.db.transaction(async tx=>{await tx.query('UPDATE championship_matches SET status=$2,result=$3 WHERE id=$1',[m.id,m.status,JSON.stringify({winner:m.winner,reason:m.reason,standings:this.standings(e,m)})]);await tx.query("UPDATE game_rooms SET status='complete' WHERE id=$1",[m.room]);await this.save(e,tx);});const room=this.rooms.get(m.room);if(room)room.info.status='complete';}
 private async finalize(e:Event){
  const final=e.matches.at(-1)!;requireCondition(final?.status==='complete'&&final.winner,'No validated final winner.',409);e.champion=final.winner;e.status=transition(e.status,'RESULTS_FINALIZED');
  const finalists=final.teams;e.leaderboard=e.teams.map(t=>({team:t.id,name:t.name,placement:t.id===e.champion?1:finalists.includes(t.id)?2:3,solved:e.matches.reduce((n,m)=>n+t.members.reduce((a,p)=>a+(e.mode==='coding'?(m.work[p.id]?.stage??0):(m.arenaScores?.[p.id]?.objectives??0)),0),0),incorrect:e.matches.reduce((n,m)=>n+t.members.reduce((a,p)=>a+(m.work[p.id]?.incorrect??0),0),0),ratingDelta:0})).sort((a,b)=>a.placement-b.placement);
  await this.db.transaction(async tx=>{
   if(e.format==='ranked')for(const m of e.matches){requireCondition(m.status==='complete'&&m.winner,'Every ranked round needs a validated result.');const teams=m.teams.map(id=>e.teams.find(t=>t.id===id)!);for(const t of teams)for(const p of t.members)await tx.query('INSERT INTO championship_ratings(user_id,season,mode) VALUES($1,$2,$3) ON CONFLICT DO NOTHING',[p.id,e.season,e.mode]);const ratings=await Promise.all(teams.map(async t=>(await tx.query('SELECT user_id,rating FROM championship_ratings WHERE season=$1 AND mode=$2 AND user_id=ANY($3::uuid[]) FOR UPDATE',[e.season,e.mode,t.members.map(p=>p.id)])).rows));const mean=(rs:typeof ratings[number])=>rs.reduce((n,r)=>n+Number(r.rating),0)/rs.length,delta=eloDelta(mean(ratings[0]),mean(ratings[1]),m.winner===teams[0].id?1:0);
    for(let ti=0;ti<2;ti++)for(const r of ratings[ti]){const rating=Math.max(0,Number(r.rating)+(ti===0?delta:-delta)),change=rating-Number(r.rating),first=(await tx.query('INSERT INTO championship_rating_changes(match_id,user_id,delta,rating) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING user_id',[m.id,r.user_id,change,rating])).rows.length;if(first){await tx.query('UPDATE championship_ratings SET rating=$4,played=played+1 WHERE user_id=$1 AND season=$2 AND mode=$3',[r.user_id,e.season,e.mode,rating]);e.leaderboard.find(v=>v.team===teams[ti].id)!.ratingDelta+=change/teams[ti].members.length;}}
   }
   for(const t of e.teams)for(const p of t.members){const solved=e.matches.reduce((n,m)=>n+(e.mode==='coding'?(m.work[p.id]?.stage??0):(m.arenaScores?.[p.id]?.correct??0)),0);if(!solved)continue;await this.social.reward(p.id,'champ-participation:'+this.stamp().slice(0,10),10,{event:e.id,placement:e.leaderboard.find(r=>r.team===t.id)!.placement},tx);if(t.id===e.champion){await this.social.reward(p.id,'champ-victory:'+this.stamp().slice(0,10),50,{event:e.id},tx);await tx.query('INSERT INTO achievements(user_id,badge) VALUES($1,$2) ON CONFLICT DO NOTHING',[p.id,'championship:'+e.season+':'+e.mode]);}}
   await this.save(e,tx);
  });await this.callbacks.refresh(e.teams.flatMap(t=>t.members.map(p=>p.id))).catch(()=>{});
 }
 tick(force=false){if(!force&&this.now()-this.lastTick<250)return Promise.resolve();this.lastTick=this.now();return this.serial(async()=>{for(const current of this.events.values()){
  if(['DRAFT','RESULTS_FINALIZED','CANCELLED'].includes(current.status))continue;const e=structuredClone(current);let changed=false;
  try{
   if(e.status==='REGISTRATION_OPEN'&&this.now()>=Date.parse(e.registrationClosesAt)){e.status=transition(e.status,'REGISTRATION_CLOSED');await this.prepare(e);changed=true;}
   if(e.status==='WAITING_LOBBY'){e.status=transition(e.status,'READY_CHECK');changed=true;}
   if(['READY_CHECK','LIVE'].includes(e.status))for(const m of e.matches){const room=this.rooms.get(m.room);if(!room||!['waiting','live'].includes(m.status))continue;
    if(m.status==='waiting'){const ids=m.teams.flatMap(t=>e.teams.find(v=>v.id===t)!.members.map(p=>p.id));if((!e.startsAt||this.now()>=Date.parse(e.startsAt))&&ids.every(id=>room.players.has(id)&&room.player(id).ready&&room.player(id).disconnectedAt===null)){m.status='live';m.startedAt=this.now();room.info.status='active';if(room instanceof ChampionshipSurvivalRoom)room.startManaged();await this.db.query("UPDATE championship_matches SET status='live' WHERE id=$1",[m.id]);await this.db.query("UPDATE game_rooms SET status='active' WHERE id=$1",[m.room]);e.status='LIVE';changed=true;}}
    if(m.status==='live'&&room instanceof ArenaSimulation&&room.phase==='complete'){m.status=room.winner?'complete':'void';m.winner=room.winner??undefined;m.reason=room.reason;m.arenaScores=Object.fromEntries([...room.scores].map(([id,s])=>[id,{objectives:s.objectives,correct:s.correct,placement:s.placement,kills:s.kills}]));await this.completeMatch(e,m);changed=true;}
    else if(m.status==='live'&&e.mode==='coding'){const absent=m.teams.filter(t=>e.teams.find(x=>x.id===t)!.members.some(p=>{const player=room.players.get(p.id);return !player||player.disconnectedAt!==null&&this.now()-player.disconnectedAt>30000;}));if(absent.length){m.status=absent.length===1?'complete':'void';m.winner=absent.length===1?m.teams.find(id=>!absent.includes(id)):undefined;m.reason='Assigned participant missing after reconnection grace; no learning task was auto-completed.';await this.completeMatch(e,m);changed=true;}}
   }
   if(['READY_CHECK','LIVE'].includes(e.status)&&e.deadline&&this.now()>=Date.parse(e.deadline)){for(const m of e.matches.filter(m=>['waiting','live'].includes(m.status))){const scores=this.standings(e,m);m.winner=e.mode==='coding'&&scores[0].progress!==scores[1].progress?scores.sort((a,b)=>b.progress-a.progress)[0].team:undefined;m.status=m.winner?'complete':'void';m.reason='Global event window ended; equal progress has no invented winner.';await this.completeMatch(e,m);}changed=true;}
   const active=e.matches.filter(m=>m.round===Math.max(...e.matches.map(m=>m.round)));
   if(active.some(m=>m.status==='void')){await this.cancel(e,'A tied/abandoned match was voided; no championship or Elo result.');changed=true;}
   else if(active.length&&active.every(m=>m.status==='complete')){if(active.length===2){e.status='READY_CHECK';await this.makeRound(e,[active.map(m=>m.winner!)],2);changed=true;}else{e.status='COMPLETED';await this.finalize(e);changed=true;}}
  }catch(error){if(['REGISTRATION_OPEN','REGISTRATION_CLOSED'].includes(e.status)){e.status='CANCELLED';e.reason=error instanceof Error?error.message:'Unable to form real bounded matches.';changed=true;}else throw error;}
  if(changed){await this.save(e);this.events.set(e.id,e);}
 }});}
}
