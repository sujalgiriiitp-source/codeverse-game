import assert from 'node:assert/strict';
import {test} from 'node:test';
import {RealtimeClient} from '../src/network/client';
import type {RoomInfo} from '../src/network/protocol';
import {RoomVoiceClient} from '../src/network/voice-client';

const room:RoomInfo={id:'private-study',owner:'owner',name:'Study QA',mode:'practice',activity:'study',
  world:'dsa',topic:'general',privacy:'private',capacity:2,count:2,status:'waiting'};
function transport(){
  const client=new RealtimeClient(),sent:{type:string;payload:Record<string,unknown>}[]=[];
  client.room=room;
  client.status='connected';
  client.send=(type,payload={})=>{sent.push({type,payload});return true;};
  return {client,sent};
}
function microphone(){
  const track=Object.assign(new EventTarget(),{kind:'audio',enabled:true,ended:false,stop(){this.ended=true;}});
  return {track,stream:{getTracks:()=>[track],getAudioTracks:()=>[track]} as unknown as MediaStream};
}
test('voice is opt-in, permission denial never starts signaling, and a public room cannot capture audio',async()=>{
  const {client,sent}=transport();
  let requests=0;
  const voice=new RoomVoiceClient(client,async()=>{requests++;throw new DOMException('Denied','NotAllowedError');});
  assert.equal(voice.snapshot().status,'off');
  assert.equal(requests,0);
  await voice.join();
  assert.equal(requests,1);
  assert.equal(voice.snapshot().status,'off');
  assert.match(voice.snapshot().message,/permission was denied/);
  assert.deepEqual(sent,[]);
  client.room={...room,privacy:'public'};
  await voice.join();
  assert.equal(requests,1);
});

test('voice ignores stale acknowledgements, toggles microphone output and releases capture on reconnection',async()=>{
  const {client,sent}=transport(),{track,stream}=microphone();
  const voice=new RoomVoiceClient(client,async()=>stream);
  await voice.join();
  assert.equal(voice.snapshot().status,'joining');
  client.emit('voiceState',{room:room.id,request:'old-request',session:'old-session',members:[]});
  assert.equal(voice.snapshot().status,'joining');
  client.emit('voiceState',{room:room.id,request:sent[0].payload.request,session:'current-session',members:[]});
  assert.equal(voice.snapshot().status,'joined');
  voice.muteMicrophone(true);
  assert.equal(track.enabled,false);
  voice.muteMicrophone(false);
  assert.equal(track.enabled,true);
  client.emit('status','reconnecting');
  assert.equal(track.ended,true);
  assert.equal(voice.snapshot().status,'off');
  client.emit('status','connected');
  assert.equal(voice.snapshot().status,'off');
});

test('cancel while waiting for microphone permission releases late-arriving tracks',async()=>{
  const {client,sent}=transport(),{track,stream}=microphone();
  let grant:(stream:MediaStream)=>void=()=>{};
  const voice=new RoomVoiceClient(client,()=>new Promise(resolve=>{grant=resolve;}));
  const pending=voice.join();
  voice.leave();
  grant(stream);
  await pending;
  assert.equal(track.ended,true);
  assert.equal(voice.snapshot().status,'off');
  assert.deepEqual(sent,[]);
});
