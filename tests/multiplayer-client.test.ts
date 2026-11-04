import {test} from 'node:test';
import assert from 'node:assert/strict';
import WS from 'ws';
import {RealtimeClient} from '../src/network/client';
import {createGameServer} from '../server/server';
const ORIGIN='http://localhost:5173',delay=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function eventually(check:()=>boolean,timeout=5000){const start=Date.now();while(Date.now()-start<timeout){if(check())return;await delay(20);}assert.ok(check(),'Expected frontend network state');}
test('two actual frontend networking clients predict, reconcile, interpolate and reconnect over WebSockets',{timeout:15000},async()=>{
 const prior=globalThis.WebSocket;
 class BrowserSocket extends WS {constructor(url:string|URL,protocols?:string|string[]){super(url,protocols,{headers:{Origin:ORIGIN}});}}
 Object.defineProperty(globalThis,'WebSocket',{value:BrowserSocket,configurable:true,writable:true});
 const game=await createGameServer({dataDir:'memory://',origins:[ORIGIN],reconnectGraceMs:2500});await new Promise<void>(r=>game.server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+(game.server.address() as {port:number}).port,c1=new RealtimeClient(),c2=new RealtimeClient();
 try{c1.setEndpoint(base);c2.setEndpoint(base);const a=await c1.api<any>('/api/register',{username:'BrowserNetA',password:'Frontend-network-password!'}),b=await c2.api<any>('/api/register',{username:'BrowserNetB',password:'Frontend-network-password!'});await c1.connect(a.access);await c2.connect(b.access);await eventually(()=>c1.status==='connected'&&c2.status==='connected');
  const room=await c1.api<any>('/api/rooms/create',{name:'Frontend integration',world:'os',topic:'general',mode:'learning',privacy:'public',capacity:2});await c1.api('/api/rooms/join',{id:room.id});await c2.api('/api/rooms/join',{id:room.id});await eventually(()=>!!c1.snapshot&&c1.snapshot.players.length===2&&!!c2.snapshot&&c2.snapshot.players.length===2);
  const before=c1.body!.position[0];for(let i=0;i<24;i++){c1.predict(1/60,{x:-1,z:0,yaw:0,run:false,jump:false,boost:false});c2.predict(1/60,{x:0,z:0,yaw:0,run:false,jump:false,boost:false});await delay(17);}await eventually(()=>c1.pending.length<6);
  const authoritative=game.rooms.get(room.id)!.player(a.profile.id).body.position[0];assert.ok(c1.body!.position[0]<before-.6);assert.ok(Math.abs(c1.body!.position[0]-authoritative)<.4);const remote=c2.remote(a.profile.id);assert.equal(remote?.id,a.profile.id);assert.ok(remote!.body.position[0]<before-.3);
  (c1.socket as unknown as WS).terminate();await eventually(()=>c1.status==='reconnecting');await eventually(()=>c1.status==='connected'&&c1.snapshot?.room.id===room.id);assert.equal(c2.snapshot!.players.length,2);
  await c1.leave();await eventually(()=>c1.room===null);assert.equal(c1.status,'connected');
  // Replacing an account closes its prior socket and fully exits the old client's world.
  await c1.connect(b.access);await eventually(()=>c2.status==='signed-out'&&c1.snapshot?.room.id===room.id);
  assert.equal(c2.room,null);assert.equal(c2.snapshot,null);assert.equal(c2.body,null);assert.deepEqual(c2.frames,[]);
  await eventually(()=>!game.peers.has(a.profile.id));
 }finally{c1.disconnect();c2.disconnect();await delay(80);await game.close();Object.defineProperty(globalThis,'WebSocket',{value:prior,configurable:true,writable:true});}
});
test('remote backend configuration requires TLS and excludes embedded credentials',()=>{
 const c=new RealtimeClient();assert.throws(()=>c.setEndpoint('http://remote.example'));assert.throws(()=>c.setEndpoint('https://user:password@server.example'));assert.throws(()=>c.setEndpoint('https://server.example/api'));c.setEndpoint('https://server.example');assert.equal(c.endpoint,'https://server.example');
});
