import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {globalAgent} from 'node:https';
import WS from 'ws';
import {RealtimeClient} from '../src/network/client';
import type {ChatEntry,PartyInfo,RoomInfo} from '../src/network/protocol';

// Run explicitly against a named staging backend, never as part of npm test.
// Secret-bearing fixture/key files must live outside the repository and report.
const backend=process.env.CV_STAGING_BACKEND;
const origin=process.env.CV_FRONTEND_ORIGIN;
const keyFile=process.env.CV_PREVIEW_KEY_FILE;
const fixtureFile=process.env.CV_FIXTURE_FILE;
const reportFile=process.env.CV_REPORT_FILE;
assert.ok(backend&&origin&&keyFile&&fixtureFile&&reportFile,'Supply the CV_STAGING_BACKEND, CV_FRONTEND_ORIGIN, CV_PREVIEW_KEY_FILE, CV_FIXTURE_FILE and CV_REPORT_FILE settings.');
assert.equal(new URL(backend).protocol,'https:');assert.equal(new URL(origin).protocol,'https:');
const keyData=JSON.parse(await readFile(keyFile,'utf8'));const key=(keyData.previewKey??keyData.key) as string;assert.ok(typeof key==='string'&&key.length>=32,'Use the actual private access file.');
const nativeFetch=globalThis.fetch;
globalThis.fetch=(input,init)=>nativeFetch(input,{...init,headers:{...Object.fromEntries(new Headers(init?.headers)),Origin:origin},signal:init?.signal??AbortSignal.timeout(45000)});
class BrowserSocket extends WS {constructor(url:string|URL,protocols?:string|string[]){super(url,protocols,{headers:{Origin:origin},agent:globalAgent,handshakeTimeout:20000});}}
Object.defineProperty(globalThis,'WebSocket',{value:BrowserSocket,configurable:true,writable:true});
const delay=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(check:()=>boolean,label:string,timeout=15000){const start=Date.now();while(Date.now()-start<timeout){if(check())return;await delay(30);}assert.ok(check(),label);}
const checks:{name:string;result:string;detail?:unknown}[]=[];
function record(check:typeof checks[number]){checks.push(check);console.log(check.name+': '+check.result);}
const clients=[new RealtimeClient(),new RealtimeClient()];
const events:{type:string;payload:any}[][]=[[],[]];
clients.forEach((client,i)=>{client.setEndpoint(backend);client.setPreviewKey(key);client.on((type,payload)=>{events[i].push({type,payload});if(events[i].length>300)events[i].shift();});});
let fixtures:{username:string;password:string;id?:string}[]=[];
let room:RoomInfo|undefined;
try{
 const health=await fetch(backend+'/health').then(r=>r.json());assert.equal(health.ok,true);assert.equal(health.database,'postgresql');assert.equal(health.privatePreview,true);record({name:'Hosted PostgreSQL and private gate',result:'PASS'});
 const denied=await nativeFetch(backend+'/api/me',{headers:{Origin:origin},signal:AbortSignal.timeout(45000)});assert.equal(denied.status,401);
 const blocked=await nativeFetch(backend+'/api/me',{headers:{Origin:'https://uninvited.example','X-CodeVerse-Preview-Key':key},signal:AbortSignal.timeout(45000)});assert.equal(blocked.status,403);record({name:'Anonymous and forbidden-origin requests',result:'PASS'});
 const suffix=Date.now().toString(36);
 const reuse=process.env.CV_REUSE_FIXTURES==='true';
 fixtures=reuse?JSON.parse(await readFile(fixtureFile,'utf8')):['A','B'].map(letter=>({username:'CVQA'+suffix+letter,password:randomBytes(24).toString('base64url')}));
 await writeFile(fixtureFile,JSON.stringify(fixtures,null,2)+'\n',{mode:0o600});
 for(let i=0;i<clients.length;i++){
  const session=await clients[i].api<{access:string;profile:{id:string}}>(reuse?'/api/login':'/api/register',fixtures[i]);fixtures[i].id=session.profile.id;await clients[i].connect(session.access);
 }
 await writeFile(fixtureFile,JSON.stringify(fixtures,null,2)+'\n',{mode:0o600});
 const [a,b]=clients;
 await until(()=>clients.every(c=>c.status==='connected'&&!!c.userId),'Both independent accounts connect over WSS');record({name:'Two independent frontend RealtimeClient sessions over hosted WSS',result:'PASS',detail:fixtures.map(f=>({username:f.username,id:f.id}))});
 await a.api('/api/friends/request',{target:b.userId});
 await assert.rejects(a.api('/api/friends/request',{target:b.userId}));
 const incoming=await b.api<{requests:{id:string}[]}>('/api/friends');assert.equal(incoming.requests.length,1);await b.api('/api/friends/answer',{id:incoming.requests[0].id,accept:true});
 const party=await a.api<PartyInfo>('/api/party/create',{capacity:2,privacy:'private',world:'os',topic:'process'});await a.api('/api/party/invite',{target:b.userId});await b.api('/api/party/accept',{id:party.id});
 const joined=await a.api<{party:PartyInfo}>('/api/party');assert.equal(joined.party.members.length,2);
 await a.api('/api/party/ready',{ready:true});await b.api('/api/party/ready',{ready:true});
 room=await a.api<RoomInfo>('/api/party/matchmake',{name:'Hosted QA practice',world:'os',topic:'process',mode:'practice'});
 await until(()=>clients.every(c=>c.snapshot?.room.id===room!.id&&c.snapshot.players.length===2),'Both clients enter the same bounded OS room');record({name:'Friend request, duplicate prevention, squad invitation, ready matchmaking',result:'PASS',detail:{room:room.id,capacity:room.capacity,world:room.world}});
 assert.equal(b.remote(a.userId)?.id,a.userId);
 const before=a.body!.position[0];
 for(let n=0;n<90;n++){a.predict(1/60,{x:-1,z:0,yaw:0,run:false,jump:false,boost:false});await delay(17);}
 await until(()=>b.snapshot!.players.find(p=>p.id===a.userId)!.body.position[0]<before-.5,'Remote movement synchronizes');
 await until(()=>a.pending.length<8,'Movement commands acknowledged');
 const authority=a.snapshot!.players.find(p=>p.id===a.userId)!.body.position[0];assert.ok(Math.abs(a.body!.position[0]-authority)<.7);assert.ok(b.remote(a.userId)!.body.position[0]<before-.4);record({name:'Predicted movement, authoritative acknowledgement, remote interpolation',result:'PASS',detail:{startX:before,serverX:authority,clientX:a.body!.position[0],pending:a.pending.length}});
 a.send('chat',{channel:'party',text:'Hosted squad connection verified'});a.send('chat',{channel:'room',text:'Hosted topic room verified'});a.send('quick',{text:'Need help!'});
 await until(()=>events[1].some(e=>e.type==='chat'&&(e.payload as ChatEntry).text==='Hosted squad connection verified')&&events[1].some(e=>e.type==='chat'&&(e.payload as ChatEntry).text==='Hosted topic room verified')&&events[1].some(e=>e.type==='teamPing'),'Squad/room chat and team ping reach the second client');record({name:'Squad chat, topic room chat and quick team ping',result:'PASS'});
 a.send('position',{position:[999,999,999]});await until(()=>events[0].some(e=>e.type==='error'),'Invalid coordinate action rejected');assert.ok(a.snapshot!.players.find(p=>p.id===a.userId)!.body.position[0]<100);record({name:'Arbitrary coordinate action rejected',result:'PASS'});
 const xpBefore=(await a.api<any>('/api/me')).profile.xp;
 a.send('code',{language:'steps',source:'SORT ASC 4 1 3 2',submit:true});await until(()=>events[0].some(e=>e.type==='codeResult'&&e.payload.correct),'Restricted practice validates');
 await until(()=>events[0].some(e=>e.type==='bootstrap'&&e.payload.profile?.xp===xpBefore+200),'Verified practice awards XP');
 a.send('code',{language:'steps',source:'SORT ASC 4 1 3 2',submit:true});await delay(500);assert.equal((await a.api<any>('/api/me')).profile.xp,xpBefore+200);record({name:'Restricted practice and duplicate-safe hosted XP',result:'PASS',detail:{xp:xpBefore+200}});
 (a.socket as unknown as WS).terminate();await until(()=>a.status==='reconnecting','Network interruption detected');await until(()=>a.status==='connected'&&a.snapshot?.room.id===room!.id,'Authenticated reconnect restores the room');assert.equal(b.snapshot!.players.length,2);record({name:'Transport interruption and authenticated room reconnect',result:'PASS'});
 for(const client of clients)await client.leave();
 await a.api('/api/party/leave',{});await b.api('/api/party/leave',{});
 for(const client of clients){
  await client.api('/api/logout',{});await assert.rejects(client.api('/api/me'),/Sign in|Session/);
  // Match the actual UI logout's finally block; intermediaries can delay close frames.
  client.disconnect();assert.equal(client.status,'signed-out');assert.equal(client.previewKey,'');
 }
 record({name:'Leave room/party, revoke HTTP sessions and clear client credentials',result:'PASS'});
}catch(error){record({name:'Hosted acceptance',result:'FAIL',detail:{message:error instanceof Error?error.message:'Unknown failure',clients:clients.map((c,i)=>({status:c.status,userId:c.userId,events:events[i].filter(e=>e.type!=='snapshot').map(e=>({type:e.type,...(e.type==='error'?{error:e.payload.message}:{})})).slice(-12)}))}});process.exitCode=1;}
finally{
 for(const client of clients){try{if(client.access&&client.room)await client.leave();if(client.access)await client.api('/api/logout',{});}catch{}client.disconnect();}
 const report={date:new Date().toISOString(),backend,frontendOrigin:origin,checks,scope:'Two independent actual frontend networking clients using hosted HTTPS/WSS and external PostgreSQL. Node adapters supply browser Origin/WebSocket APIs. This does not render React/WebGL, emulate Android, or certify full cooperative combat/revival/mission acceptance.',unverified:['Two rendered clients','Android','Hosted cooperative combat/revival/full mission','Sustained load/packet loss','Persistence across controlled service restart']};
 await writeFile(reportFile,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({checks:checks.map(c=>({name:c.name,result:c.result,detail:c.result==='FAIL'?c.detail:undefined})),report:reportFile}));
}
