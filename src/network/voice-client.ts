import {privateRoomVoice} from '../game/nexus';
import {realtime,type RealtimeClient} from './client';
import type {VoiceMember,VoiceMessage,VoiceRoster,VoiceSignal} from './voice-protocol';

interface Participant {
  id:string; stream?:MediaStream; state:RTCPeerConnectionState; volume:number; muted:boolean;
}
interface Peer {
  member:VoiceMember; pc:RTCPeerConnection; pending:RTCIceCandidateInit[];
  chain:Promise<void>; view:Participant; timeout?:ReturnType<typeof setTimeout>;
}
interface VoiceView {
  status:'off'|'requesting'|'joining'|'joined'; micMuted:boolean; message:string; participants:Participant[];
}
type VoiceTransport=Pick<RealtimeClient,'on'|'send'|'room'|'status'|'userId'>;
const stopTracks=(stream:MediaStream|null)=>stream?.getTracks().forEach(track=>track.stop());
const emptyView:VoiceView={status:'off',micMuted:false,message:'',participants:[]};
const stun=(import.meta as ImportMeta&{env?:Record<string,string|boolean>}).env?.VITE_VOICE_STUN_URL;
const iceServers:RTCIceServer[]=typeof stun==='string'&&/^stuns?:[\w.-]+(?::\d{1,5})?$/.test(stun)?[{urls:stun}]:[];

export class RoomVoiceClient {
  private view=emptyView;
  private listeners=new Set<()=>void>();
  private peers=new Map<string,Peer>();
  private stream:MediaStream|null=null;
  private room='';
  private session='';
  private request='';
  private generation=0;
  private timer:ReturnType<typeof setTimeout>|undefined;
  private context:AudioContext|null=null;

  constructor(
    private transport:VoiceTransport,
    private getMedia=(constraints:MediaStreamConstraints)=>navigator.mediaDevices.getUserMedia(constraints),
    private newPeer=()=>new RTCPeerConnection({iceServers}),
  ){
    transport.on((type,payload)=>{
      if(type==='voiceState')this.sync(payload as VoiceRoster);
      else if(type==='voiceSignal')this.receive(payload as VoiceMessage);
      else if(type==='voiceError'&&this.room){
        const {message,join,request}=payload as {message:string;join:boolean;request?:string};
        if(join&&request===this.request)this.leave(message);
        else if(!join)this.update({message});
      }
      else if(type==='voiceLeft'&&(payload as {session:string}).session===this.session)this.leave('',false);
      else if(type==='leftRoom'||type==='roomJoined'&&this.room&&this.room!==transport.room?.id||type==='status'&&payload!=='connected'){
        if(this.view.status!=='off')this.leave('Voice disconnected. Join again when you are ready.',false);
      }
    });
  }
  subscribe=(fn:()=>void)=>{this.listeners.add(fn);return()=>{this.listeners.delete(fn);};};
  snapshot=()=>this.view;
  audioContext=()=>this.context;
  private update(changes:Partial<VoiceView>){
    this.view={...this.view,...changes};
    for(const fn of this.listeners)fn();
  }
  private updatePeers(){
    this.update({participants:[...this.peers.values()].map(peer=>({...peer.view}))});
  }

  async join(deviceId=''){
    if(this.view.status!=='off')return;
    const room=this.transport.room;
    if(!room||!privateRoomVoice(room)||this.transport.status!=='connected'){
      this.update({message:'Connect to an eligible private room first.'});return;
    }
    this.room=room.id;
    this.request=crypto.randomUUID();
    const request=++this.generation;
    this.update({status:'requesting',message:''});
    try{
      try{if(typeof AudioContext!=='undefined'){this.context=new AudioContext();void this.context.resume().catch(()=>{});}}catch{/* Metering is optional. */}
      const stream=await this.getMedia({audio:{echoCancellation:true,noiseSuppression:true,...(deviceId?{deviceId:{exact:deviceId}}:{})},video:false});
      if(this.generation!==request||this.transport.room?.id!==room.id||this.transport.status!=='connected'){
        stopTracks(stream);if(this.generation===request)this.leave('Room changed while requesting audio.',false);return;
      }
      this.stream=stream;
      const tracks=stream.getAudioTracks();
      if(!tracks.length)throw new Error('No microphone track was available.');
      for(const track of tracks)track.addEventListener('ended',()=>{if(this.stream===stream)this.leave('Microphone access ended.');},{once:true});
      this.update({status:'joining'});
      this.timer=setTimeout(()=>this.leave('Voice signaling timed out. Join again to retry.'),10_000);
      if(!this.transport.send('voiceJoin',{request:this.request}))this.leave('Signaling connection is unavailable.',false);
    }catch(error){
      if(this.generation!==request)return;
      const name=(error as {name?:string})?.name;
      this.leave(name==='NotAllowedError'||name==='SecurityError'
        ?'Microphone permission was denied. Allow access in your browser to try again.'
        :'Microphone unavailable. Use a supported secure browser with an audio input.',false);
    }
  }

  leave(message='',notify=true){
    const subscribed=this.view.status==='joining'||this.view.status==='joined';
    this.generation++;
    clearTimeout(this.timer);
    this.session='';
    this.request='';
    this.room='';
    for(const peer of this.peers.values())this.closePeer(peer);
    this.peers.clear();
    const stream=this.stream;
    this.stream=null;
    stopTracks(stream);
    const context=this.context;
    this.context=null;
    if(context)void context.close().catch(()=>{});
    if(notify&&subscribed)this.transport.send('voiceLeave');
    this.update({...emptyView,message});
  }

