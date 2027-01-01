import type {ItemKind,MissionId} from '../game/world';
import type {TopicId} from '../game/universe/worlds';
/** Narrow boundary keeps the offline store independent of sockets and React networking UI. */
export const onlineBridge:{isActive:()=>boolean;needsContribution:(id:MissionId)=>boolean;action:(type:string,payload?:Record<string,unknown>)=>void;learn:(id:MissionId,answer:number)=>void;puzzle:(id:TopicId,command:string)=>void;interact:()=>boolean;leave:()=>void}={isActive:()=>false,needsContribution:()=>false,action:()=>{},learn:()=>{},puzzle:()=>{},interact:()=>false,leave:()=>{}};
export const onlineItem=(kind:ItemKind)=>onlineBridge.action('item',{kind});
