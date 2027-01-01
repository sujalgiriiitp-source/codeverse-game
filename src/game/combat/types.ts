import type {MissionId,V3} from '../world';
export type Difficulty='easy'|'medium'|'hard';
export type WeaponId='blaster'|'plasma'|'logic';
export type EnemyState='patrol'|'chase'|'attack'|'cover'|'retreat'|'disabled'|'dead';
export type OperationId='defender'|'assault'|'escape';
export type LifeState='alive'|'knocked'|'dead';
export interface Enemy {
  boss?:'guardian'|'sentinel'|'titan';shielded?:boolean;phase?:number;telegraph?:{position:V3;at:number;radius:number};
  id:string;archetype?:string;operation:OperationId;active:boolean;state:EnemyState;position:V3;home:V3;
  health:number;maxHealth:number;heading:number;nextThink:number;nextShot:number;
  disabledUntil:number;hurtAt:number;lastSeen:number;target:V3;path:V3[];pathAt:number;
  patrolIndex:number;coverUntil:number;
}
export interface Projectile {
  active:boolean;owner:string;weapon:WeaponId|'enemy';position:V3;velocity:V3;
  damage:number;life:number;radius:number;
}
export interface Impact {active:boolean;position:V3;until:number;color:string;size:number}
export interface CombatPlayer {
  handling?:number;
  position:V3;health:number;shield:number;status:LifeState;energy:number;weapon:WeaponId;
  owned:WeaponId[];magazine:number;reserve:number;reloadUntil:number;nextShot:number;
  shotAt:number;hurtAt:number;pickupAt:number;knockedAt:number;knockUntil:number;
  reviving:boolean;reviveAt:number;revivedAt:number;invulnerableUntil:number;
  speedUntil:number;logicUntil:number;shieldReadyAt:number;empReadyAt:number;empAt:number;
  deaths:number;respawns:number;
}
export interface Operation {id:OperationId;status:'locked'|'ready'|'active'|'complete'|'failed';hold:number;rewarded:boolean}
export interface CombatEvent {id:number;type:'blaster'|'plasma'|'logic'|'emp'|'hurt'|'knock'|'success'|'notice';message?:string}
export interface CombatState {
  adventure?:boolean;arena?:'dbms'|'dsa'|'os';shieldUnlocked?:boolean;empUnlocked?:boolean;precision?:boolean;
  time:number;difficulty:Difficulty;player:CombatPlayer;enemies:Enemy[];projectiles:Projectile[];
  impacts:Impact[];operations:Operation[];solved:MissionId[];collected:number;indexBoostActivated:boolean;
  terminalHealth:number;checkpoint:V3;eventId:number;events:CombatEvent[];kills:number;victoryAt:number;
  droppedShots:number;revisionAt:number;
}
