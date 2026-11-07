import {randomUUID} from 'node:crypto';
import type {RoomInfo} from '../src/network/protocol';
import type {VoiceSignal} from '../src/network/voice-protocol';
import {privateRoomVoice} from '../src/game/nexus';
import {requireCondition,uuid} from './db';

function parseSignal(value:unknown):VoiceSignal {
  requireCondition(value&&typeof value==='object','Missing voice signal.');
  const signal=value as Record<string,unknown>;
  if(signal.kind==='offer'||signal.kind==='answer'){
    const {sdp}=signal;
    requireCondition(typeof sdp==='string'&&sdp.length<=9000&&sdp.startsWith('v=0')&&
      sdp.match(/^m=/gm)?.length===1&&/^m=audio /m.test(sdp),'Voice signaling accepts audio only.');
    return {kind:signal.kind,sdp};
  }
  requireCondition(signal.kind==='ice'&&typeof signal.candidate==='string'&&
    signal.candidate.startsWith('candidate:')&&signal.candidate.length<=1024&&
    (signal.sdpMid===null||typeof signal.sdpMid==='string'&&signal.sdpMid.length<=16)&&
    (signal.sdpMLineIndex===null||signal.sdpMLineIndex===0)&&
    (signal.usernameFragment===undefined||typeof signal.usernameFragment==='string'&&signal.usernameFragment.length<=256),
    'Invalid voice ICE candidate.');
  return {kind:'ice',candidate:signal.candidate,sdpMid:signal.sdpMid,
    sdpMLineIndex:signal.sdpMLineIndex,usernameFragment:signal.usernameFragment as string|undefined};
}

interface Membership {room:string;session:string;request:string}
export class VoiceRelay {
  private members=new Map<string,Membership>();
  private revision=0;
  constructor(
    private roomFor:(id:string)=>RoomInfo|undefined,
    private blocked:(a:string,b:string)=>Promise<boolean>,
    private send:(id:string,type:string,payload:unknown)=>void,
  ){}

  private active(id:string) {
    const member=this.members.get(id),room=this.roomFor(id);
    return privateRoomVoice(room)&&member?.room===room?.id?member:undefined;
  }

  async join(id:string,request:unknown) {
    const room=this.roomFor(id);
    requireCondition(room&&privateRoomVoice(room),'Join an eligible private group before enabling voice.',403);
    requireCondition(uuid(request),'Invalid voice join request.');
    if(this.active(id)?.request!==request){
      this.members.set(id,{room:room.id,session:randomUUID(),request});
      this.revision++;
    }
    await this.refresh(room.id);
  }

  leave(id:string) {
    const member=this.members.get(id);
    if(!member)return;
    this.members.delete(id);
    this.revision++;
    this.send(id,'voiceLeft',{session:member.session});
    void this.refresh(member.room).catch(()=>{});
  }

  async privacyChanged(id:string) {
    const member=this.active(id);
    if(member){this.revision++;await this.refresh(member.room);}
  }

  private async refresh(room:string):Promise<void> {
    const revision=this.revision;
    const members=[...this.members].filter(([id,member])=>member.room===room&&this.active(id)===member);
    const roster=await Promise.all(members.map(async([id,member])=>{
      const visible=await Promise.all(members.filter(([other])=>id!==other).map(async([other,peer])=>
        await this.blocked(id,other)?null:{id:other,session:peer.session}));
      return {id,member,members:visible.filter(peer=>peer!==null)};
    }));
    if(revision!==this.revision)return this.refresh(room);
    for(const {id,member,members} of roster)
      if(this.active(id)===member)this.send(id,'voiceState',{room,session:member.session,request:member.request,members});
  }

  async signal(id:string,value:Record<string,unknown>){
    requireCondition(uuid(value.target)&&value.target!==id,'Invalid voice participant.');
    const target=value.target,sender=this.active(id),receiver=this.active(target);
    requireCondition(sender&&receiver&&sender.room===receiver.room&&
      sender.session===value.session&&receiver.session===value.targetSession,'Voice participants must opt in to the same group.',403);
    const signal=parseSignal(value.signal);
    requireCondition(signal.kind==='ice'||(signal.kind==='offer'?id<target:id>target),'Unexpected voice negotiation direction.');
    const denied=await this.blocked(id,target);
    requireCondition(!denied&&sender===this.active(id)&&receiver===this.active(target),'Voice membership changed.',403);
    this.send(target,'voiceSignal',{room:sender.room,session:receiver.session,from:{id,session:sender.session},signal});
  }
}
