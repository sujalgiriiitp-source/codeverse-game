import {worldColliders,type WorldId} from '../universe/worlds';
import {terrainHeight} from '../universe/surfaces';
import type {Collider,V3} from '../world';
import {adventureMission} from './catalog';
export interface AdventureGeometry {mission?:string;routeOpen:boolean}
// Mesh dimensions shared by rendering and foot contact. Player collision
// continues to use the continuous navigation surfaces below.
export const TOWER_RAMP = {
  center: [14.25,1.48,-23] as V3,
  size: [2.5,.15,Math.sqrt(45)] as V3,
  pitch: Math.atan(.5),
};
export const TOWER_FLOOR = {id:'adv-tower-upper-floor',x:18.4,z:-26.2,w:6.2,d:4.4,h:.15,minY:2.8,walkSurface:true};
const array = adventureMission('array-rescue')!;
export const ARRAY_BRIDGE = {
  center: [array.core[0],array.core[1]+.12,(array.terminal[2]+array.core[2])/2] as V3,
  size: [4,.24,4.3] as V3,
};
export const TOWER_WALLS:Collider[]=[
 {id:'adv-tower-upper-shell',x:17,z:-24,w:9,d:9,h:16,minY:6},
 {id:'adv-tower-west',x:12.5,z:-24,w:.3,d:9,h:6,minY:0},
 {id:'adv-tower-east',x:21.5,z:-24,w:.3,d:9,h:6,minY:0},
 {id:'adv-tower-back',x:17,z:-28.5,w:9,d:.3,h:6,minY:0},
 {id:'adv-tower-front-west',x:14,z:-19.5,w:3,d:.3,h:6,minY:0},
 {id:'adv-tower-front-east',x:20,z:-19.5,w:3,d:.3,h:6,minY:0},
 TOWER_FLOOR,
];
export function routeWall(mission:string):Collider|undefined{const m=adventureMission(mission);if(!m)return;
 return {id:'adv-route-'+mission,x:m.core[0],z:(m.terminal[2]+m.core[2])/2,w:mission==='database-breach'?8.5:mission==='join-infiltration'?6:6,d:.28,h:2.8,minY:m.core[1]};
}
export function adventureColliders(world:WorldId,g:AdventureGeometry={routeOpen:false}){
 const base=worldColliders(world,['primary','array','linked'],true).filter(c=>c.id!=='join-tower');
 if(world==='dbms')base.push(...TOWER_WALLS);
 if(g.mission&&!g.routeOpen){const door=routeWall(g.mission);if(door)base.push(door);}
 return base;
}
export function adventureSurface(world:WorldId,x:number,z:number,currentHeight:number,g?:AdventureGeometry){
 if(world==='dsa'&&g?.mission==='array-rescue'&&g.routeOpen&&x>=-15&&x<=-11&&z>=6&&z<=10.2)return .24;
 if(world==='dbms'){
  if(x>=13&&x<=15.5&&z<=-20&&z>=-26)return (-z-20)/2;
  if(x>=15.3&&x<=21.35&&z<=-24&&z>=-28.35&&currentHeight>=2.55)return 3;
 }
 return terrainHeight(world,x,z);
}
export const spatialDistance=(a:V3,b:V3)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
export function mechanismNodePosition(position:V3,index:number,count:number):V3{return [position[0]+(index%5-(Math.min(5,count)-1)/2)*1.15,position[1],position[2]+2+Math.floor(index/5)*1.25];}

export const recordPosition=(terminal:V3,table:string):V3=>[terminal[0]+(table==='students'?-1.4:1.4),terminal[1],terminal[2]+.3];
