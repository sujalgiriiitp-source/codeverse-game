import {test} from 'node:test';
import assert from 'node:assert/strict';
import WS from 'ws';
import {createGameServer} from '../server/server';
import {RealtimeClient} from '../src/network/client';
import type {RoomInfo} from '../src/network/protocol';
import type {LabAttempt,LabFeedback,LearningSummary} from '../src/game/learning/protocol';
import {labConcept} from '../src/game/learning/catalog';
const delay=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function until(fn:()=>boolean){const at=Date.now();while(Date.now()-at<6000){if(fn())return;await delay(20);}assert.ok(fn(),'Expected a synchronized network event.');}
test('two real clients share assigned learning progress while privacy and competitive restrictions remain enforced',{timeout:30000},async()=>{
 const previous=globalThis.WebSocket,origin='http://localhost:5173';class BrowserSocket extends WS{constructor(url:string|URL,protocols?:string|string[]){super(url,protocols,{headers:{Origin:origin}});}}
 Object.defineProperty(globalThis,'WebSocket',{value:BrowserSocket,configurable:true,writable:true});const game=await createGameServer({dataDir:'memory://',origins:[origin]}),clients=[new RealtimeClient(),new RealtimeClient()],events:string[][]=[[],[]],bootstrapXp=[-1,-1];await new Promise<void>(r=>game.server.listen(0,'127.0.0.1',r));const endpoint='http://127.0.0.1:'+(game.server.address() as {port:number}).port;
 try{for(const [i,c] of clients.entries()){c.setEndpoint(endpoint);c.on((type,payload)=>{events[i].push(type);if(type==='bootstrap')bootstrapXp[i]=(payload as {profile:{xp:number}}).profile.xp;});const s=await c.api<any>('/api/register',{username:'LearningNet'+i,password:'Secure-multiclient-learning!'});await c.connect(s.access);}await until(()=>clients.every(c=>c.status==='connected'&&!!c.userId));const [a,b]=clients;
  const room=await a.api<RoomInfo>('/api/rooms/create',{name:'Learning sockets',world:'dbms',topic:'general',mode:'learning',privacy:'private',capacity:2});await a.api('/api/rooms/join',{id:room.id,code:room.inviteCode});await until(()=>a.room?.id===room.id);await b.api('/api/rooms/join',{id:room.id,code:room.inviteCode});await until(()=>a.snapshot?.players.length===2&&b.snapshot?.players.length===2);
  const attempt=await a.api<LabAttempt>('/api/learning/start',{concept:'flow-sum'});await assert.rejects(b.api('/api/learning/hint',{attempt:attempt.id}),/another player/);const accepted=await a.api<LabFeedback>('/api/learning/submit',{attempt:attempt.id,source:'INPUT | FILTER_EVEN | MAP_MUL 2 | SUM',language:'flow'});assert.equal(accepted.xp,50);await until(()=>events.every(e=>e.includes('learningChanged'))&&bootstrapXp[0]===50&&bootstrapXp[1]===0);assert.equal((await b.api<LearningSummary>('/api/learning')).xp,0);
  await a.api('/api/learning/expedition',{});const personal=await a.api<LabAttempt>('/api/learning/start',{concept:'sql-select'});await a.api('/api/learning/submit',{attempt:personal.id,source:'SELECT name FROM students WHERE credits >= 4',language:'sql'});
  // Server-only position fixture shortens travel to the JOIN site. It is not a client capability.
  game.rooms.get(room.id)!.player(b.userId).body.position=[...labConcept('sql-join')!.position];const role=await b.api<LabAttempt>('/api/learning/start',{concept:'sql-join'});await b.api('/api/learning/submit',{attempt:role.id,source:'SELECT s.name,m.score FROM students s JOIN marks m ON s.id=m.student_id WHERE m.score >= 80',language:'sql'});const summary=await b.api<LearningSummary>('/api/learning');assert.equal(summary.expedition?.status,'complete');assert.equal(summary.xp,75);assert.equal((await a.api<LearningSummary>('/api/learning')).xp,125);await until(()=>bootstrapXp[0]===125&&bootstrapXp[1]===75);
  const live=game.rooms.get(room.id)!;live.info.mode='arena';await assert.rejects(b.api('/api/learning/hint',{attempt:role.id}),/locked during competition/);assert.equal((await b.api<any>('/api/me')).profile.xp,75);
 }finally{clients.forEach(c=>c.disconnect());Object.defineProperty(globalThis,'WebSocket',{value:previous,configurable:true,writable:true});await game.close();}
});
