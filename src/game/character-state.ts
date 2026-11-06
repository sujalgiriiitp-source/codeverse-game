import type {Body} from './physics';
import type {CombatPlayer} from './combat/types';
export type CharacterState='idle'|'walk'|'sprint'|'strafe'|'jump'|'land'|'crouch'|'slide'|'aim'|'shoot'|'reload'|'switch'|'hurt'|'knocked'|'recover'|'pickup'|'interact'|'victory';
export interface CharacterPose {state:CharacterState;lean:number;roll:number;lower:number;rightArm:number;leftArm:number;knee:number;speed:number}
/** One priority selector plus damped additive poses, over the licensed locomotion clip. */
export class CharacterMachine {
 state:CharacterState='idle';private grounded=true;private landedUntil=0;private lastWeapon='';private switchedUntil=0;
 pose:CharacterPose={state:'idle',lean:0,roll:0,lower:0,rightArm:0,leftArm:0,knee:0,speed:0};
 update(body:Body|undefined,p:CombatPlayer,time:number,dt:number,options:{aim?:boolean;interacting?:boolean;victory?:boolean;reducedMotion?:boolean}={}){
  if(body?.grounded&&!this.grounded)this.landedUntil=time+.22;this.grounded=body?.grounded??true;
  if(this.lastWeapon&&this.lastWeapon!==p.weapon)this.switchedUntil=time+.35;this.lastWeapon=p.weapon;
  const heading=body?.heading??0,strafe=body?.moving&&Math.abs(Math.sin(heading))>.6;
  this.state=p.status!=='alive'?'knocked':options.victory?'victory':time-p.revivedAt<.8?'recover':time-p.hurtAt<.24?'hurt':time-p.pickupAt<.6?'pickup':p.reloadUntil>time?'reload':time-p.shotAt<.16?'shoot':this.switchedUntil>time?'switch':body?.sliding?'slide':body&&!body.grounded?'jump':time<this.landedUntil?'land':options.interacting?'interact':body?.crouched?'crouch':options.aim?'aim':body?.running?'sprint':body?.moving?(strafe?'strafe':'walk'):'idle';
  const target={lean:0,roll:0,lower:0,rightArm:.3,leftArm:-.35,knee:0,speed:body?.moving?(body.running?1.9:1.1):0};
  if(this.state==='crouch'){target.lower=.48;target.lean=.2;target.knee=.7;target.speed=.65;}
  if(this.state==='slide'){target.lower=.65;target.lean=-.55;target.knee=1;target.speed=0;}
  if(this.state==='jump'){target.knee=.3;target.rightArm=-.25;target.leftArm=.25;target.speed=0;}
  if(this.state==='land'){target.lower=.18;target.knee=.3;}
  if(this.state==='reload'){target.rightArm=-.8;target.leftArm=.75;target.lean=.08;}
  if(this.state==='switch'){target.rightArm=.9;target.leftArm=-.9;}
  if(this.state==='aim'||this.state==='shoot'){target.rightArm=.5;target.leftArm=-.5;target.lean=this.state==='shoot'?-.08:0;}
  if(this.state==='pickup'||this.state==='interact'){target.lean=.35;target.rightArm=-.5;target.knee=.2;}
  if(this.state==='hurt')target.lean=.13;
  if(this.state==='knocked'){target.roll=-1.25;target.lower=.1;target.knee=.5;target.speed=0;}
  if(this.state==='recover'){target.lean=.3;target.knee=.35;}
  if(this.state==='victory'){target.rightArm=-1.8;target.leftArm=1.8;target.lower=options.reducedMotion?0:-Math.abs(Math.sin(time*4))*.08;target.speed=0;}
  const blend=1-Math.exp(-Math.min(.1,Math.max(0,dt))*16);for(const key of Object.keys(target) as (keyof typeof target)[])this.pose[key]+=(target[key]-this.pose[key])*blend;this.pose.state=this.state;return this.pose;
 }
}
