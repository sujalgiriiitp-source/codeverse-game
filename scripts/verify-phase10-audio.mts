import assert from 'node:assert/strict';
import os from 'node:os';
import {syncBuiltinESMExports} from 'node:module';
try{os.networkInterfaces();}catch(error){
 if(error?.code!=='ERR_SYSTEM_ERROR')throw error;
 // The sandbox cannot enumerate interfaces; the test binds only the real UDP loopback.
 os.networkInterfaces=()=>({lo:[{address:'127.0.0.1',netmask:'255.0.0.0',family:'IPv4',mac:'00:00:00:00:00:00',internal:true,cidr:'127.0.0.1/8'}]});
 syncBuiltinESMExports();
}
import WS from 'ws';
import {createGameServer} from '../server/server.ts';
import {RealtimeClient} from '../src/network/client.ts';
import {RoomVoiceClient} from '../src/network/voice-client.ts';
import {createRequire} from 'node:module';
import {resolve} from 'node:path';

// Optional media acceptance harness. Test packages stay outside the game dependency tree.
const deps=process.env.CODEVERSE_VOICE_QA_DEPS;
if(!deps)throw Error('Set CODEVERSE_VOICE_QA_DEPS to a directory with werift and opusscript installed.');
const load=createRequire(resolve(deps,'package.json'));
const {RTCPeerConnection,MediaStream,MediaStreamTrack,RtpHeader,RtpPacket,useOPUS}=load('werift');
const Opus=load('opusscript');
const delay=(ms:number)=>new Promise(r=>setTimeout(r,ms));
async function until(fn:()=>boolean,label:string){
 for(let i=0;i<360;i++){if(fn())return;await delay(25);}
 throw Error(label);
}
const origin='http://localhost:5173';
class TestSocket extends WS {
 constructor(url:string|URL,protocols?:string|string[]){super(url,protocols,{headers:{Origin:origin}});}
}
Object.defineProperty(globalThis,'WebSocket',{value:TestSocket,configurable:true});
Object.defineProperty(globalThis,'MediaStream',{value:MediaStream,configurable:true});
const server=await createGameServer({dataDir:'memory://',origins:[origin]});
await new Promise<void>(resolve=>server.server.listen(0,'127.0.0.1',resolve));
const endpoint='http://127.0.0.1:'+(server.server.address() as {port:number}).port;
const clients=[new RealtimeClient(),new RealtimeClient()];
const tracks=clients.map(()=>new MediaStreamTrack({kind:'audio'}));
const peers:InstanceType<typeof RTCPeerConnection>[]=[];
const voices=clients.map((client,i)=>new RoomVoiceClient(client,
 async()=>new MediaStream([tracks[i]]) as unknown as globalThis.MediaStream,
 ()=>{
  const pc=new RTCPeerConnection({iceServers:[],iceInterfaceAddresses:{udp4:'127.0.0.1'},iceUseIpv6:false,iceUseTcp:false,codecs:{audio:[useOPUS()]}});
  peers.push(pc);
  return pc as unknown as globalThis.RTCPeerConnection;
 }));
let pump:ReturnType<typeof setInterval>|undefined;
const encoder=new Opus(48000,1,Opus.Application.VOIP);
const decoders=clients.map(()=>new Opus(48000,1,Opus.Application.VOIP));
try {
 for(const [i,client] of clients.entries()){
  client.setEndpoint(endpoint);
  client.on((type,payload)=>{
   if(type==='voiceError')console.log('Signal error:',i,(payload as {message:string}).message);
  });
  const {access}=await client.api<{access:string}>('/api/register',{username:'VoiceTransport'+i,password:'local-audio-test-fixture'});
  await client.connect(access);
 }
 await until(()=>clients.every(c=>c.status==='connected'&&c.userId),'Clients did not authenticate');
 const [a,b]=clients,room=await a.api<{id:string}>('/api/social/study',{name:'Audio transport QA',world:'dsa',topic:'general',capacity:2,privacy:'private'});
 await until(()=>a.room?.id===room.id&&!!a.room.inviteCode,'Host did not enter study room');
 await b.api('/api/rooms/code',{code:a.room!.inviteCode});
 await until(()=>b.room?.id===room.id,'Peer did not enter study room');
 await Promise.all(voices.map(voice=>voice.join()));
 await until(()=>voices.every(v=>v.snapshot().participants[0]?.state==='connected'&&v.snapshot().participants[0]?.stream),'Peer connections did not establish').catch(error=>{
  console.log('Connection states',peers.map(p=>[p.connectionState,p.iceConnectionState,p.iceGatheringState]));throw error;
 });
 const audible=[0,0];
 for(const [i,v] of voices.entries()){
  const remote=v.snapshot().participants[0].stream!.getAudioTracks()[0] as unknown as InstanceType<typeof MediaStreamTrack>;
  remote.onReceiveRtp.subscribe(packet=>{
   const pcm=decoders[i].decode(packet.payload);
   for(let j=0;j+1<pcm.length;j+=2)if(Math.abs(pcm.readInt16LE(j))>1000){audible[i]++;break;}
  });
 }
 let seq=0;
 pump=setInterval(()=>{
  const pcm=Buffer.alloc(1920);
  for(let i=0;i<960;i++)pcm.writeInt16LE(Math.round(9000*Math.sin(2*Math.PI*(seq*960+i)*440/48000)),i*2);
  const payload=encoder.encode(pcm,960);
  for(const [i,track] of tracks.entries()){
   if(track.enabled&&track.readyState==='live')
    track.writeRtp(new RtpPacket(new RtpHeader({payloadType:useOPUS().payloadType,sequenceNumber:seq,timestamp:seq*960,ssrc:101+i}),payload));
  }
  seq++;
 },20);
 await until(()=>audible.every(count=>count>=8),'No decoded non-silent audio in one or both directions');
 console.log('PASS: production client + signaling relayed SDP/ICE for two authenticated users; both received and decoded non-silent Opus audio over WebRTC DTLS-SRTP on UDP loopback');
 voices[0].muteMicrophone(true);
 assert.equal(tracks[0].enabled,false);
 await delay(200);
 const before=audible[1],other=audible[0];
 await delay(250);
 assert.equal(audible[1],before);
 assert.ok(audible[0]>other);
 voices[0].muteMicrophone(false);
 await until(()=>audible[1]>before+3,'Unmute did not restore the test audio');
 console.log('PASS: the synthetic capture harness honored the client microphone track enable flag');
 voices[0].leave();
 assert.equal(tracks[0].readyState,'ended');
 await until(()=>voices[1].snapshot().participants.length===0,'Leave did not remove remote peer');
 voices[1].leave();
 assert.equal(tracks[1].readyState,'ended');
 console.log('PASS: leave stopped both capture tracks and removed the remote connection');
}finally{
 clearInterval(pump);
 encoder.delete();decoders.forEach(decoder=>decoder.delete());
 voices.forEach(voice=>voice.leave());
 await Promise.allSettled(peers.map(peer=>peer.close()));
 clients.forEach(client=>client.disconnect());
 await server.close();
}
