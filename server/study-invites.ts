import {randomUUID} from 'node:crypto';
import type {RoomInfo} from '../src/network/protocol';
import {requireCondition,uuid,type SQL} from './db';
import {blocked,friends} from './social';

interface Invitation {id:string;from:string;to:string;room:string;expiresAt:number}
export class StudyInvites {
  private pending=new Map<string,Invitation>();
  constructor(private db:SQL,private findRoom:(id:string)=>RoomInfo|undefined,private now:()=>number){}
  private prune(){
    for(const [id,invite] of this.pending){
      const room=this.findRoom(invite.room);
      if(invite.expiresAt<=this.now()||room?.owner!==invite.from)this.pending.delete(id);
    }
  }
  async create(from:string,to:unknown,room:RoomInfo|undefined){
    requireCondition(uuid(to)&&to!==from,'Choose an accepted friend.');
    requireCondition(room?.activity==='study'&&room.owner===from,'Only the current study-room host can invite friends.',403);
    requireCondition(await friends(this.db,from,to)&&!await blocked(this.db,from,to),'Study invitations require an accepted friend.',403);
    this.prune();
    const current=[...this.pending.values()].find(i=>i.room===room.id&&i.to===to);
    if(current)return current;
    requireCondition([...this.pending.values()].filter(i=>i.room===room.id).length<12,'The room has too many pending invitations.',429);
    const invite={id:randomUUID(),from,to,room:room.id,expiresAt:this.now()+5*60_000};
    this.pending.set(invite.id,invite);
    return invite;
  }
  async list(to:string){
    this.prune();
    const result=[];
    for(const invite of this.pending.values()){
      if(invite.to!==to||!await friends(this.db,invite.from,to)||await blocked(this.db,invite.from,to))continue;
      const room=this.findRoom(invite.room);
      if(room?.owner===invite.from)result.push({id:invite.id,room:room.name,world:room.world,topic:room.topic,expiresAt:invite.expiresAt});
    }
    return result;
  }
  async accept(to:string,id:unknown,join:(room:RoomInfo)=>Promise<void>){
    this.prune();
    const invite=uuid(id)?this.pending.get(id):undefined;
    requireCondition(invite?.to===to,'Study invitation is unavailable.',404);
    const room=this.findRoom(invite.room);
    requireCondition(room?.owner===invite.from&&await friends(this.db,invite.from,to)&&!await blocked(this.db,invite.from,to),'Study invitation is no longer authorized.',403);
    await join(room);
    this.pending.delete(invite.id);
  }
}
