import {randomUUID,randomBytes} from 'node:crypto';
import {requireCondition,uuid,type Database} from '../db';
import {blocked,type Social} from '../social';
import type {RoomSimulation} from '../simulation';
import {ArenaSimulation,type ArenaTestTiming} from './simulation';
import type {ArenaSettings,ArenaDuration} from '../../src/game/arena/protocol';
import type {RoomInfo} from '../../src/network/protocol';
interface Callbacks {online:(id:string)=>boolean;room:(id:string)=>string|null;join:(id:string,room:string,code?:string)=>Promise<void>;leave:(id:string)=>Promise<void>;broadcast:(id:string,type:string,payload:unknown)=>void}
export class ArenaMatchmaker {
 private chain:Promise<unknown>=Promise.resolve();
 constructor(private db:Database,private social:Social,private rooms:Map<string,RoomSimulation>,private callbacks:Callbacks,private timing:ArenaTestTiming={}){}
 run(me:string,path:string,value:Record<string,unknown>,method:string){const result=this.chain.then(()=>this.route(me,path,value,method));this.chain=result.catch(()=>{});return result;}
 private settings(value:Record<string,unknown>,autoStart:boolean):ArenaSettings {const partySize=Number(value.partySize??1),duration=String(value.duration??'quick'),topic=String(value.topic??'all'),difficulty=String(value.difficulty??'beginner'),startsAt=value.startsAt?Date.parse(String(value.startsAt)):0;
  requireCondition([1,2,3,4].includes(partySize)&&['quick','standard','championship'].includes(duration)&&['all','dbms','dsa','os'].includes(topic)&&['beginner','intermediate'].includes(difficulty),'Invalid competitive settings.');
  requireCondition(Number.isFinite(startsAt)&&(!startsAt||startsAt>Date.now()-60000&&startsAt<Date.now()+7*86400000),'Choose a scheduled start within seven days.');
  return {partySize:partySize as 1|2|3|4,duration:duration as ArenaDuration,topic:topic as ArenaSettings['topic'],difficulty:difficulty as ArenaSettings['difficulty'],startsAt,autoStart:autoStart||startsAt>0};
 }
 private async group(me:string,size:number){const party=await this.social.party(me);
  if(size===1){requireCondition(!party||party.capacity===1,'Leave the larger party before Solo matchmaking.',409);return [me];}
  requireCondition(party&&party.leader===me&&party.capacity===size&&party.members.length===size&&party.members.every(p=>p.ready&&this.callbacks.online(p.id)),'The leader needs a complete, online, ready party of the selected size.',403);return party.members.map(p=>p.id);
 }
 private async create(me:string,value:Record<string,unknown>,settings:ArenaSettings){requireCondition(this.rooms.size<100,'Server room limit reached.',503);const name=String(value.name??'AlgoArena '+settings.duration).trim(),privacy=value.privacy==='private'?'private':'public',capacity=Number(value.maxPlayers??(settings.partySize<=2?4:settings.partySize*2));
  requireCondition(name.length>=3&&name.length<=40&&Number.isInteger(capacity)&&capacity>=settings.partySize*2&&capacity<=(settings.partySize<=2?4:settings.partySize*2)&&capacity%settings.partySize===0,'Choose a bounded capacity containing complete opposing teams.');
  requireCondition((await this.db.query("SELECT count(*) AS n FROM game_rooms WHERE owner=$1 AND status<>'closed'",[me])).rows[0].n as number<2,'Leave or close your previous lobby first.',409);
  const id=randomUUID(),inviteCode=randomBytes(5).toString('hex').toUpperCase(),info:RoomInfo={id,owner:me,name,world:'dbms',topic:settings.topic,mode:'arena',privacy,capacity,count:0,status:'waiting',inviteCode};
  await this.db.transaction(async tx=>{await tx.query("INSERT INTO game_rooms(id,owner,name,world,topic,mode,privacy,capacity,invite_code) VALUES($1,$2,$3,'dbms',$4,'arena',$5,$6,$7)",[id,me,name,settings.topic,privacy,capacity,inviteCode]);await tx.query('INSERT INTO arena_matches(id,organizer,settings) VALUES($1,$2,$3)',[id,me,JSON.stringify(settings)]);});
  const room=new ArenaSimulation(info,this.db,this.social,(type,payload)=>this.callbacks.broadcast(id,type,payload),settings,this.timing);this.rooms.set(id,room);return room;
 }
 private async admit(me:string,room:ArenaSimulation){const ids=await this.group(me,room.settings.partySize);requireCondition(room.phase==='waiting'&&room.players.size+ids.length<=room.info.capacity,'Arena admission is closed or full.',409);
  for(const id of ids){requireCondition(this.callbacks.online(id)&&!this.callbacks.room(id),'Every entrant must be connected and outside another room.',409);for(const member of room.players.keys())requireCondition(!await blocked(this.db,id,member),'A privacy preference prevents this matchup.',403);}
  const team=randomUUID();room.assign(ids,team);
  try{for(const id of ids)await this.callbacks.join(id,room.info.id,room.info.inviteCode);}catch(e){for(const id of ids){try{await this.callbacks.leave(id);}catch{}room.assignments.delete(id);room.scores.delete(id);room.players.delete(id);await this.db.query('DELETE FROM room_members WHERE room_id=$1 AND user_id=$2',[room.info.id,id]);await this.db.query('DELETE FROM arena_participants WHERE match_id=$1 AND user_id=$2',[room.info.id,id]);}throw e;}
  return {...room.info,count:room.players.size};
 }
 private async route(me:string,path:string,value:Record<string,unknown>,method:string):Promise<unknown>{
  if(method==='GET'&&path==='/api/arena')return [...this.rooms.values()].filter((r):r is ArenaSimulation=>r instanceof ArenaSimulation).filter(r=>r.phase==='waiting'&&(r.info.privacy==='public'||r.info.owner===me||r.assignments.has(me))).map(r=>({...r.info,inviteCode:r.info.owner===me?r.info.inviteCode:undefined,count:r.players.size,settings:r.settings,phase:r.phase}));
  if(method==='GET'&&path==='/api/arena/history')return (await this.db.query('SELECT a.id,a.settings,a.status,a.result,a.ended_at,p.result AS contribution FROM arena_matches a JOIN arena_participants p ON p.match_id=a.id WHERE p.user_id=$1 ORDER BY a.created_at DESC LIMIT 30',[me])).rows;
  requireCondition(method==='POST','Use POST.',405);
  if(path==='/api/arena/queue'||path==='/api/arena/create'){
   requireCondition(this.callbacks.online(me)&&!this.callbacks.room(me),'Connect and leave your current room before matchmaking.',409);
   const settings=this.settings(value,path.endsWith('/queue'));await this.group(me,settings.partySize);
   let room=path.endsWith('/queue')?[...this.rooms.values()].find((r):r is ArenaSimulation=>r instanceof ArenaSimulation&&r.phase==='waiting'&&r.info.privacy==='public'&&!r.settings.startsAt&&r.settings.partySize===settings.partySize&&r.settings.duration===settings.duration&&r.settings.topic===settings.topic&&r.settings.difficulty===settings.difficulty&&r.players.size+settings.partySize<=r.info.capacity):undefined;
   room??=await this.create(me,value,settings);return this.admit(me,room);
  }
  if(path==='/api/arena/join'){const code=typeof value.code==='string'?value.code.toUpperCase():undefined;requireCondition(!code||code.length<=12,'Invalid invite code.');let room:RoomSimulation|undefined;
   if(value.id){requireCondition(uuid(value.id),'Invalid match ID.');room=this.rooms.get(value.id);}else room=[...this.rooms.values()].find(r=>r instanceof ArenaSimulation&&r.info.inviteCode===code);
   requireCondition(room instanceof ArenaSimulation,'Arena not found.',404);requireCondition(room.info.privacy==='public'||room.info.owner===me||code===room.info.inviteCode,'Correct arena invitation required.',403);return this.admit(me,room);
  }requireCondition(false,'Arena endpoint not found.',404);
 }
}
