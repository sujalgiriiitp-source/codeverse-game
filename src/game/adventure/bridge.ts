import type {CombatState} from '../combat/types';
import type {Collider} from '../world';
/** Isolates the legacy store from the adventure/network/UI implementation. */
export const adventureBridge:{active:()=>boolean;interact:()=>boolean;save:()=>void;leave:()=>void;recover:()=>void;tick:(c:CombatState,dt:number)=>void;walls:()=>Collider[]|null;surface:(x:number,z:number,height:number)=>number|null}={active:()=>false,interact:()=>false,save:()=>{},leave:()=>{},recover:()=>{},tick:()=>{},walls:()=>null,surface:()=>null};
