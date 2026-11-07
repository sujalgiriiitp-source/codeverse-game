import {championshipColliders} from '../game/championships/map';
import {adventureColliders,adventureSurface,type AdventureGeometry} from '../game/adventure/geometry';
import {stepBody,type Body} from '../game/physics';
import {walkableHeight} from '../game/universe/surfaces';
import {worldColliders,type WorldId} from '../game/universe/worlds';
import type {InputCommand,NetworkPlayer} from './protocol';
import {arenaWalls} from '../game/arena/map';
import {NEXUS_WALLS} from '../game/nexus';
export function reconcile(server:Body,pending:InputCommand[],world:WorldId,time=0,liftUnlocked=false,arena=false,adventure?:AdventureGeometry,championship?:{routeOpen:boolean},nexus=false){let body=structuredClone(server);const walls=nexus?NEXUS_WALLS:arena?arenaWalls():championship?championshipColliders(championship.routeOpen):adventure?adventureColliders(world,adventure):worldColliders(world,['primary','array','linked'],true);for(const c of pending){time+=1/60;body=stepBody(body,c.input,1/60,walls,(x,z)=>arena||nexus?0:adventure?adventureSurface(world,x,z,body.position[1],adventure):walkableHeight(world,x,z,time,body.position[1],liftUnlocked));}return body;}
export function interpolatePlayer(a:NetworkPlayer,b:NetworkPlayer,t:number):NetworkPlayer {const f=Math.max(0,Math.min(1,t)),delta=b.body.position.map((v,i)=>v-a.body.position[i]);if(Math.hypot(...delta)>8)return b;let angle=b.body.heading-a.body.heading;angle=Math.atan2(Math.sin(angle),Math.cos(angle));return {...b,body:{...b.body,position:a.body.position.map((v,i)=>v+delta[i]*f) as Body['position'],heading:a.body.heading+angle*f}};}
