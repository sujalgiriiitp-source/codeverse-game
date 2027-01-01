import {gait, WALK_SPEED} from './locomotion';
import type {Body} from './physics';
import type {CombatPlayer} from './combat/types';
export type CharacterState='idle'|'walk'|'sprint'|'strafe'|'vault'|'mantle'|'jump'|'land'|'crouch'|'slide'|'aim'|'shoot'|'reload'|'switch'|'hurt'|'knocked'|'recover'|'pickup'|'interact'|'victory';
export interface CharacterPose {state:CharacterState;lean:number;roll:number;lower:number;rightArm:number;leftArm:number;knee:number;speed:number;forward:number;backward:number;left:number;right:number}
/** One priority selector plus damped additive poses, over the licensed locomotion clip. */
export class CharacterMachine {
 state:CharacterState='idle';private grounded=true;private landing=0;private dismount=false;private lastWeapon='';private switchedUntil=0;
 pose:CharacterPose={state:'idle',lean:0,roll:0,lower:0,rightArm:0,leftArm:0,knee:0,speed:0,forward:0,backward:0,left:0,right:0};
 private readonly gait=gait();
 private readonly target={lean:0,roll:0,lower:0,rightArm:0,leftArm:0,knee:0,speed:0,forward:0,backward:0,left:0,right:0};
 private readonly keys=Object.keys(this.target) as (keyof typeof this.target)[];
 update(body:Body|undefined,p:CombatPlayer,time:number,dt:number,options:{aim?:boolean;interacting?:boolean;victory?:boolean;reducedMotion?:boolean}={}){
  const delta=Math.min(.1,Math.max(0,dt));
  // Learning worlds can have a stopped combat clock.
  this.landing=body?.grounded && !this.grounded ? .22 : Math.max(0,this.landing-delta);
  if(!body?.grounded)this.dismount=!!body?.traversal;
  this.grounded=body?.grounded??true;
  if(this.lastWeapon&&this.lastWeapon!==p.weapon)this.switchedUntil=time+.35;
  this.lastWeapon=p.weapon;
  const {forward,right,speed,run}=gait(body,this.gait);
  this.state=p.status!=='alive'?'knocked':options.victory?'victory':body?.traversal?body.traversal.kind:time-p.revivedAt<.8?'recover'
    :time-p.hurtAt<.24?'hurt':time-p.pickupAt<.6?'pickup':p.reloadUntil>time?'reload'
    :time-p.shotAt<.16?'shoot':this.switchedUntil>time?'switch':body?.sliding?'slide'
    :body&&!body.grounded?'jump':this.landing>0?'land':options.interacting?'interact'
    :body?.crouched?'crouch':options.aim?'aim':body?.running?'sprint'
    :Math.abs(right)>Math.abs(forward)?'strafe':body?.moving?'walk':'idle';
  // Small analog deflections shorten the stride. At higher speeds cadence and
  // lean increase continuously instead of switching on the sprint key.
  const weight=Math.min(1,speed/(WALK_SPEED*.65));
  const walk=Math.min(1,speed/WALK_SPEED);
  const target=this.target;
  target.lean=options.reducedMotion?0:forward*run*.12;
  target.roll=options.reducedMotion?0:right*weight*(.045+.04*run);
  target.lower=target.knee=0;
  target.rightArm=.3;
  target.leftArm=-.35;
  target.speed=speed>0 ? .65+walk*1.45+run*1.15 : 0;
  target.forward=Math.max(0,forward)*weight;
  target.backward=Math.max(0,-forward)*weight;
  target.left=Math.max(0,-right)*weight;
  target.right=Math.max(0,right)*weight;
  // Keep a crouched pelvis through upper-body overlays (ADS, recoil, reload).
  if(body?.crouched && !body.sliding && body.grounded && p.status==='alive'){target.lower=.48;target.lean=.2;target.knee=.7;}
  if(body?.sliding && p.status==='alive'){target.lower=.65;target.lean=-.55;target.knee=1;target.speed=0;}
  if(this.state==='jump'){target.knee=.3;target.rightArm=-.25;target.leftArm=.25;target.speed=0;}
  if(this.state==='land'){
    // Allow the foot solver to regain weight before the pelvis settles.
    target.lower=this.dismount ? .1*Math.min(1,(.22-this.landing)*6) : .18;
    target.knee=.3;
  }
  if(this.state==='reload'){target.rightArm=-.8;target.leftArm=.75;target.lean=.08;}
  if(this.state==='switch'){target.rightArm=.9;target.leftArm=-.9;}
  if(this.state==='aim'||this.state==='shoot'){target.rightArm=.5;target.leftArm=-.5;if(!body?.crouched)target.lean=this.state==='shoot'&&!options.reducedMotion?-.025:0;}
  if(this.state==='pickup'||this.state==='interact'){target.lean=.35;target.rightArm=-.5;target.knee=.2;}
  if(this.state==='hurt')target.lean=.13;
  if(this.state==='knocked'){target.roll=-1.25;target.lower=.1;target.knee=.5;target.speed=0;}
  if(this.state==='recover'){target.lean=.3;target.knee=.35;}
  if(this.state==='victory'){target.rightArm=-1.8;target.leftArm=1.8;target.lower=options.reducedMotion?0:-Math.abs(Math.sin(time*4))*.08;target.speed=0;}
  if(!target.speed)target.forward=target.backward=target.left=target.right=0;
  const blend=1-Math.exp(-delta*18);
  for(const key of this.keys){
    this.pose[key]+=(target[key]-this.pose[key])*blend;
  }
  this.pose.state=this.state;
  return this.pose;
 }
}
