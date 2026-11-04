import {test} from 'node:test';
import assert from 'node:assert/strict';
import WebSocket from 'ws';
import {createGameServer} from '../server/server';
import {missionById} from '../src/game/world';

const ORIGIN='http://localhost:5173';
const delay=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(check:()=>boolean){for(let n=0;n<200;n++){if(check())return;await delay(15);}assert.ok(check(),'Expected server state');}
test('real connections enforce session revocation, reporting and mission departure boundaries',{timeout:20000},async t=>{
 const game=await createGameServer({dataDir:'memory://',origins:[ORIGIN]});await new Promise<void>(resolve=>game.server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+(game.server.address() as {port:number}).port,clients:{id:string;access:string;ws:WebSocket;messages:{type:string;payload:any}[]}[]=[];
 async function api(access:string,path:string,payload?:unknown,status=200){const response=await fetch(base+path,{method:payload===undefined?'GET':'POST',headers:{Origin:ORIGIN,'Content-Type':'application/json',Authorization:'Bearer '+access},...(payload!==undefined?{body:JSON.stringify(payload)}:{})});const data=await response.json();assert.equal(response.status,status,JSON.stringify(data));return data;}
 function send(client:typeof clients[number],type:string,payload:unknown={}){client.ws.send(JSON.stringify({type,payload}));}
 async function upgradeStatus(ticket:string){return new Promise<number>((resolve,reject)=>{const ws=new WebSocket(base.replace('http:','ws:')+'/socket',['codeverse',ticket],{headers:{Origin:ORIGIN}});const timer=setTimeout(()=>{ws.terminate();reject(Error('Upgrade did not resolve'));},2000);ws.on('error',()=>{});ws.on('open',()=>{clearTimeout(timer);resolve(101);ws.close();});ws.on('unexpected-response',(_,response)=>{clearTimeout(timer);resolve(response.statusCode!);response.resume();ws.terminate();});});}
 try{
  for(const username of ['LifecycleA','LifecycleB','LifecycleOutside']){const result=await api('','/api/register',{username,password:'Lifecycle-network-password!'}),ticket=await api(result.access,'/api/ws-ticket',{}),ws=new WebSocket(base.replace('http:','ws:')+'/socket',['codeverse',ticket.ticket],{headers:{Origin:ORIGIN}}),client={id:result.profile.id,access:result.access,ws,messages:[] as {type:string;payload:any}[]};clients.push(client);ws.on('error',()=>{});ws.on('message',data=>client.messages.push(JSON.parse(data.toString())));await new Promise<void>((resolve,reject)=>{ws.once('open',()=>resolve());ws.once('error',reject);});}
  const [a,b,outside]=clients;
  await t.test('public party members can report real chat without friendship; outsiders cannot',async()=>{
   const party=await api(a.access,'/api/party/create',{capacity:2,privacy:'public',world:'dbms',topic:'sql'});await api(b.access,'/api/party/join',{id:party.id});send(b,'chat',{channel:'party',text:'Inspect this learning result.'});await until(()=>a.messages.some(m=>m.type==='chat'));const message=a.messages.find(m=>m.type==='chat')!.payload;
   await api(a.access,'/api/reports',{target:b.id,messageId:message.id,reason:'Test moderation evidence.'});const report=(await game.db.query('SELECT target,message_id FROM reports WHERE reporter=$1',[a.id])).rows[0];assert.equal(report.target,b.id);assert.equal(report.message_id,message.id);
   await api(outside.access,'/api/reports',{target:b.id,messageId:message.id,reason:'Unauthorized report.'},403);
  });
  let roomId='';
  await t.test('voluntary mission departure transfers owner and unfinished roles while retaining contributions',async()=>{
   const info=await api(a.access,'/api/rooms/create',{name:'Departure restoration',world:'dbms',topic:'sql',mode:'coop',privacy:'public',capacity:2});roomId=info.id;await api(a.access,'/api/rooms/join',{id:roomId});await api(b.access,'/api/rooms/join',{id:roomId});send(a,'ready',{ready:true});send(b,'ready',{ready:true});const room=game.rooms.get(roomId)!;await until(()=>room.player(a.id).ready&&room.player(b.id).ready);send(a,'startMission');await until(()=>room.mission.status==='active');
   const completed=room.mission.tasks.find(task=>task.id==='primary')!;completed.complete=true;completed.contribution='LifecycleA';await api(a.access,'/api/rooms/leave',{});
   assert.equal(room.info.owner,b.id);assert.ok(room.mission.tasks.filter(task=>!task.complete).every(task=>task.assignedTo===b.id));assert.equal(completed.assignedTo,a.id);assert.equal(completed.contribution,'LifecycleA');
  });
  await t.test('a knocked validator cannot submit the final objective',async()=>{
   const room=game.rooms.get(roomId)!,player=room.player(b.id);for(const task of room.mission.tasks)if(task.id!=='validate')task.complete=true;player.body.position=[...missionById('primary').position];player.combat.player.status='knocked';assert.throws(()=>room.validateFinal(b.id,true),/Recover/);assert.equal(room.mission.tasks.find(task=>task.id==='validate')?.complete,false);player.combat.player.status='alive';await api(b.access,'/api/rooms/leave',{});assert.equal(game.rooms.has(roomId),false);
  });
  await t.test('logout invalidates already issued WebSocket tickets',async()=>{
   const ticket=await api(a.access,'/api/ws-ticket',{});await api(a.access,'/api/logout',{});assert.equal(await upgradeStatus(ticket.ticket),401);await api(a.access,'/api/me',undefined,401);
  });
  await t.test('database session revocation is rechecked before the WebSocket upgrade',async()=>{
   const ticket=await api(b.access,'/api/ws-ticket',{});await game.db.query('DELETE FROM sessions WHERE user_id=$1',[b.id]);assert.equal(await upgradeStatus(ticket.ticket),401);
  });
 }finally{for(const client of clients)client.ws.terminate();await delay(60);await game.close();}
});
