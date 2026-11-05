import {test} from 'node:test';
import assert from 'node:assert/strict';
import WS from 'ws';
import {createGameServer} from '../server/server';
import {ArenaSimulation} from '../server/arena/simulation';
import {RealtimeClient} from '../src/network/client';
import type {RoomInfo} from '../src/network/protocol';
const origin='http://localhost:5173',delay=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function until(fn:()=>boolean,label:string,timeout=8000){const at=Date.now();while(Date.now()-at<timeout){if(fn())return;await delay(20);}assert.ok(fn(),label);}
test('independent real HTTP/WSS-compatible clients complete arena admission, learning, PvP, reconnect and Duo matchmaking',{timeout:45000},async()=>{
 const previous=globalThis.WebSocket;class BrowserSocket extends WS{constructor(url:string|URL,protocols?:string|string[]){super(url,protocols,{headers:{Origin:origin}});}}
 Object.defineProperty(globalThis,'WebSocket',{value:BrowserSocket,configurable:true,writable:true});
 const game=await createGameServer({dataDir:'memory://',origins:[origin],arenaTiming:{countdown:.05,landing:.05,duration:600}});await new Promise<void>(r=>game.server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+(game.server.address() as {port:number}).port;
 const clients=Array.from({length:4},()=>new RealtimeClient()),messages:{type:string;payload:any}[][]=clients.map(()=>[]);
 for(const [i,c] of clients.entries()){c.setEndpoint(base);c.on((type,payload)=>{messages[i].push({type,payload});if(messages[i].length>200)messages[i].shift();});}
 try{
  for(const [i,c] of clients.entries()){const session=await c.api<any>('/api/register',{username:'ArenaNet'+i,password:'Network-arena-fixture-password!'});await c.connect(session.access);}
  const [a,b,c,d]=clients;await until(()=>clients.every(c=>c.status==='connected'&&!!c.userId),'four separate authenticated sockets');
  const anon=await fetch(base+'/api/arena');assert.equal(anon.status,401);
  const room=await a.api<RoomInfo>('/api/arena/create',{name:'Actual socket arena',privacy:'private',partySize:1,maxPlayers:2});
  await until(()=>a.room?.id===room.id,'creator admitted');await assert.rejects(b.api('/api/rooms/join',{id:room.id}),/arena matchmaking/);
  await assert.rejects(b.api('/api/arena/join',{id:room.id}),/invitation/);await b.api('/api/arena/join',{code:room.inviteCode});
  await assert.rejects(c.api('/api/arena/join',{code:room.inviteCode}),/full/);assert.equal((await c.api<RoomInfo[]>('/api/arena')).some(r=>r.id===room.id),false);
  await until(()=>a.snapshot?.arena?.leaderboard.length===2&&b.snapshot?.arena?.leaderboard.length===2,'same arena roster');
  assert.equal(a.snapshot!.enemies.length,0,'No AI substitutes for opposing players');assert.ok(messages[1].some(m=>m.type==='arenaCatalog'));
  b.send('arenaStart');await until(()=>messages[1].some(m=>m.type==='error'&&m.payload.message.includes('organizer')),'unauthorized start rejected');
  a.send('ready',{ready:true});b.send('ready',{ready:true});await until(()=>a.snapshot?.players.every(p=>p.ready)===true,'server ready state');a.send('arenaStart');await until(()=>a.snapshot?.arena?.phase==='active','server countdown and landing complete');
  const initial=a.body!.position[0];for(let n=0;n<30;n++){a.predict(1/60,{x:1,z:0,yaw:0,run:false,jump:false,boost:false});await delay(17);}await until(()=>a.snapshot!.players.find(p=>p.id===a.userId)!.body.position[0]>initial+1,'authoritative movement acknowledges inputs');
  a.send('pickup',{id:'arena-blaster-0'});await until(()=>a.snapshot!.self.combat.owned.includes('blaster'),'physical loot owned');
  a.send('quick',{text:'Need help!'});await delay(100);assert.equal(messages[1].some(m=>m.type==='teamPing'),false,'Opposing team never receives squad pings');
  (a.socket as unknown as WS).terminate();await until(()=>a.status==='reconnecting','disconnect detected');await until(()=>a.status==='connected'&&a.snapshot?.room.id===room.id,'room and exact team resume');
  const runtime=game.rooms.get(room.id) as ArenaSimulation;
  // Server-only spatial fixtures put both sockets into a deterministic collision/terminal window.
  // Movement above used real input packets. These fixtures are never client capabilities.
  for(const client of [a,b]){const p=runtime.player(client.userId);p.body.position=[-18,0,7];p.combat.player.position=[-18,0,7];p.combat.player.invulnerableUntil=0;}
  a.send('arenaAnswer',{objective:'key',source:'students.id'});await until(()=>!!a.snapshot?.arena?.claims.key,'contested objective shared');
  b.send('arenaAnswer',{objective:'key',source:'students.id'});await until(()=>runtime.scores.get(b.userId)!.correct===1,'second genuine learning contribution');
  assert.equal(runtime.phase,'active');assert.equal((await a.api<any>('/api/me')).profile.xp,75);a.send('arenaAnswer',{objective:'key',source:'students.id'});await delay(100);assert.equal((await a.api<any>('/api/me')).profile.xp,75);
  const pa=runtime.player(a.userId),pb=runtime.player(b.userId);pa.body.position=[0,0,0];pa.combat.player.position=[0,0,0];pb.body.position=[0,0,-4];pb.combat.player.position=[0,0,-4];pa.combat.player.invulnerableUntil=pb.combat.player.invulnerableUntil=0;
  for(let n=0;n<8&&runtime.phase!=='complete';n++){a.send('fire',{direction:[0,0,-1]});await delay(380);}
  await until(()=>a.snapshot?.arena?.phase==='complete','last surviving player wins');assert.equal(a.snapshot!.arena!.winner,runtime.assignments.get(a.userId));assert.equal(pb.combat.player.status,'dead');
  await until(()=>messages[0].some(m=>m.type==='arenaComplete'),'reliable result event');assert.equal((await a.api<any[]>('/api/arena/history'))[0].status,'complete');
  await a.leave();await b.leave();
  async function party(leader:RealtimeClient,mate:RealtimeClient){await leader.api('/api/friends/request',{target:mate.userId});const req=(await mate.api<any>('/api/friends')).requests[0];await mate.api('/api/friends/answer',{id:req.id,accept:true});const p=await leader.api<any>('/api/party/create',{capacity:2,privacy:'private'});await leader.api('/api/party/invite',{target:mate.userId});await mate.api('/api/party/accept',{id:p.id});await leader.api('/api/party/ready',{ready:true});await mate.api('/api/party/ready',{ready:true});}
  await party(a,b);await party(c,d);await assert.rejects(a.api('/api/arena/queue',{partySize:3}),/complete/);
  const duo=await a.api<RoomInfo>('/api/arena/queue',{partySize:2});await assert.rejects(c.api('/api/arena/queue',{partySize:1}),/larger party/);
  const opposing=await c.api<RoomInfo>('/api/arena/queue',{partySize:2});assert.equal(duo.id,opposing.id);
  await until(()=>clients.every(c=>c.snapshot?.room.id===duo.id&&c.snapshot.arena?.leaderboard.length===4),'four real socket clients in one Duo instance');
  for(const client of clients)client.send('ready',{ready:true});await until(()=>a.snapshot?.arena?.phase==='active','public ready check starts two actual complete teams');
  assert.equal(new Set(a.snapshot!.arena!.leaderboard.map(p=>p.team)).size,2);
 }finally{for(const c of clients)c.disconnect();await delay(80);await game.close();Object.defineProperty(globalThis,'WebSocket',{value:previous,configurable:true,writable:true});}
});
