import {dispatchSeed} from '../src/game/learning/dispatch';
import {rescuePairs} from '../server/learning/rescue-catalog';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import WebSocket from 'ws';
import {createGameServer} from '../server/server';
import type {Profile} from '../server/auth';
import type {RoomInfo,RoomSnapshot} from '../src/network/protocol';
import type {V3} from '../src/game/world';
import {missionById} from '../src/game/world';
import {worldColliders} from '../src/game/universe/worlds';
import {distance,findPath} from '../src/game/combat/navigation';
import {damagePlayer} from '../src/game/combat/engine';
const ORIGIN='http://localhost:5173',delay=(ms:number)=>new Promise(r=>setTimeout(r,ms));
class RealClient {
 access='';cookie='';profile!:Profile;ws:WebSocket|null=null;roomId:string|null=null;messages:{type:string;payload:any}[]=[];sequence=0;
 constructor(public base:string){}
 async api(path:string,payload?:unknown,expected=200,method=payload===undefined?'GET':'POST'){
  const response=await fetch(this.base+path,{method,headers:{Origin:ORIGIN,'Content-Type':'application/json',...(this.access?{Authorization:`Bearer ${this.access}`}:{})},...(payload!==undefined?{body:JSON.stringify(payload)}:{})});const data=await response.json();assert.equal(response.status,expected,`${path}: ${JSON.stringify(data)}`);const cookie=response.headers.get('set-cookie');if(cookie)this.cookie=cookie.split(';')[0];return data;
 }
 async register(username:string){const data=await this.api('/api/register',{username,password:'A-real-long-learning-password!'});this.access=data.access;this.profile=data.profile;await this.connect();}
 async connect(){const ticket=await this.api('/api/ws-ticket',{});this.ws=new WebSocket(this.base.replace('http:','ws:')+'/socket',['codeverse',ticket.ticket],{headers:{Origin:ORIGIN}});this.ws.on('error',()=>{});this.ws.on('message',bytes=>{const m=JSON.parse(bytes.toString());this.messages.push(m);if(this.messages.length>700)this.messages.shift();if(m.type==='roomJoined'){this.sequence=0;this.roomId=m.payload.id;}if(m.type==='leftRoom')this.roomId=null;});await new Promise<void>((resolve,reject)=>{this.ws!.once('open',()=>resolve());this.ws!.once('error',reject);});await this.wait('welcome');}
 send(type:string,payload:unknown={}){this.ws!.send(JSON.stringify({type,payload}));}
 snapshot(){return this.messages.filter(m=>m.type==='snapshot'&&m.payload.room.id===this.roomId).at(-1)?.payload as RoomSnapshot|undefined;}
 async wait(type:string,predicate:(payload:any)=>boolean=()=>true,timeout=4000){const start=Date.now();while(Date.now()-start<timeout){const match=this.messages.filter(m=>m.type===type).at(-1);if(match&&(type!=='snapshot'||match.payload.room.id===this.roomId)&&predicate(match.payload))return match.payload;await delay(20);}throw Error(`Timed out: ${type}. Recent messages: ${JSON.stringify(this.messages.slice(-3).map(m=>m.type==='snapshot'?{type:m.type,room:m.payload.room.id,players:m.payload.players.map((p:any)=>({username:p.username,status:p.status,position:p.body.position,ack:p.ack})),mission:m.payload.mission}:m))}`);}
 async move(input:{x:number;z:number;run?:boolean;jump?:boolean},batches=1){for(let n=0;n<batches;n++){const batch=Array.from({length:3},(_,i)=>({seq:++this.sequence,input:{x:input.x,z:input.z,yaw:0,run:input.run??false,jump:!!input.jump&&i===0,boost:false}}));this.send('inputs',{batch});await delay(55);}await this.wait('snapshot',s=>s.players.find((p:any)=>p.id===this.profile.id)?.ack>=this.sequence);}
 async moveTo(target:V3){const initial=this.snapshot()!,me=initial.players.find(p=>p.id===this.profile.id)!;const path=findPath(me.body.position,target,worldColliders(initial.room.world,['primary','array','linked'],true));assert.ok(path.length,'Physical path exists');for(const point of path){let count=0;while(++count<180){const current=this.snapshot()!.players.find(p=>p.id===this.profile.id)!.body.position;if(distance(current,point)<.65)break;const dx=point[0]-current[0],dz=point[2]-current[2],len=Math.hypot(dx,dz);await this.move({x:dx/len,z:dz/len,run:true});}assert.ok(count<180,'Player reached path waypoint');}}
}
test('real HTTP and two independent WebSocket sessions exercise multiplayer boundaries', {timeout:120000},async t=>{
 const dir=await mkdtemp(join(tmpdir(),'codeverse-network-')),game=await createGameServer({dataDir:dir,origins:[ORIGIN],reconnectGraceMs:800});await new Promise<void>(r=>game.server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+(game.server.address() as {port:number}).port;
 const a=new RealClient(base),b=new RealClient(base),c=new RealClient(base),d=new RealClient(base);let shared!:RoomInfo,coop!:RoomInfo;
 try{
 await t.test('accounts authenticate and password/session material stays private',async()=>{
  for(const [client,name] of [[a,'NetAlice'],[b,'NetBob'],[c,'NetCara'],[d,'NetDan']] as const)await client.register(name);
  assert.notEqual(a.profile.id,b.profile.id);assert.equal((await a.api('/api/me')).profile.xp,0);const row=(await game.db.query('SELECT password_hash FROM users WHERE id=$1',[a.profile.id])).rows[0];assert.match(String(row.password_hash),/^scrypt\$/);assert.ok(!JSON.stringify((await a.api('/api/me'))).includes('password_hash'));
  const response=await fetch(base+'/api/me');assert.equal(response.status,401);await a.api('/api/login',{username:'NetAlice',password:'bad-password'},401);
 });
 await t.test('ranks require authentication and cannot be submitted or read for another account',async()=>{
  const path='/api/progress/ranks';
  assert.equal((await fetch(base+path)).status,401);
  await a.api(path,{rating:9999},404);
  await game.db.query("INSERT INTO lab_mastery(user_id,concept,first_encounter,independent,variants,review_days) VALUES($1,'sql-group',now(),3,'[0,1,2]','[\"2025-01-01\",\"2025-01-02\"]')",[b.profile.id]);
  try{
    assert.equal((await a.api(path+'?user='+b.profile.id)).mastery.earned,0);
    assert.equal((await b.api(path)).mastery.earned,1);
  }finally{await game.db.query("DELETE FROM lab_mastery WHERE user_id=$1 AND concept='sql-group'",[b.profile.id]);}
 });
 await t.test('WebSocket upgrades require an allowed origin and a single-use ticket',async()=>{
  const result=await a.api('/api/ws-ticket',{});const rejection=await new Promise<number>(resolve=>{const ws=new WebSocket(base.replace('http:','ws:')+'/socket',['codeverse',result.ticket],{headers:{Origin:'https://evil.invalid'}});ws.on('unexpected-response',(_,res)=>{resolve(res.statusCode!);res.resume();ws.terminate();});ws.on('error',()=>{});});assert.equal(rejection,401);
  const again=await new Promise<number>(resolve=>{const ws=new WebSocket(base.replace('http:','ws:')+'/socket',['codeverse',result.ticket],{headers:{Origin:ORIGIN}});ws.on('unexpected-response',(_,res)=>{resolve(res.statusCode!);res.resume();ws.terminate();});ws.on('error',()=>{});});assert.equal(again,401);
  const cross=await fetch(base+'/api/me',{headers:{Origin:'https://evil.invalid',Authorization:`Bearer ${a.access}`}});assert.equal(cross.status,403);
 });
 await t.test('friend requests deduplicate and only the recipient can accept',async()=>{
  await a.api('/api/friends/request',{target:b.profile.id});await a.api('/api/friends/request',{target:b.profile.id},409);const request=(await b.api('/api/friends')).requests[0];await c.api('/api/friends/answer',{id:request.id,accept:true},404);await b.api('/api/friends/answer',{id:request.id,accept:true});assert.equal((await a.api('/api/friends')).friends[0].id,b.profile.id);
 });
 await t.test('two real clients join one bounded room and receive the same player roster',async()=>{
  shared=await a.api('/api/rooms/create',{name:'Network Learning',world:'dsa',topic:'array',mode:'learning',privacy:'public',capacity:2});await a.api('/api/rooms/join',{id:shared.id});await b.api('/api/rooms/join',{id:shared.id});const sa=await a.wait('snapshot',s=>s.room.id===shared.id&&s.players.length===2),sb=await b.wait('snapshot',s=>s.room.id===shared.id&&s.players.length===2);assert.deepEqual(sa.players.map((p:any)=>p.id).sort(),sb.players.map((p:any)=>p.id).sort());await c.api('/api/rooms/join',{id:shared.id},409);
 });
 await t.test('authoritative independent movement synchronizes and rejects replay/coordinate claims',async()=>{
  const start=a.snapshot()!.players.find(p=>p.id===a.profile.id)!.body.position;await a.move({x:-1,z:0},4);const sa=await a.wait('snapshot',s=>s.players.find((p:any)=>p.id===a.profile.id).ack>=a.sequence),sb=await b.wait('snapshot',s=>s.players.find((p:any)=>p.id===a.profile.id).ack>=a.sequence);assert.ok(sa.players.find((p:any)=>p.id===a.profile.id).body.position[0]<start[0]-.6);assert.deepEqual(sa.players.find((p:any)=>p.id===a.profile.id).body.position,sb.players.find((p:any)=>p.id===a.profile.id).body.position);assert.equal(sa.players.find((p:any)=>p.id===b.profile.id).body.position[0],.9);
  a.send('inputs',{batch:[{seq:1,input:{x:1,z:0,yaw:0,run:true,jump:false,boost:true},position:[999,0,999]}]});await a.wait('error',e=>e.message.includes('sequence'));assert.ok(Math.abs(a.snapshot()!.players[0].body.position[0])<27);
 });
 await t.test('network delay does not teleport players and jumping is visible in snapshots',async()=>{
  const before=b.snapshot()!.players.find(p=>p.id===b.profile.id)!.body.position;await delay(250);await b.move({x:0,z:-1,jump:true});const airborne=await a.wait('snapshot',s=>s.players.find((p:any)=>p.id===b.profile.id).body.position[1]>.05);assert.equal(airborne.players.find((p:any)=>p.id===b.profile.id).body.grounded,false);assert.ok(distance(before,airborne.players.find((p:any)=>p.id===b.profile.id).body.position)<1);
 });
 await t.test('room text, quick commands, block filtering and rate limits use actual sockets',async()=>{
  const text='Inspect the index before scanning.';a.send('chat',{channel:'room',text});const received=await b.wait('chat',m=>m.text===text);assert.equal(received.userId,a.profile.id);a.send('quick',{text:'Need help!'});assert.equal((await b.wait('teamPing',p=>p.text==='Need help!')).userId,a.profile.id);
  await b.api('/api/block',{target:a.profile.id,blocked:true});const privateText='Blocked message must not arrive';a.send('chat',{channel:'room',text:privateText});await delay(180);assert.equal(b.messages.some(m=>m.type==='chat'&&m.payload.text===privateText),false);await b.api('/api/block',{target:a.profile.id,blocked:false});
  a.send('chat',{channel:'room',text:'<script>not allowed</script>'});await a.wait('error',e=>e.message.includes('plain-text'));for(let i=0;i<12;i++)a.send('chat',{channel:'room',text:'Bounded message '+i});await a.wait('error',e=>e.status===429);
 });
 await t.test('private invite codes and ownership transfer preserve privacy and capacity',async()=>{
  const room=await c.api('/api/rooms/create',{name:'Private Processes',world:'os',topic:'process',mode:'learning',privacy:'private',capacity:2});assert.equal((await d.api('/api/rooms')).some((r:RoomInfo)=>r.id===room.id),false);await d.api('/api/rooms/join',{id:room.id},403);await c.api('/api/rooms/join',{id:room.id});await d.api('/api/rooms/code',{code:room.inviteCode});await c.api('/api/rooms/leave',{});await d.wait('snapshot',s=>s.room.id===room.id&&s.room.owner===d.profile.id);await d.api('/api/rooms/leave',{});
 });
 await t.test('disconnect and authenticated reconnect retain membership, body and other clients',async()=>{
  const prior=a.snapshot()!.players.find(p=>p.id===a.profile.id)!.body.position;a.messages=[];a.ws!.terminate();await delay(100);await a.connect();const resumed=await a.wait('snapshot',s=>s.room.id===shared.id);assert.equal(resumed.players.length,2);assert.deepEqual(resumed.players.find((p:any)=>p.id===a.profile.id).body.position,prior);await a.api('/api/rooms/leave',{});await b.api('/api/rooms/leave',{});
 });
 await t.test('four independent clients share an OS instance within its configured four-player bound',async()=>{
  const room=await a.api('/api/rooms/create',{name:'Four explorer station',world:'os',topic:'memory',mode:'learning',privacy:'public',capacity:4});for(const client of [a,b,c,d])await client.api('/api/rooms/join',{id:room.id});const snapshot=await d.wait('snapshot',s=>s.room.id===room.id&&s.players.length===4);assert.deepEqual(new Set(snapshot.players.map((p:any)=>p.id)),new Set([a,b,c,d].map(p=>p.profile.id)));for(const client of [a,b,c,d])await client.api('/api/rooms/leave',{});
 });
 await t.test('actual friends form a capacity-limited ready squad and matchmake together',async()=>{
  await a.api('/api/friends/request',{target:b.profile.id});const request=(await b.api('/api/friends')).requests[0];await b.api('/api/friends/answer',{id:request.id,accept:true});const party=await a.api('/api/party/create',{capacity:2,privacy:'private',world:'dbms',topic:'sql'});await a.api('/api/party/invite',{target:b.profile.id});await c.api('/api/party/accept',{id:party.id},403);await b.api('/api/party/accept',{id:party.id});assert.equal((await a.api('/api/party')).party.members.length,2);await a.api('/api/party/ready',{ready:true});await b.api('/api/party/ready',{ready:true});coop=await a.api('/api/party/matchmake',{name:'SQL Restoration',world:'dbms',topic:'sql',mode:'coop'});await a.wait('snapshot',s=>s.room.id===coop.id&&s.players.length===2);await b.wait('snapshot',s=>s.room.id===coop.id&&s.players.length===2);assert.equal(game.rooms.get(coop.id)!.players.size,2);
 });
 await t.test('teammate revive validates distance, channels and authoritative shared health',async()=>{
  const room=game.rooms.get(coop.id)!,pa=room.player(a.profile.id),pb=room.player(b.profile.id);pa.combat.player.invulnerableUntil=999;pb.combat.player.invulnerableUntil=0;damagePlayer(pb.combat,1000);await a.wait('snapshot',s=>s.players.find((p:any)=>p.id===b.profile.id).status==='knocked');a.send('revive',{target:b.profile.id});await b.wait('snapshot',s=>s.self.combat.reviving);await a.wait('snapshot',s=>s.players.find((p:any)=>p.id===b.profile.id).status==='alive',4500);assert.equal(pb.combat.player.health,60);
  // Controlled server-side fault setup for later learning/weapon assertions, never a client capability.
  pb.combat.player.invulnerableUntil=999;for(const enemy of room.encounter.enemies)enemy.disabledUntil=999;
 });
 await t.test('private teach-back over two authenticated sockets applies the server health bonus exactly once',async()=>{
  const prompt=await a.wait('rescue',x=>x?.phase==='teach');
  const pair=rescuePairs.get(prompt.concept)!;
  assert.equal(prompt.prompt,pair.teach.prompt);
  assert.equal((await b.wait('rescue')).choices,undefined);
  a.send('rescueAnswer',{id:prompt.id,stage:'teach',choice:pair.teach.answer});
  const transfer=await b.wait('rescue',x=>x?.phase==='apply');
  assert.notEqual(transfer.prompt,prompt.prompt);
  b.send('rescueAnswer',{id:prompt.id,stage:'apply',choice:pair.apply.answer,bonus:500});
  const result=await a.wait('rescue',x=>x?.phase==='done');
  assert.equal(result.bonus,20);
  await b.wait('snapshot',s=>s.self.combat.health===80);
  b.send('rescueAnswer',{id:prompt.id,stage:'apply',choice:pair.apply.answer});
  await b.wait('error',e=>e.message.includes('ended'));
  assert.equal(game.rooms.get(coop.id)!.player(b.profile.id).combat.player.health,80);
 });
 await t.test('ready checks assign distinct real participants and reject unauthorized mission starts',async()=>{
  b.send('startMission');await b.wait('error',e=>e.message.includes('owner'));a.send('startMission');await a.wait('error',e=>e.message.includes('ready'));a.send('ready',{ready:true});b.send('ready',{ready:true});await a.wait('snapshot',s=>s.players.every((p:any)=>p.ready));a.send('startMission');const active=await b.wait('snapshot',s=>s.mission.status==='active');assert.equal(new Set(active.mission.tasks.map((x:any)=>x.assignedTo)).size,2);
 });
 await t.test('cooperative learning validates physical proximity and individual contributions',async()=>{
  a.send('learnDBMS',{topic:'primary',answer:2});await a.wait('error',e=>e.message.includes('Approach'));await a.moveTo(missionById('primary').position);a.send('learnDBMS',{topic:'primary',answer:0});const wrong=await a.wait('learnDBMS',r=>r.topic==='primary'&&!r.correct);
  assert.equal(wrong.correct,false);
  const seed=dispatchSeed(a.profile.id);
  assert.match(wrong.feedback,new RegExp('Misroute to #'+(101+seed*4)+'[.]'));
  assert.equal(game.rooms.get(coop.id)!.player(a.profile.id).solved.includes('primary'),false);
  a.send('learnDBMS',{topic:'primary',answer:2,seed:seed+1});
  await b.wait('snapshot',s=>s.mission.tasks.find((x:any)=>x.id==='primary')?.complete);
  const record=(await game.db.query('SELECT state FROM learning_progress WHERE user_id=$1 AND topic=$2',[a.profile.id,'primary'])).rows[0];
  const state=typeof record.state==='string'?JSON.parse(record.state):record.state;
  assert.deepEqual(state.dispatch,{version:1,concept:'dbms.keys',seed,action:2});
  await a.moveTo(missionById('index').position);a.send('learnDBMS',{topic:'index',answer:1});await a.wait('snapshot',s=>s.mission.tasks.find((x:any)=>x.id==='index')?.complete);
  await b.moveTo(missionById('join').position);b.send('learnDBMS',{topic:'join',answer:0});await a.wait('snapshot',s=>s.mission.tasks.find((x:any)=>x.id==='join')?.complete);assert.ok(game.rooms.get(coop.id)!.player(a.profile.id).combat.player.owned.includes('logic'));
 });
 await t.test('server-owned projectiles defeat shared enemies and the other client sees damage',async()=>{
  const room=game.rooms.get(coop.id)!;await a.moveTo([-.8,0,16.5]);a.send('pickup',{id:'blaster-01'});await a.wait('snapshot',s=>s.self.combat.owned.includes('blaster'));a.send('equip',{weapon:'blaster'});await a.wait('snapshot',s=>s.self.combat.weapon==='blaster');await a.moveTo([0,0,6]);
  for(const enemy of room.encounter.enemies.filter(e=>e.active)){
   for(let shot=0;shot<5&&enemy.health>0;shot++){const origin=room.player(a.profile.id).body.position,dx=enemy.position[0]-origin[0],dy=enemy.position[1]+1.15-(origin[1]+1.35),dz=enemy.position[2]-origin[2],len=Math.hypot(dx,dy,dz);a.send('fire',{direction:[dx/len,dy/len,dz/len]});await delay(410);}
  }
  const state=await b.wait('snapshot',s=>s.mission.kills>=3);assert.ok(state.enemies.filter((e:any)=>e.state==='dead').length>=3);
 });
 await t.test('restricted final validation completes one shared mission and rewards only once',async()=>{
  await b.moveTo(missionById('primary').position);b.send('code',{language:'steps',source:'SORT ASC 4 1 3 2',submit:true,final:true});await b.wait('error',e=>e.message.includes('Restricted SQL'));b.send('code',{language:'sql',source:'SELECT s.name, m.score FROM students s INNER JOIN marks m ON s.id = m.student_id',submit:true,final:true});await a.wait('missionComplete');const beforeA=(await a.api('/api/me')).profile.xp,beforeB=(await b.api('/api/me')).profile.xp;assert.ok(beforeA>=1100);assert.ok(beforeB>=850);b.send('code',{language:'sql',source:'SELECT * FROM students s INNER JOIN marks m ON s.id = m.student_id',submit:true,final:true});await delay(120);assert.equal((await a.api('/api/me')).profile.xp,beforeA);assert.equal((await b.api('/api/me')).profile.xp,beforeB);
 });
 await t.test('refresh rotates sessions and logout revokes subsequent requests',async()=>{
  const old=c.access,response=await fetch(base+'/api/refresh',{method:'POST',headers:{Origin:ORIGIN,Cookie:c.cookie,'Content-Type':'application/json'},body:'{}'}),fresh=await response.json();assert.equal(response.status,200);c.access=fresh.access;const invalid=await fetch(base+'/api/me',{headers:{Authorization:'Bearer '+old,Origin:ORIGIN}});assert.equal(invalid.status,401);await c.api('/api/logout',{});await c.api('/api/me',undefined,401);
 });
 if(game.rooms.get(coop?.id)?.mission.status==='complete')console.log('Protocol acceptance evidence: independent NetAlice and NetBob accounts, HTTP authentication, real TCP WebSockets, shared snapshots/chat, input-driven travel, server projectiles, cooperative roles, timed revival and reconnect. Not two rendered human/browser sessions.');
 }finally{for(const client of [a,b,c,d])client.ws?.terminate();await delay(80);await game.close();await rm(dir,{recursive:true,force:true});}
});

test('classroom · real private squad, synchronized drop and server-earned banner',{timeout:60000},async t=>{
 let now=Date.now();
 const game=await createGameServer({dataDir:'memory://',origins:[ORIGIN],now:()=>now});
 await new Promise<void>(r=>game.server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+(game.server.address() as {port:number}).port;
 const a=new RealClient(base),b=new RealClient(base),c=new RealClient(base);
 const party=async(client:RealClient)=>(await client.api('/api/party')).party;
 const destination={world:'dbms',mode:'learning',landmark:'primary'};
 let revision='',code='';
 try{
  await a.register('StudyHost');await b.register('StudyPartner');await c.register('StudyGuest');
  await t.test('expired or replaced codes fail and host-only invites respect capacity',async()=>{
   await a.api('/api/party/create',{capacity:2,privacy:'private'});
   const first=await a.api('/api/party/code',{});
   await b.api('/api/party/enter',{code:'short'},400);
   now=first.expires;
   await b.api('/api/party/enter',{code:first.code},404);
   now=Date.now();
   code=(await a.api('/api/party/code',{})).code;
   await b.api('/api/party/enter',{code:first.code},404);
   await b.api('/api/party/enter',{code:' '+code.toLowerCase()+' '});
   assert.equal((await party(b)).invite,undefined);
   await b.api('/api/party/code',{},403);
   await b.api('/api/party/enter',{code},409);
   await c.api('/api/party/enter',{code},409);
   assert.equal((await party(a)).members.length,2);
  });
  await t.test('only host publishes a valid target, changing it invalidates prior consent',async()=>{
   await b.api('/api/party/plan',destination,403);
   await a.api('/api/party/plan',{...destination,landmark:'array'},400);
   const old=await a.api('/api/party/plan',{...destination,landmark:'join'});
   await b.api('/api/party/ready',{ready:true,revision:old.revision});
   const result=await a.api('/api/party/plan',{...destination,position:[0,999,0]});
   revision=result.revision;
   assert.equal(result.position,undefined);
   assert.ok((await party(b)).members.every((m:{ready:boolean})=>!m.ready));
   await b.api('/api/party/ready',{ready:true,revision:old.revision},409);
   await a.api('/api/party/ready',{ready:true,revision});
   await a.api('/api/party/drop',{revision},403);
   await b.api('/api/party/ready',{ready:true,revision});
   await b.api('/api/party/drop',{revision},403);
   await a.api('/api/party/drop',{revision:old.revision},409);
   await a.api('/api/party/matchmake',{world:'dsa'},409);
  });
  await t.test('both authenticated clients descend together, land apart and cannot relaunch',async()=>{
   const room=await a.api('/api/party/drop',{revision,world:'os',landmark:'array'});
   assert.equal(room.world,'dbms');
   const one=await a.wait('roomJoined'),two=await b.wait('roomJoined');
   assert.equal(one.id,two.id);assert.equal(one.arrival.landmark,'primary');
   assert.equal(one.arrival.position[1],18);
   assert.notDeepEqual(one.arrival.position,two.arrival.position);
   await a.api('/api/party/drop',{revision},403);
   const snapshot=await a.wait('snapshot',s=>s.players.length===2&&s.players.every((p:any)=>p.body.grounded));
   for(const player of snapshot.players)assert.ok(distance(player.body.position,missionById('primary').position)<4);
   assert.equal(game.rooms.size,1);
  });
  await t.test('server ignores forged progress and credits just one concurrent claim after a real solution',async()=>{
   const claim={badge:'First Light',count:50};
   await a.api('/api/mastery-pass',claim,403);
   await a.api('/api/mastery-pass',{badge:'Unlisted'},400);
   a.send('learnDBMS',{topic:'primary',answer:2});
   await a.wait('learnDBMS',r=>r.correct);
   const xp=(await a.api('/api/me')).profile.xp;
   const attempts=await Promise.all([1,2].map(()=>fetch(base+'/api/mastery-pass',{method:'POST',
    headers:{Origin:ORIGIN,'Content-Type':'application/json',Authorization:'Bearer '+a.access},body:JSON.stringify(claim)})));
   assert.deepEqual(attempts.map(r=>r.status).sort(),[200,409]);
   assert.deepEqual(await a.api('/api/mastery-pass'),{count:1,claimed:['First Light']});
   assert.equal((await a.api('/api/me')).profile.xp,xp);
   assert.deepEqual(await b.api('/api/mastery-pass'),{count:0,claimed:[]});
   assert.equal((await party(b)).members.find((m:{id:string})=>m.id===a.profile.id).banner,'First Light');
  });
  await t.test('host departure promotes the remaining member and revokes goal and code',async()=>{
   await a.api('/api/rooms/leave',{});await b.api('/api/rooms/leave',{});
   await a.api('/api/party/leave',{});
   const remaining=await party(b);
   assert.equal(remaining.leader,b.profile.id);
   assert.equal(remaining.plan,undefined);assert.equal(remaining.invite,undefined);
   await c.api('/api/party/enter',{code},404);
   await b.api('/api/party/leave',{});
   assert.equal(await party(b),null);
  });
 }finally{
  for(const client of [a,b,c])client.ws?.terminate();
  await delay(80);await game.close();
 }
});
