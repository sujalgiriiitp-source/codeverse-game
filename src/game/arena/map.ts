import type {Collider,ItemKind,V3} from '../world';
export const ARENA_CENTER:V3=[0,0,-5];
export const ARENA_WALLS:Collider[]=[
 ...[-18,18].flatMap(x=>[7,-19].flatMap((z,i)=>[
  {id:'building-'+x+'-'+i+'-back',x,z:z-3,w:9,d:.6,h:4},
  {id:'building-'+x+'-'+i+'-left',x:x-4.5,z,w:.6,d:6,h:4},
  {id:'building-'+x+'-'+i+'-right',x:x+4.5,z,w:.6,d:6,h:4},
  {id:'building-'+x+'-'+i+'-entry-a',x:x-3,z:z+3,w:3,d:.6,h:4},
  {id:'building-'+x+'-'+i+'-entry-b',x:x+3,z:z+3,w:3,d:.6,h:4}
 ])),
 ...[-7,7].flatMap(x=>[12,-4,-24].map((z,i)=>({id:'cover-'+x+'-'+i,x,z,w:2,d:2,h:1.5})))
];
export const ARENA_SPAWNS:V3[]=[[-21,0,18],[21,0,-28],[21,0,18],[-21,0,-28]];
export type ArenaTopic='dbms'|'dsa'|'os';
export const ARENA_TERMINALS:{id:string;name:string;topic:ArenaTopic;position:V3;color:string}[]=[
 {id:'key',name:'Primary Key Facility',topic:'dbms',position:[-18,0,7],color:'#d7ff7f'},
 {id:'join',name:'JOIN Tower',topic:'dbms',position:[-12,0,0],color:'#d7ff7f'},
 {id:'index',name:'Index Exchange',topic:'dbms',position:[-20,0,-4],color:'#d7ff7f'},
 {id:'array',name:'Array Valley',topic:'dsa',position:[18,0,7],color:'#6effc6'},
 {id:'sort',name:'Sorting Arena',topic:'dsa',position:[12,0,0],color:'#6effc6'},
 {id:'bfs',name:'Graph Maze',topic:'dsa',position:[20,0,-4],color:'#6effc6'},
 {id:'stack',name:'Stack Relay',topic:'dsa',position:[12,0,16],color:'#6effc6'},
 {id:'search',name:'Binary Search Path',topic:'dsa',position:[0,0,15],color:'#6effc6'},
 {id:'rr',name:'Scheduling Terminal',topic:'os',position:[-18,0,-19],color:'#b7a3ff'},
 {id:'paging',name:'Memory Lab',topic:'os',position:[18,0,-19],color:'#b7a3ff'},
 {id:'deadlock',name:'Deadlock Chamber',topic:'os',position:[-12,0,-26],color:'#b7a3ff'},
 {id:'mutex',name:'Synchronization Core',topic:'os',position:[0,0,-5],color:'#b7a3ff'}
];
export interface ArenaLoot {id:string;kind:ItemKind;position:V3;claimedBy?:string}
export const ARENA_LOOT:ArenaLoot[]=ARENA_SPAWNS.flatMap<ArenaLoot>((s,i)=>[
 {id:'arena-blaster-'+i,kind:'blaster' as const,position:[s[0]+1,0,s[2]] as V3},
 {id:'arena-shield-'+i,kind:'shield' as const,position:[s[0]+1,0,s[2]-1] as V3},
 {id:'arena-revive-'+i,kind:'revive' as const,position:[s[0]+1,0,s[2]-2] as V3}
]).concat(ARENA_TERMINALS.flatMap((t,i)=>[
 {id:'arena-cache-'+i,kind:(['ammo','health','boost','plasma','hint','logicBoost'] as ItemKind[])[i%6],position:[t.position[0]+1.5,0,t.position[2]+1] as V3}
]));
export const arenaWalls=()=>ARENA_WALLS;
export const arenaSurface=()=>0;
