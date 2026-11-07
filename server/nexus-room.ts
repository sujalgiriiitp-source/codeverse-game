import {NEXUS_SPAWN,NEXUS_WALLS} from '../src/game/nexus';
import type {Profile} from './auth';
import {requireCondition} from './db';
import {RoomSimulation} from './simulation';

export class NexusRoom extends RoomSimulation {
  async add(profile:Profile) {
    const returning=this.players.has(profile.id);
    const player=await super.add(profile);
    if(!returning){
      player.body.position=[NEXUS_SPAWN[0]+(this.players.size-1)*1.2,0,NEXUS_SPAWN[2]];
      player.combat.player.position=[...player.body.position];
      player.combat.player.owned=[];
    }
    return player;
  }
  colliders(){return NEXUS_WALLS;}
  surface(){return 0;}
  async persist(){/* The hub cannot modify equipment or award progression. */}
  async action(id:string,type:string,value:Record<string,unknown>){
    requireCondition(type==='emote','Only social actions are available in the Nexus.',403);
    return super.action(id,type,value);
  }
}
