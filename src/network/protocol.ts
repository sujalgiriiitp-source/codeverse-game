import type {Plan} from '../game/lobby/drop';
import type {ChampionshipSnapshot} from '../game/championships/protocol';
import type {AdventureView} from '../game/adventure/runtime';
import type {Body,MoveInput} from '../game/physics';
import type {CombatPlayer,Enemy,Projectile} from '../game/combat/types';
import type {ItemKind,V3} from '../game/world';
import type {WorldId} from '../game/universe/worlds';
import type {ArenaSnapshot} from '../game/arena/protocol';
export const PROTOCOL_VERSION=1;
export const AVATARS=['explorer','jade','violet'] as const;
export type AvatarId=typeof AVATARS[number];
export interface PublicProfile {id:string;username:string;avatar:AvatarId;xp:number;level:number;online?:boolean}
export interface InputCommand {seq:number;input:MoveInput}
export interface NetworkPlayer {id:string;username:string;avatar:AvatarId;body:Body;health:number;shield:number;status:CombatPlayer['status'];weapon:string;armed?:boolean;pose?:Pick<CombatPlayer,'shotAt'|'hurtAt'|'pickupAt'|'reloadUntil'|'revivedAt'|'reviving'>;emote:string;ack:number;connected:boolean;ready:boolean;reviving:boolean;reviveAt:number;knockUntil:number}
export interface TeamTask {id:string;title:string;assignedTo:string;complete:boolean;contribution?:string}
export interface TeamMission {status:'waiting'|'active'|'complete';tasks:TeamTask[];kills:number;recap:string}
export interface RoomInfo {arrival?:{landmark:string;position:V3};id:string;name:string;world:WorldId;topic:string;mode:'learning'|'combat'|'coop'|'practice'|'arena'|'adventure'|'championship';privacy:'public'|'private'|'friends'|'squad';capacity:number;owner:string;status:string;count:number;inviteCode?:string;activity?:'nexus'|'study'}
export interface RoomSnapshot {type:'snapshot';room:RoomInfo;time:number;players:NetworkPlayer[];enemies:Enemy[];projectiles:Projectile[];mission:TeamMission;arena?:ArenaSnapshot;adventure?:AdventureView;championship?:ChampionshipSnapshot;self:{combat:CombatPlayer;inventory:Record<ItemKind,number>;collected:string[];solved:string[];ready:boolean;liftUnlocked:boolean;arenaAbilities?:{shield:boolean;emp:boolean;precision?:boolean}}}
export interface ChatEntry {id:string;userId:string;username:string;channel:'room'|'party';text:string;at:number}
export interface Ping {id:string;userId:string;position:V3;text:string;until:number}
export interface PartyInfo {plan?:Plan;invite?:{code:string;expires:number};id:string;leader:string;capacity:number;privacy:string;world?:WorldId;topic?:string;members:(PublicProfile&{ready:boolean;banner?:string})[]}
export const QUICK_COMMANDS=['Follow me!','Need help!','SQL challenge here!','Enemy nearby!',"Let’s practice!"] as const;
export const EMOTES=['wave','celebrate','ready'] as const;
export function validMove(value:unknown):value is MoveInput {if(!value||typeof value!=='object')return false;const v=value as Record<string,unknown>;if(v.pitch!==undefined && (typeof v.pitch!=='number'||!Number.isInteger(v.pitch)||v.pitch< -50||v.pitch>65))return false;
 return ['x','z','yaw'].every(k=>typeof v[k]==='number'&&Number.isFinite(v[k])&&Math.abs(v[k] as number)<=(k==='yaw'?10000:1))&&['crouch','slide','aim'].every(k=>v[k]===undefined||typeof v[k]==='boolean')&&typeof v.run==='boolean'&&typeof v.jump==='boolean';}