  muteMicrophone(muted:boolean){
    if(!this.stream)return;
    for(const track of this.stream.getAudioTracks())track.enabled=!muted;
    this.update({micMuted:muted});
  }
  participantAudio(id:string,changes:Partial<Pick<Participant,'muted'|'volume'>>){
    const peer=this.peers.get(id);
    if(peer){Object.assign(peer.view,changes);this.updatePeers();}
  }
  private closePeer(peer:Peer){
    clearTimeout(peer.timeout);
    peer.pc.onconnectionstatechange=null;
    peer.pc.close();
  }

  private sync(roster:VoiceRoster){
    if(!this.stream||roster.room!==this.room||roster.request!==this.request||this.session&&roster.session!==this.session)return;
    clearTimeout(this.timer);
    this.session=roster.session;
    this.update({status:'joined'});
    for(const [id,peer] of this.peers)if(!roster.members.some(member=>member.id===id&&member.session===peer.member.session)){
      this.peers.delete(id);
      this.closePeer(peer);
    }
    for(const member of roster.members)if(!this.peers.has(member.id)){
      try{this.connectPeer(member);}catch{
        const peer=this.peers.get(member.id);
        if(peer){this.peers.delete(member.id);this.closePeer(peer);}
        this.update({message:'This browser could not create a voice connection.'});
      }
    }
    this.updatePeers();
  }

  private connectPeer(member:VoiceMember){
    const pc=this.newPeer();
    const peer:Peer={member,pc,pending:[],chain:Promise.resolve(),view:{id:member.id,state:'new',volume:.8,muted:false}};
    this.peers.set(member.id,peer);
    pc.onicecandidate=({candidate})=>{
      if(!candidate?.candidate)return;
      const {sdpMid,sdpMLineIndex,usernameFragment}=candidate;
      this.send(peer,{kind:'ice',candidate:candidate.candidate,sdpMid,sdpMLineIndex,usernameFragment:usernameFragment??undefined});
    };
    pc.ontrack=({track,streams})=>{
      if(track.kind==='audio'&&this.peers.get(member.id)===peer){
        peer.view.stream=streams[0]??new MediaStream([track]);this.updatePeers();
      }
    };
    pc.onconnectionstatechange=()=>{
      if(this.peers.get(member.id)!==peer)return;
      peer.view.state=pc.connectionState;
      if(pc.connectionState==='connected'||pc.connectionState==='failed')clearTimeout(peer.timeout);
      this.updatePeers();
    };
    peer.timeout=setTimeout(()=>{
      if(this.peers.get(member.id)===peer&&pc.connectionState!=='connected'){
        this.closePeer(peer);
        peer.view.stream=undefined;
        peer.view.state='failed';
        this.updatePeers();
      }
    },15_000);
    for(const track of this.stream!.getAudioTracks())pc.addTrack(track,this.stream!);
    if(this.transport.userId<member.id)this.queue(peer,async()=>{
      await pc.setLocalDescription(await pc.createOffer());
      if(pc.localDescription?.sdp)this.send(peer,{kind:'offer',sdp:pc.localDescription.sdp});
    });
  }
  private send(peer:Peer,signal:VoiceSignal){
    if(this.session&&this.peers.get(peer.member.id)===peer)
      this.transport.send('voiceSignal',{session:this.session,target:peer.member.id,targetSession:peer.member.session,signal});
  }
  private queue(peer:Peer,action:()=>Promise<void>){
    peer.chain=peer.chain.then(async()=>{if(this.peers.get(peer.member.id)===peer)await action();}).catch(()=>{
      if(this.peers.get(peer.member.id)===peer){
        peer.view.state='failed';
        this.updatePeers();
      }
    });
  }
  private receive(message:VoiceMessage){
    if(!this.session||message.session!==this.session||message.room!==this.room)return;
    const peer=this.peers.get(message.from.id);
    if(!peer||peer.member.session!==message.from.session)return;
    const {pc}=peer,{signal}=message;
    this.queue(peer,async()=>{
      if(signal.kind==='ice'){
        const {candidate,sdpMid,sdpMLineIndex,usernameFragment}=signal;
        const init={candidate,sdpMid,sdpMLineIndex,usernameFragment};
        if(pc.remoteDescription)await pc.addIceCandidate(init);
        else if(peer.pending.length<40)peer.pending.push(init);
        return;
      }
      if(signal.kind==='offer'&&pc.signalingState!=='stable'||signal.kind==='answer'&&pc.signalingState!=='have-local-offer')return;
      await pc.setRemoteDescription({type:signal.kind,sdp:signal.sdp});
      for(const candidate of peer.pending.splice(0))await pc.addIceCandidate(candidate);
      if(signal.kind==='offer'){
        await pc.setLocalDescription(await pc.createAnswer());
        if(pc.localDescription?.sdp)this.send(peer,{kind:'answer',sdp:pc.localDescription.sdp});
      }
    });
  }
}

export const roomVoice=new RoomVoiceClient(realtime);
if(typeof window!=='undefined')window.addEventListener('pagehide',()=>roomVoice.leave());
