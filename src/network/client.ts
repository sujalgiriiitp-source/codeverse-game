import {NEXUS_WALLS,nexusRoom} from '../game/nexus';
import {championshipColliders} from '../game/championships/map';
import {adventureColliders,adventureSurface} from '../game/adventure/geometry';
import {arenaWalls} from '../game/arena/map';
import type {Body,MoveInput} from '../game/physics';
import {stepBody} from '../game/physics';
import {walkableHeight} from '../game/universe/surfaces';
import {worldColliders} from '../game/universe/worlds';
import {interpolatePlayer,reconcile} from './prediction';
import {PROTOCOL_VERSION,type InputCommand,type NetworkPlayer,type RoomInfo,type RoomSnapshot} from './protocol';
export type LinkStatus='offline'|'connecting'|'connected'|'reconnecting'|'signed-out';
export class RealtimeClient {
 endpoint='';access='';previewKey='';socket:WebSocket|null=null;room:RoomInfo|null=null;snapshot:RoomSnapshot|null=null;status:LinkStatus='offline';
 pending:InputCommand[]=[];body:Body|null=null;frames:{at:number;snapshot:RoomSnapshot}[]=[];latency=0;
 private sequence=0;private accumulator=0;private sentSequence=0;private sendClock=0;private nextFire=0;private attempts=0;private generation=0;private jumpPending=false;private slidePending=false;
 listeners=new Set<(type:string,payload:unknown)=>void>();
 on(fn:(type:string,payload:unknown)=>void){this.listeners.add(fn);return()=>this.listeners.delete(fn);}
 emit(type:string,payload:unknown){this.listeners.forEach(fn=>fn(type,payload));}
 setEndpoint(value:string){const u=new URL(value);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('Use the backend origin, such as https://your-server.example.');if(u.protocol==='http:'&&!['localhost','127.0.0.1','[::1]'].includes(u.hostname))throw Error('Use HTTPS for a remote backend.');if(this.endpoint!==u.origin)this.previewKey='';this.endpoint=u.origin;}
 setPreviewKey(value:string){if(value.length>256)throw Error('Preview access key is too long.');this.previewKey=value;}
 async api<T=unknown>(path:string,payload?:unknown,method=payload===undefined?'GET':'POST'):Promise<T>{if(!this.endpoint)throw Error('Configure the realtime backend address first.');const response=await fetch(this.endpoint+path,{method,headers:{'Content-Type':'application/json',...(this.previewKey?{'X-CodeVerse-Preview-Key':this.previewKey}:{}),...(this.access?{Authorization:`Bearer ${this.access}`}:{})},credentials:'include',...(payload!==undefined?{body:JSON.stringify(payload)}:{})});const result=await response.json();if(!response.ok)throw Error(result.error??'Server request failed.');return result as T;}
 async connect(access:string){this.generation++;const previous=this.socket;this.socket=null;previous?.close(1000,'Changing session');if(this.room){this.clearRoom();this.emit('leftRoom',{});}this.userId='';this.access=access;this.attempts=0;await this.open(this.generation);}
 private async open(generation:number){if(generation!==this.generation||!this.access)return;this.status=this.attempts?'reconnecting':'connecting';this.emit('status',this.status);
  try {const ticket=await this.api<{ticket:string;protocol:number}>('/api/ws-ticket',{});if(ticket.protocol!==PROTOCOL_VERSION)throw Error('Server protocol version mismatch.');if(generation!==this.generation)return;
   const wsURL=new URL('/socket',this.endpoint);wsURL.protocol=wsURL.protocol==='https:'?'wss:':'ws:';const ws=new WebSocket(wsURL,['codeverse',ticket.ticket]);this.socket=ws;
   ws.onopen=()=>{if(generation!==this.generation){ws.close();return;}this.attempts=0;this.status='connected';this.emit('status',this.status);};
   ws.onmessage=event=>{if(generation!==this.generation)return;const message=JSON.parse(event.data) as {type:string;payload:unknown};this.receive(message.type,message.payload);};
   ws.onclose=event=>{if(generation!==this.generation)return;if(event.code===4001||event.code===4002){this.disconnect();return;}this.retry(generation);};ws.onerror=()=>ws.close();
  }catch(e){this.emit('error',{message:e instanceof Error?e.message:'Connection failed.'});this.retry(generation);}
 }
 private retry(generation:number){if(generation!==this.generation)return;this.status='reconnecting';this.emit('status',this.status);if(++this.attempts>8){this.status='offline';this.emit('status',this.status);return;}setTimeout(()=>void this.open(generation),Math.min(8000,400*2**(this.attempts-1))+Math.random()*150);}
 private receive(type:string,payload:unknown){
  if(type==='roomJoined'){this.room=payload as RoomInfo;this.body=null;this.pending=[];this.sequence=0;this.sentSequence=0;this.accumulator=0;this.jumpPending=false;this.slidePending=false;this.frames=[];}
  if(type==='leftRoom')this.clearRoom();
  if(type==='snapshot'){const s=payload as RoomSnapshot,self=s.players.find(p=>p.id===this.userId);if(!self)return;this.snapshot=s;this.room=s.room;this.frames.push({at:performance.now(),snapshot:s});if(this.frames.length>5)this.frames.shift();
   if(!this.body){this.sequence=self.ack;this.sentSequence=self.ack;}this.pending=this.pending.filter(c=>c.seq>self.ack);const controls=this.pending.map(c=>({...c,input:{...c.input,boost:s.self.combat.speedUntil>s.time}}));this.body=reconcile(self.body,controls,s.room.world,s.time,s.self.liftUnlocked,!!s.arena,s.room.mode==='adventure'?{mission:s.adventure?.mission,routeOpen:s.adventure?.routeOpen??false}:undefined,s.championship?.mode==='coding'?{routeOpen:s.championship.routeOpen}:undefined,nexusRoom(s.room));
  }
  if(type==='welcome')this.userId=(payload as {userId:string}).userId;
  if(type==='pong')this.latency=Math.round((Date.now()-Number((payload as {at:number}).at))/2);
  this.emit(type,payload);
 }
 userId='';
 send(type:string,payload:Record<string,unknown>={}){if(this.socket?.readyState!==WebSocket.OPEN)return false;this.socket.send(JSON.stringify({type,payload}));return true;}
 predict(delta:number,control:MoveInput){if(!this.snapshot||!this.body||this.status!=='connected')return this.body;this.accumulator+=Math.min(delta,.1);this.jumpPending ||= control.jump;this.slidePending ||= !!control.slide;const walls=nexusRoom(this.snapshot.room)?NEXUS_WALLS:this.snapshot.arena?arenaWalls():this.snapshot.championship?.mode==='coding'?championshipColliders(this.snapshot.championship.routeOpen):this.snapshot.room.mode==='adventure'?adventureColliders(this.snapshot.room.world,{mission:this.snapshot.adventure?.mission,routeOpen:this.snapshot.adventure?.routeOpen??false}):worldColliders(this.snapshot.room.world,['primary','array','linked'],true);
  while(this.accumulator>=1/60){this.accumulator-=1/60;const alive=this.snapshot.self.combat.status==='alive'&&(!this.snapshot.arena||this.snapshot.arena.phase==='active'||this.snapshot.arena.phase==='final'),input={...control,x:alive?control.x:0,z:alive?control.z:0,jump:alive&&this.jumpPending,slide:alive&&this.slidePending,boost:this.snapshot.self.combat.speedUntil>this.snapshot.time};this.jumpPending=false;this.slidePending=false;
   this.body=stepBody(this.body,input,1/60,walls,(x,z)=>this.snapshot!.arena||nexusRoom(this.snapshot!.room)?0:this.snapshot!.room.mode==='adventure'?adventureSurface(this.snapshot!.room.world,x,z,this.body!.position[1],{mission:this.snapshot!.adventure?.mission,routeOpen:this.snapshot!.adventure?.routeOpen??false}):walkableHeight(this.snapshot!.room.world,x,z,this.snapshot!.time+this.pending.length/60,this.body!.position[1],this.snapshot!.self.liftUnlocked));if(this.snapshot.self.combat.owned.length)this.body.heading=input.yaw+Math.PI;
   this.pending.push({seq:++this.sequence,input});if(this.pending.length>30){this.body=structuredClone(this.snapshot.players.find(p=>p.id===this.userId)!.body);this.pending=[];this.status='reconnecting';this.emit('status',this.status);this.socket?.close(4000,'Movement resync');this.emit('error',{message:'Network is catching up. Reconnecting to resynchronize movement.'});break;}
  }
  this.sendClock+=delta;if(this.sendClock>=.05){this.sendClock=0;const unsent=this.pending.filter(c=>c.seq>this.sentSequence).slice(0,6);if(unsent.length&&this.send('inputs',{batch:unsent})){this.sentSequence=unsent.at(-1)!.seq;}}
  return this.body;
 }
 serverTime(){const frame=this.frames.at(-1);return frame?frame.snapshot.time+Math.min(.25,(performance.now()-frame.at)/1000):0;}
 remote(id:string):NetworkPlayer|undefined{if(!this.frames.length)return undefined;const target=performance.now()-100;let a=this.frames[0],b=this.frames.at(-1)!;for(let i=1;i<this.frames.length;i++)if(this.frames[i].at>=target){a=this.frames[i-1];b=this.frames[i];break;}const pa=a.snapshot.players.find(p=>p.id===id),pb=b.snapshot.players.find(p=>p.id===id);if(!pb)return pa;if(!pa)return pb;return interpolatePlayer(pa,pb,b.at>a.at?(target-a.at)/(b.at-a.at):1);}
 fire(direction:number[]){const t=performance.now();if(t<this.nextFire)return;this.nextFire=t+100;this.send('fire',{direction});}
 private clearRoom(){this.room=null;this.snapshot=null;this.body=null;this.pending=[];this.frames=[];this.sequence=0;this.sentSequence=0;this.accumulator=0;this.sendClock=0;this.jumpPending=false;this.slidePending=false;}
 async leave(){if(this.room)await this.api('/api/rooms/leave',{});this.clearRoom();this.emit('leftRoom',{});}
 disconnect(){this.generation++;this.access='';this.previewKey='';this.socket?.close(1000,'Signed out');this.socket=null;this.status='signed-out';this.clearRoom();this.userId='';this.emit('leftRoom',{});this.emit('status',this.status);}
}
export const realtime=new RealtimeClient();
