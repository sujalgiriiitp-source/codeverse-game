import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {test} from 'node:test';
import WS from 'ws';
import {createGameServer} from '../server/server';
import {labConcept} from '../src/game/learning/catalog';
import type {LabAttempt,LabFeedback,LearningSummary} from '../src/game/learning/protocol';
import {RealtimeClient} from '../src/network/client';
import type {RoomInfo} from '../src/network/protocol';
import type {VoiceRoster} from '../src/network/voice-protocol';

const delay=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(predicate:()=>boolean,label:string){
  for(let i=0;i<200;i++){if(predicate())return;await delay(20);}
  assert.fail(label);
}
test('independent clients share bounded Nexus movement, private study, validated learning and authorized voice signaling',{timeout:35_000},async()=>{
  const original=globalThis.WebSocket,origin='http://localhost:5173';
  class TestSocket extends WS {constructor(url:string|URL,protocols?:string|string[]){super(url,protocols,{headers:{Origin:origin}});}}
  Object.defineProperty(globalThis,'WebSocket',{value:TestSocket,configurable:true,writable:true});
  const game=await createGameServer({dataDir:'memory://',origins:[origin]});
  const clients=Array.from({length:5},()=>new RealtimeClient());
  const events=clients.map(()=>[] as {type:string;payload:any}[]);
  const voice=(index:number)=>events[index].findLast(event=>event.type==='voiceState')?.payload as VoiceRoster|undefined;
  const last=(index:number,type:string)=>events[index].findLast(event=>event.type===type)?.payload;
  await new Promise<void>(resolve=>game.server.listen(0,'127.0.0.1',resolve));
  const endpoint='http://127.0.0.1:'+(game.server.address() as {port:number}).port;
  try{
    for(const [i,client] of clients.entries()){
      client.setEndpoint(endpoint);
      client.on((type,payload)=>events[i].push({type,payload}));
      const account=await client.api<{access:string}>('/api/register',{username:'NexusTester'+i,password:'development-network-fixture'});
      await client.connect(account.access);
    }
    await until(()=>clients.every(c=>c.status==='connected'&&!!c.userId),'All five sockets authenticated.');
    const [a,b,c,d,e]=clients;
    const joined=[];
    for(const client of clients)joined.push(await client.api<{id:string}>('/api/social/nexus',{}));
    assert.equal(joined.slice(0,4).every(room=>room.id===joined[0].id),true);
    assert.notEqual(joined[4].id,joined[0].id);
    await until(()=>a.snapshot?.players.length===4&&b.snapshot?.room.activity==='nexus'&&e.snapshot?.players.length===1,'Real players appear in bounded instances.');
    const initial=b.snapshot!.players.find(player=>player.id===a.userId)!.body.position[0];
    for(let i=0;i<5;i++){
      a.send('inputs',{batch:Array.from({length:3},(_,offset)=>({seq:i*3+offset+1,input:{x:1,z:0,yaw:0,run:true,jump:false}}))});
      await delay(55);
    }
    await until(()=>b.snapshot!.players.some(player=>player.id===a.userId&&player.body.position[0]>initial+1),'Peer receives input-driven movement.');
    a.send('emote',{emote:'wave'});
    await until(()=>b.snapshot!.players.some(player=>player.id===a.userId&&player.emote==='wave'),'Wave reaches the peer.');
    a.send('chat',{channel:'room',text:'Meet at the database portal.'});
    await until(()=>last(1,'chat')?.text==='Meet at the database portal.','Room text reaches a participant.');
    assert.equal(last(4,'chat'),undefined);
    a.send('voiceJoin',{request:randomUUID()});
    await until(()=>last(0,'voiceError')?.join===true,'Public hub denies voice.');
    await assert.rejects(a.api('/api/learning/start',{concept:'flow-sum'}),/peaceful learning/);
    a.send('code',{language:'steps',source:'SORT ASC 4 1 3 2',submit:true});
    await until(()=>last(0,'error')?.status===403,'Hub cannot award practice XP.');
    assert.equal((await a.api<any>('/api/me')).profile.xp,0);
    await a.api('/api/friends/request',{target:b.userId});
    const requests=await b.api<{requests:{id:string}[]}>('/api/friends');
    assert.equal(requests.requests.length,1);
    await b.api('/api/friends/answer',{id:requests.requests[0].id,accept:true});
    await a.api('/api/party/create',{capacity:2,privacy:'private',world:'dbms'});
    await a.api('/api/party/invite',{target:b.userId});
    const party=await b.api<{invitations:{party_id:string}[]}>('/api/party');
    await b.api('/api/party/accept',{id:party.invitations[0].party_id});
    await Promise.all([a.leave(),b.leave(),c.leave(),d.leave(),e.leave()]);
    const room=await a.api<{id:string}>('/api/social/study',{name:'Database study group',world:'dbms',topic:'sql',privacy:'private',capacity:2});
    assert.equal((await c.api<RoomInfo[]>('/api/rooms')).some(r=>r.id===room.id),false);
    await assert.rejects(c.api('/api/rooms/join',{id:room.id}),/invite code/i);
    await assert.rejects(a.api('/api/social/study/invite',{target:c.userId}),/accepted friend/);
    await a.api('/api/social/study/invite',{target:b.userId});
    const invitations=await b.api<{id:string}[]>('/api/social/study/invites');
    assert.equal(invitations.length,1);
    await assert.rejects(c.api('/api/social/study/accept',{id:invitations[0].id}),/unavailable/);
    await b.api('/api/social/study/accept',{id:invitations[0].id});
    await until(()=>a.snapshot?.room.activity==='study'&&a.snapshot.players.length===2&&b.room?.id===room.id,'Invited friend joins the same study room.');
    await assert.rejects(a.api('/api/learning/expedition',{}),/connected and ready/);
    a.send('ready',{ready:true});b.send('ready',{ready:true});
    await until(()=>a.snapshot?.players.every(p=>p.ready)===true,'Ready status synchronizes.');
    await a.api('/api/learning/expedition',{});
    const query=await a.api<LabAttempt>('/api/learning/start',{concept:'sql-select'});
    assert.equal((await a.api<LabFeedback>('/api/learning/submit',{attempt:query.id,source:'SELECT name FROM students WHERE credits >= 4',language:'sql'})).status,'Accepted');
    // A server fixture shortens travel; assignment and grading still use real requests.
    game.rooms.get(room.id)!.player(b.userId).body.position=[...labConcept('sql-join')!.position];
    const join=await b.api<LabAttempt>('/api/learning/start',{concept:'sql-join'});
    assert.equal((await b.api<LabFeedback>('/api/learning/submit',{attempt:join.id,source:'SELECT s.name,m.score FROM students s JOIN marks m ON s.id=m.student_id WHERE m.score >= 80',language:'sql'})).status,'Accepted');
    const summary=await a.api<LearningSummary>('/api/learning');
    assert.equal(summary.expedition?.status,'complete');
    assert.equal(summary.xp,75);
    await assert.rejects(a.api('/api/learning/submit',{attempt:query.id,source:'SELECT name FROM students WHERE credits >= 4',language:'sql'}),/session is closed/);
    assert.equal((await a.api<LearningSummary>('/api/learning')).xp,75);
    const requestsForVoice=[randomUUID(),randomUUID()];
    a.send('voiceJoin',{request:requestsForVoice[0]});
    b.send('voiceJoin',{request:requestsForVoice[1]});
    await until(()=>voice(0)?.members.length===1&&voice(1)?.members.length===1,'Both opted-in members receive a scoped roster.');
    assert.equal(voice(0)?.request,requestsForVoice[0]);
    assert.equal(voice(1)?.members[0].id,a.userId);
    const [offerer,answerer]=a.userId<b.userId?[a,b]:[b,a];
    const from=clients.indexOf(offerer),to=clients.indexOf(answerer);
    const relay=(sender:RealtimeClient,signal:Record<string,unknown>)=>{
      const index=clients.indexOf(sender),state=voice(index)!;
      sender.send('voiceSignal',{session:state.session,target:state.members[0].id,targetSession:state.members[0].session,signal});
    };
    const sdp='v=0\r\nm=audio 9 UDP/TLS/RTP/SAVPF 111\r\n';
    relay(offerer,{kind:'offer',sdp});
    await until(()=>last(to,'voiceSignal')?.signal.kind==='offer','Authorized SDP offer is relayed.');
    relay(answerer,{kind:'answer',sdp});
    await until(()=>last(from,'voiceSignal')?.signal.kind==='answer','Authorized SDP answer is relayed.');
    relay(offerer,{kind:'ice',candidate:'candidate:1 1 UDP 1 127.0.0.1 9011 typ host',sdpMid:'0',sdpMLineIndex:0});
    await until(()=>last(to,'voiceSignal')?.signal.kind==='ice','Authorized ICE is relayed.');
    c.send('voiceSignal',{session:voice(from)!.session,target:answerer.userId,targetSession:voice(to)!.session,signal:{kind:'offer',sdp}});
    await until(()=>last(2,'voiceError')?.message.includes('same group'),'Outsider cannot relay media negotiation.');
    relay(offerer,{kind:'offer',sdp:sdp+'m=video 9 UDP/TLS/RTP/SAVPF 96\r\n'});
    await until(()=>last(from,'voiceError')?.message.includes('audio only'),'Video signaling is rejected.');
    await a.api('/api/block',{target:b.userId,blocked:true});
    await until(()=>voice(0)?.members.length===0&&voice(1)?.members.length===0,'Blocking revokes both visible peer links.');
    a.send('voiceLeave');
    await until(()=>!!last(0,'voiceLeft'),'Voice leave is acknowledged.');
    await b.leave();
    assert.equal((await b.api<{id:string}[]>('/api/social/study/invites')).length,0);
    const publicRoom=await c.api<{id:string}>('/api/social/study',{name:'Public systems study',world:'os',topic:'scheduling',privacy:'public',capacity:3});
    assert.equal((await d.api<RoomInfo[]>('/api/rooms')).find(r=>r.id===publicRoom.id)?.activity,'study');
  }finally{
    clients.forEach(client=>client.disconnect());
    Object.defineProperty(globalThis,'WebSocket',{value:original,configurable:true,writable:true});
    await game.close();
  }
});
