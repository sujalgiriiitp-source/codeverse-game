/** Owner-invoked staging check. The private access JSON stays outside the repository. */
import {readFile,writeFile} from 'node:fs/promises';
import {randomBytes} from 'node:crypto';
import {globalAgent} from 'node:https';
import assert from 'node:assert/strict';
import WS from 'ws';
import {RealtimeClient} from '../src/network/client';
import type {RoomInfo} from '../src/network/protocol';
const [accessPath,reportPath]=process.argv.slice(2);
if(!accessPath||!reportPath)throw Error('Provide a private access JSON path and a report output path.');
const key=JSON.parse(await readFile(accessPath,'utf8')).previewKey as string;
const endpoint=process.env.CODEVERSE_BACKEND??'https://codeverse-algoarena-staging.onrender.com';
const origin=process.env.CODEVERSE_FRONTEND??'https://codeverse-game-h82lnd2p5-sujalgiriiitp-sources-projects.vercel.app';
const nativeFetch=globalThis.fetch,previous=globalThis.WebSocket;
globalThis.fetch=((url,init)=>nativeFetch(url,{...init,headers:{...Object.fromEntries(new Headers(init?.headers).entries()),Origin:origin}})) as typeof fetch;
class BrowserSocket extends WS{constructor(url:string|URL,protocols?:string|string[]){super(url,protocols,{headers:{Origin:origin},agent:globalAgent,handshakeTimeout:20000});}}
Object.defineProperty(globalThis,'WebSocket',{value:BrowserSocket,configurable:true,writable:true});
const sleep=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function until(fn:()=>boolean,label:string,ms=15000){const at=Date.now();while(Date.now()-at<ms){if(fn())return;await sleep(25);}throw Error('Timed out: '+label);}
const clients=[new RealtimeClient(),new RealtimeClient()],events:{type:string;payload:any}[][]=[[],[]],checks:Record<string,boolean>={};
clients.forEach((c,i)=>{c.setEndpoint(endpoint);c.setPreviewKey(key);c.on((type,payload)=>events[i].push({type,payload}));});
let report:Record<string,unknown>={date:new Date().toISOString(),kind:'Two actual hosted HTTP/WSS client sessions; no rendered UI or coordinate fixtures',checks};
try{
 const accounts=clients.map((_,i)=>({username:'HostQA'+randomBytes(4).toString('hex')+i,password:randomBytes(24).toString('base64url')}));
 for(const [i,c] of clients.entries()){const s=await c.api<any>('/api/register',accounts[i]);await c.connect(s.access);}
 const [a,b]=clients;await until(()=>clients.every(c=>c.status==='connected'&&!!c.userId),'authenticated sockets');checks.hostedAuthentication=true;
 const room=await a.api<RoomInfo>('/api/arena/create',{name:'Hosted progression QA',privacy:'private',partySize:1,maxPlayers:2});await until(()=>a.room?.id===room.id,'creator admission');await b.api('/api/arena/join',{code:room.inviteCode});await until(()=>a.snapshot?.players.length===2,'shared room');checks.sharedRoom=true;
 a.send('ready',{ready:true});b.send('ready',{ready:true});await until(()=>a.snapshot?.players.every(p=>p.ready)===true,'ready');a.send('arenaStart');await until(()=>a.snapshot?.arena?.phase==='active','normal countdown and landing',20000);checks.normalLifecycle=true;
 a.send('pickup',{id:'arena-blaster-0'});await until(()=>a.snapshot?.self.combat.owned.includes('blaster')===true,'physical pickup');checks.proximityLoot=true;
 async function walk(axis:0|2,target:number){let last=performance.now(),started=last;while(Math.abs(a.body!.position[axis]-target)>.16){if(performance.now()-started>12000)throw Error('Movement route blocked');const now=performance.now(),delta=Math.min(.05,(now-last)/1000);last=now;const sign=Math.sign(target-a.body!.position[axis]);a.predict(delta,{x:axis===0?sign:0,z:axis===2?sign:0,yaw:0,run:false,jump:false,boost:false});await sleep(17);}a.predict(.05,{x:0,z:0,yaw:0,run:false,jump:false,boost:false});await sleep(200);}
 await walk(0,-18);await walk(2,7);const position=a.snapshot!.players.find(p=>p.id===a.userId)!.body.position;assert.ok(Math.hypot(position[0]+18,position[2]-7)<2);checks.authoritativeInputRoute=true;
 a.send('arenaAnswer',{objective:'key',source:'students.id'});await until(()=>a.snapshot?.arena?.leaderboard.find(p=>p.id===a.userId)?.correct===1,'correct learning contribution');assert.equal((await a.api<any>('/api/me')).profile.xp,75);checks.postgresLearningReward=true;
 a.send('arenaAnswer',{objective:'key',source:'students.id'});await until(()=>events[0].some(e=>e.type==='error'&&/already/.test(e.payload.message)),'duplicate rejection');assert.equal((await a.api<any>('/api/me')).profile.xp,75);checks.duplicateRewardRejected=true;
 (a.socket as unknown as WS).terminate();await until(()=>a.status==='reconnecting','transport interruption');await until(()=>a.status==='connected'&&a.snapshot?.room.id===room.id,'same room reconnect');checks.secureReconnect=true;
 await b.leave();await until(()=>a.snapshot?.arena?.phase==='complete','last eligible team');assert.equal(a.snapshot!.arena!.winner,a.snapshot!.arena!.leaderboard.find(p=>p.id===a.userId)!.team);checks.forfeitWinner=true;
 await until(()=>events[0].some(e=>e.type==='arenaComplete'), 'completion event',1500).catch(()=>{});const history=await a.api<any[]>('/api/arena/history');assert.ok(history.some(h=>h.id===room.id&&h.status==='complete'));checks.postgresMatchHistory=true;
 const fresh=await a.api<any>('/api/login',accounts[0]);assert.equal(fresh.profile.xp,75);checks.freshLoginRetainsXp=true;
 report={...report,result:'PASS',positionObserved:position,xp:75,scope:'Hosted PostgreSQL and real HTTP/WSS. Movement uses validated input packets, no server position fixture. Winner is a deliberate opposing forfeit, not PvP elimination. Excludes GPU/browser, Android and load capacity.'};
}catch(e){report={...report,result:'FAIL',error:e instanceof Error?e.message:'Hosted check failed'};process.exitCode=1;}
finally{for(const c of clients){try{await c.leave();}catch{}c.disconnect();}globalThis.fetch=nativeFetch;Object.defineProperty(globalThis,'WebSocket',{value:previous,configurable:true,writable:true});await writeFile(reportPath,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));}
