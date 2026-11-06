import {championshipColliders} from '../../src/game/championships/map';
import {RoomSimulation} from '../simulation';
import {createCombat} from '../../src/game/combat/engine';
import {requireCondition} from '../db';
import type {ChampionshipSnapshot} from '../../src/game/championships/protocol';
import type {Profile} from '../auth';
import type {MissionId} from '../../src/game/world';
import type {TopicId} from '../../src/game/universe/worlds';
export class ChampionshipRoom extends RoomSimulation {
 allowed=new Set<string>();
 view:((id:string)=>ChampionshipSnapshot)|null=null;
 override colliders(){const id=this.allowed.values().next().value;return championshipColliders(id&&this.view?this.view(id).routeOpen:false);}
 constructor(...args:ConstructorParameters<typeof RoomSimulation>){super(...args);this.encounter.enemies=[];}
 override async add(profile:Profile){requireCondition(this.allowed.has(profile.id),'Only the frozen tournament roster may enter.',403);const existing=this.players.has(profile.id),p=await super.add(profile);if(!existing){const fresh=createCombat('easy','dbms');fresh.enemies=this.encounter.enemies;fresh.projectiles=this.encounter.projectiles;p.combat=fresh;for(const k of Object.keys(p.inventory))p.inventory[k as keyof typeof p.inventory]=0;p.solved=[];p.puzzles={};p.collected=[];}return p;}
 override async persist(_id:string){/* Competitive equipment never overwrites account inventory. */}
 override async action(id:string,type:string,value:Record<string,unknown>){requireCondition(['ready','emote'].includes(type),'Coding Arena uses its own validated tournament terminals.');return super.action(id,type,value);}
 override async learnDBMS(_id:string,_topic:MissionId,_answer:unknown):Promise<never>{throw Error('Practice answers are locked in a championship.');}
 override async learnPuzzle(_id:string,_topic:TopicId,_command:string):Promise<never>{throw Error('Practice answers are locked in a championship.');}
 override snapshot(id:string){return {...super.snapshot(id),championship:this.view?.(id)};}
}

import {ArenaSimulation} from '../arena/simulation';
export class ChampionshipSurvivalRoom extends ArenaSimulation {
 view:((id:string)=>ChampionshipSnapshot)|null=null;
 override snapshot(id:string){return {...super.snapshot(id),championship:this.view?.(id)};}
 private managedStart=false;
 startManaged(){this.managedStart=true;try{super.start(this.info.owner);}finally{this.managedStart=false;}}
 override start(id:string){requireCondition(this.managedStart,'Championship starts only after its scheduled ready check.',403);super.start(id);}
}
