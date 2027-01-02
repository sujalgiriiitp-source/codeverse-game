import type {RoomInfo} from '../network/protocol';
import type {Collider,V3} from './world';
import {distanceXZ} from './world';
import type {WorldId} from './universe/worlds';

export const NEXUS_NAME = 'Nexus Social Hub';
export const NEXUS_CORE_SIGN: V3 = [0,3.2,2.06];
export const NEXUS_SPAWN: V3 = [0,0,12];
export const NEXUS_PORTALS: {world:WorldId;label:string;position:V3;color:string}[] = [
  {world:'dbms',label:'DBMS · SQL & Data',position:[-12,0,-10],color:'#8cffcb'},
  {world:'dsa',label:'DSA · Algorithms',position:[0,0,-10],color:'#9bbdff'},
  {world:'os',label:'OS · Systems',position:[12,0,-10],color:'#ffa4de'},
];

export const NEXUS_WALLS: Collider[] = [
  {id:'west',x:-19,z:0,w:1,d:34,h:3},
  {id:'east',x:19,z:0,w:1,d:34,h:3},
  {id:'north',x:0,z:-17,w:39,d:1,h:3},
  {id:'south',x:0,z:17,w:39,d:1,h:3},
  {id:'nex-core',x:0,z:0,w:4,d:4,h:3},
];

export const nexusRoom = (room:RoomInfo|null|undefined) => room?.activity==='nexus';
export const nexusPortal = (position:V3) => NEXUS_PORTALS.find(portal=>distanceXZ(position,portal.position)<3.5);
export function privateRoomVoice(room:RoomInfo|null|undefined) {
  return !!room&&room.privacy!=='public'&&!nexusRoom(room)&&
    ['learning','practice','coop','adventure','combat'].includes(room.mode);
}
