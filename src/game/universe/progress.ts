import {SITES,type Ability,type TopicId,type WorldId} from './worlds';
import {applyPuzzleAction,createPuzzle,type PuzzleState} from './puzzles';
import type {ItemKind,V3} from '../world';
import type {WeaponId} from '../combat/types';
export const UNIVERSE_SAVE_KEY='codeverse-universe-v3';
export interface Gear {inventory:Record<ItemKind,number>;owned:WeaponId[];energy:number;magazine:number;reserve:number;shield:number}
export interface WorldSnapshot {collected:string[];position:V3;health:number;killed:string[]}
export interface LearningEntry {id:string;world:WorldId;concept:string;recap:string;at:number;xp:number}
export interface Universe {
 version:3;selected:WorldId;actions:Partial<Record<TopicId,string[]>>;puzzles:Partial<Record<TopicId,PuzzleState>>;
 abilities:Ability[];ledger:string[];history:LearningEntry[];snapshots:Partial<Record<WorldId,WorldSnapshot>>;gear:Gear|null;
}
export const newUniverse=():Universe=>({version:3,selected:'dbms',actions:{},puzzles:{},abilities:[],ledger:[],history:[],snapshots:{},gear:null});
export function topicReward(id:TopicId):{ability?:Ability;item?:ItemKind;amount?:number}{return {
 array:{item:'ammo'},linked:{item:'boost'},stack:{ability:'shield'},queue:{item:'health'},binary:{ability:'precision'},sorting:{ability:'logic'},tree:{item:'shield'},graph:{ability:'navigation'},
 process:{item:'health'},scheduling:{item:'boost'},memory:{item:'shield'},deadlock:{ability:'emp'},threads:{item:'revive'},virtual:{item:'ammo'},files:{ability:'navigation'},
 }[id] as {ability?:Ability;item?:ItemKind;amount?:number};}
export function completedTopics(u:Universe){return SITES.filter(s=>u.puzzles[s.id]?.done).map(s=>s.id);}
export function universeXP(u:Universe){return u.history.reduce((n,h)=>n+h.xp,0);}
export function badges(u:Universe){const complete=completedTopics(u),out:string[]=[];if(complete.length)out.push('First Connection');if(SITES.filter(s=>s.world==='dsa').every(s=>complete.includes(s.id)))out.push('Algorithm Pathfinder');if(SITES.filter(s=>s.world==='os').every(s=>complete.includes(s.id)))out.push('Station Architect');if(out.length===3)out.push('Universe Explorer');return out;}
export function recordLearning(u:Universe,id:string,world:WorldId,concept:string,recap:string,xp:number):Universe {
 if(u.ledger.includes(id))return u;return {...u,ledger:[...u.ledger,id],history:[...u.history,{id,world,concept,recap,at:Date.now(),xp}].slice(-500)};
}
export function parseUniverse(raw:string|null):Universe {
 const u=newUniverse();if(!raw)return u;
 try {const s=JSON.parse(raw);if(!s||s.version!==3)return u;
  if(['dbms','dsa','os'].includes(s.selected))u.selected=s.selected;
  for(const site of SITES){const actions=s.actions?.[site.id];if(!Array.isArray(actions))continue;let p=createPuzzle(site.id);const safe:string[]=[];
   for(const a of actions.slice(0,1600)){if(typeof a!=='string'||a.length>80)continue;p=applyPuzzleAction(p,a);safe.push(a);}u.actions[site.id]=safe;u.puzzles[site.id]=p;
   if(p.done){const reward=topicReward(site.id);if(reward.ability&&!u.abilities.includes(reward.ability))u.abilities.push(reward.ability);}
  }
  const clamp=(v:unknown,max:number,defaultValue=0)=>typeof v==='number'&&Number.isFinite(v)?Math.max(0,Math.min(max,v)):defaultValue;
  if(s.gear?.inventory&&Array.isArray(s.gear.owned)){
   const inventory={} as Record<ItemKind,number>;for(const k of ['shield','health','boost','hint','blaster','plasma','ammo','logicBoost','revive'] as ItemKind[])inventory[k]=Math.floor(clamp(s.gear.inventory[k],99));
   u.gear={inventory,owned:[...new Set(s.gear.owned.filter((w:unknown)=>w==='blaster'||w==='plasma'||w==='logic'))] as WeaponId[],energy:clamp(s.gear.energy,100),magazine:Math.floor(clamp(s.gear.magazine,12)),reserve:Math.floor(clamp(s.gear.reserve,240)),shield:clamp(s.gear.shield,50)};
  }
  for(const world of ['dbms','dsa','os'] as WorldId[]){const v=s.snapshots?.[world];if(!v||!Array.isArray(v.position)||v.position.length!==3||!v.position.every((n:unknown)=>typeof n==='number'&&Number.isFinite(n)))continue;
   u.snapshots[world]={position:[Math.max(-26,Math.min(26,v.position[0])),0,Math.max(-32,Math.min(22,v.position[2]))],health:clamp(v.health,100,100),collected:Array.isArray(v.collected)?v.collected.filter((x:unknown)=>typeof x==='string').slice(0,100):[],killed:Array.isArray(v.killed)?v.killed.filter((x:unknown)=>typeof x==='string').slice(0,30):[]};
  }
  if(Array.isArray(s.history))for(const e of s.history.slice(-500)){
   if(!e||typeof e.id!=='string'||typeof e.recap!=='string'||typeof e.concept!=='string'||!['dbms','dsa','os'].includes(e.world)||u.ledger.includes(e.id))continue;
   const topic=SITES.find(x=>`topic:${x.id}`===e.id);if(topic&&!u.puzzles[topic.id]?.done)continue;
   if(!topic&&!/^dbms:(primary|join|index|normalization|defender|assault|escape)$/.test(e.id)&&!/^loot:/.test(e.id))continue;
   const xp=topic?300:e.id.startsWith('loot:')?10:['dbms:defender','dbms:assault','dbms:escape'].includes(e.id)?600:250;
   u.ledger.push(e.id);u.history.push({id:e.id,world:e.world,concept:e.concept.slice(0,120),recap:e.recap.slice(0,900),at:clamp(e.at,Number.MAX_SAFE_INTEGER),xp});
  }
  // Reconstruct missing topic ledger entries from verified action history.
  for(const site of SITES)if(u.puzzles[site.id]?.done&&!u.ledger.includes(`topic:${site.id}`)){u.ledger.push(`topic:${site.id}`);u.history.push({id:`topic:${site.id}`,world:site.world,concept:site.name,recap:site.recap,at:0,xp:300});}
  if(u.history.some(e=>e.id==='dbms:primary')&&!u.abilities.includes('shield'))u.abilities.push('shield');
  if(u.history.some(e=>e.id==='dbms:join')&&!u.abilities.includes('logic'))u.abilities.push('logic');
  return u;
 }catch{return newUniverse();}
}
