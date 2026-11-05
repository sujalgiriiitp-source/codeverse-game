import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import WS from 'ws';
import {createGameServer} from '../server/server';
import {RealtimeClient} from '../src/network/client';
import type {RoomInfo} from '../src/network/protocol';
const origin='http://localhost:5173',delay=(ms:number)=>new Promise(r=>setTimeout(r,ms));
let addedLatency=0;
class BrowserSocket extends WS {
 constructor(url:string|URL,protocols?:string|string[]){super(url,protocols,{headers:{Origin:origin}});}
 override send(data:Parameters<WS['send']>[0],optionsOrCallback?:Parameters<WS['send']>[1]|((err?:Error)=>void),callback?:(err?:Error)=>void){const forward=()=>{if(typeof optionsOrCallback==='function')super.send(data,optionsOrCallback);else super.send(data,optionsOrCallback??{},callback);};if(addedLatency){const lag=addedLatency+Math.floor(performance.now()%15);setTimeout(()=>{if(this.readyState===WS.OPEN)forward();},lag);}else forward();}
}
Object.defineProperty(globalThis,'WebSocket',{value:BrowserSocket,configurable:true,writable:true});
async function until(check:()=>boolean,label:string,timeout=12000){const start=Date.now();while(Date.now()-start<timeout){if(check())return;await delay(15);}assert.ok(check(),label);}
const game=await createGameServer({dataDir:'memory://',origins:[origin],arenaTiming:{countdown:.05,landing:.05}});await new Promise<void>(r=>game.server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+(game.server.address() as {port:number}).port,clients=Array.from({length:8},()=>new RealtimeClient());
const snapshots:number[]=clients.map(()=>0),bytes:number[]=clients.map(()=>0),intervals:number[]=[],rtts:number[]=[],last:number[]=clients.map(()=>0),ticks:number[]=[],errors:string[]=[];
let measured=false;
function percentile(values:number[],p:number){const sorted=[...values].sort((a,b)=>a-b);return sorted[Math.min(sorted.length-1,Math.floor(sorted.length*p))]??0;}
try{
 for(const [i,c] of clients.entries()){c.setEndpoint(base);c.on((type,payload)=>{if(!measured)return;const now=performance.now();bytes[i]+=Buffer.byteLength(JSON.stringify({type,payload}));if(type==='snapshot'){snapshots[i]++;if(last[i])intervals.push(now-last[i]);last[i]=now;}if(type==='pong')rtts.push(Date.now()-(payload as {at:number}).at);if(type==='error')errors.push((payload as {message:string}).message);});const session=await c.api<{access:string}>('/api/register',{username:'SyntheticLoad'+i,password:'Synthetic-load-fixture-only-password!'});await c.connect(session.access);}
 await until(()=>clients.every(c=>!!c.userId),'eight independent authenticated sockets');
 for(const team of [clients.slice(0,4),clients.slice(4)]){const leader=team[0],party=await leader.api<{id:string}>('/api/party/create',{capacity:4,privacy:'private'});
  for(const mate of team.slice(1)){await leader.api('/api/friends/request',{target:mate.userId});const incoming=await mate.api<{requests:{id:string}[]}>('/api/friends');await mate.api('/api/friends/answer',{id:incoming.requests[0].id,accept:true});await leader.api('/api/party/invite',{target:mate.userId});await mate.api('/api/party/accept',{id:party.id});}
  for(const member of team)await member.api('/api/party/ready',{ready:true});
 }
 const match=await clients[0].api<RoomInfo>('/api/arena/queue',{partySize:4});const other=await clients[4].api<RoomInfo>('/api/arena/queue',{partySize:4});assert.equal(match.id,other.id);
 await until(()=>clients.every(c=>c.snapshot?.arena?.leaderboard.length===8),'eight synthetic clients in one arena');clients.forEach(c=>c.send('ready',{ready:true}));
 await until(()=>clients.every(c=>c.snapshot?.arena?.phase==='active'),'two full ready squads begin');
 const room=game.rooms.get(match.id)!,tick=room.tick.bind(room);room.tick=(dt?:number)=>{const start=performance.now();tick(dt);if(measured)ticks.push(performance.now()-start);};
 const started=performance.now(),cpu=process.cpuUsage();let peakMemory=process.memoryUsage().rss,reconnected=false;measured=true;
 let lastFrame=performance.now();const frames=setInterval(()=>{const now=performance.now(),dt=(now-lastFrame)/1000;lastFrame=now;for(const [i,c] of clients.entries())c.predict(dt,{x:Math.sin((performance.now()-started)/1800+i)*.5,z:Math.cos((performance.now()-started)/1800+i)*.5,yaw:0,run:false,jump:false,boost:false});peakMemory=Math.max(peakMemory,process.memoryUsage().rss);},1000/60);
 const ping=setInterval(()=>clients.forEach(c=>c.send('ping',{at:Date.now()})),500);
 try{await delay(10000);addedLatency=100;(clients[0].socket as unknown as WS).terminate();await until(()=>clients[0].status==='reconnecting','transport interruption observed');await until(()=>clients[0].status==='connected'&&clients[0].snapshot?.room.id===match.id,'same match reconnects');reconnected=true;await delay(10000);}finally{clearInterval(frames);clearInterval(ping);measured=false;addedLatency=0;}
 const seconds=(performance.now()-started)/1000,used=process.cpuUsage(cpu),report={
  result:errors.length===0&&clients.every(c=>c.status==='connected')?'PASS':'FAIL',date:new Date().toISOString(),kind:'synthetic network load; NOT human/browser/device capacity',players:8,teams:2,partySize:4,seconds,
  serverTickWorkMs:{samples:ticks.length,p50:percentile(ticks,.5),p95:percentile(ticks,.95),max:Math.max(...ticks)},
  snapshotArrivalMs:{p50:percentile(intervals,.5),p95:percentile(intervals,.95),max:Math.max(...intervals)},snapshotsPerClient:snapshots,
  bytesPerClient:bytes,totalBytesPerSecond:bytes.reduce((a,b)=>a+b,0)/seconds,pingRoundTripMs:{p50:percentile(rtts,.5),p95:percentile(rtts,.95),max:Math.max(...rtts)},
  artificialOutboundLatencyMs:{firstHalf:0,secondHalf:'100–114; scheduled client send delay'},sameMatchReconnect:reconnected,
  processCpuCoreEquivalent:(used.user+used.system)/1e6/seconds,processPeakRssBytes:peakMemory,
  errorCount:errors.length,errors,allConnected:clients.every(c=>c.status==='connected'),scope:'One local Node process includes server, eight real socket clients and PGlite. CPU/RSS are combined, not isolated production server metrics. No rendered clients, GPU/FPS, Android, internet packet loss, 12–60 players or long soak test.'
 };
 await writeFile('docs/phase5-load-report.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
 assert.equal(report.allConnected,true);assert.equal(errors.length,0);assert.ok(report.serverTickWorkMs.p95<50,'Tick work fits the configured 50ms interval');assert.ok(snapshots.every(n=>n>=100),'Every synthetic client receives ongoing snapshots');
}finally{clients.forEach(c=>c.disconnect());await delay(80);await game.close();}
