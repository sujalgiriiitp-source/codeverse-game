import {Euler, MathUtils, Quaternion, Vector3} from 'three';
import {handlingTier} from './learning/handling';
import type {GraphicsQuality} from './adaptiveQuality';
import {RELOAD_SECONDS} from './combat/config';
import type {CombatPlayer, WeaponId} from './combat/types';
import {angleDelta, RUN_SPEED} from './locomotion';
import type {Body} from './physics';

// Metres, +Z down the bore, -X on the explorer's right. Geometry and the
// solver use the same sockets. The origin is the centre of the receiver.
export interface WeaponProfile {
  grip: Vector3;
  support: Vector3;
  muzzle: number;
  stock: number;
  width: number;
  rise: number;
  kick: number;
  recovery: number;
  inertia: number;
  ready: number;
  sight: number;
}
export const HANDLING: Record<WeaponId, WeaponProfile> = {
  blaster: {
    grip: new Vector3(0,-.09,-.064), support: new Vector3(.021,-.061,.105),
    muzzle:.365, stock:.16, width:.108, rise:.122, kick:.044, recovery:.27,
    inertia:.82, ready:.32, sight:.105,
  },
  plasma: {
    grip: new Vector3(0,-.108,-.082), support: new Vector3(.016,-.073,.197),
    muzzle:.58, stock:.368, width:.115, rise:.069, kick:.032, recovery:.19,
    inertia:1.08, ready:.285, sight:.132,
  },
  logic: {
    grip: new Vector3(0,-.118,-.096), support: new Vector3(.027,-.092,.158),
    muzzle:.455, stock:.295, width:.156, rise:.18, kick:.068, recovery:.395,
    inertia:1.3, ready:.29, sight:.145,
  },
};
export const MAGAZINE = new Vector3(0,-.126,.061);
export type WeaponState = 'stowed'|'lowered'|'sprint'|'ready'|'hip'|'ads'|'reload'|'draw';
export type WeaponEvents = Pick<CombatPlayer,'handling'|'weapon'|'status'|'shotAt'|'reloadUntil'|'reviving'>;
const {smoothstep, clamp, lerp} = MathUtils;
const damp = (n:number,target:number,rate:number,dt:number) => lerp(n,target,1-Math.exp(-rate*dt));

/** Only remote actors can skip solves. Keep the last complete pose between
 * samples instead of blending hands away from their contact points. */
export function solveInterval(distance:number,quality:GraphicsQuality) {
  const full = quality==='low' ? 8 : quality==='medium' ? 15 : 23;
  return distance<=full ? 0 : distance<full*2 ? 1/24 : distance<full*3 ? 1/12 : 1/6;
}

export function canSight(body:Body,p:WeaponEvents,time:number) {
  return !!body.aiming && !body.sliding && !body.traversal && !p.reviving &&
    p.status==='alive' && p.reloadUntil<=time;
}

// Absolute shot time avoids accumulated camera drift and keeps aim recovery
// identical at 30, 60 and 120 Hz. This never writes to the player's input.
export function shotImpulse(age:number,recovery:number) {
  return age>=0 && age<recovery ?
    (1-Math.exp(-age*145))*(1-smoothstep(age,.024,recovery)) : 0;
}
export function cameraKick(p:WeaponEvents,time:number,ads:number,reduced:boolean) {
  if(reduced || p.status!=='alive' || p.reloadUntil>time)return 0;
  const spec=HANDLING[p.weapon];
  return shotImpulse(time-p.shotAt,spec.recovery)*spec.rise*.16*(1-.55*ads);
}

export function sightBlend(previous:number, aiming:boolean, dt:number) {
  return damp(previous, aiming?1:0, aiming?17:14, clamp(dt,0,.1));
}

// Clock-based, including the automatic reload. No independent animation
// timer can grant ammunition, finish early or survive a cancelled reload.
export function reloadFraction(p:WeaponEvents,time:number) {
  return p.weapon==='plasma' && p.reloadUntil>time ?
    clamp(1-(p.reloadUntil-time)/RELOAD_SECONDS,0,1) : 0;
}

/** Per-explorer scratch storage. All tick outputs are overwritten in place. */
export class WeaponMotion {
  state:WeaponState='stowed';
  ads=0;
  recoil=0;
  flash=0;
  trigger=0;
  spinePitch=0;
  spineYaw=0;
  reload=0;
  release=0;
  magazineAngle=0;
  readonly magazine=MAGAZINE.clone();
  readonly support=new Vector3();
  readonly palm=new Vector3();
  readonly rotation=new Quaternion();
  private angles=new Euler(0,0,0,'YXZ');
  private lastWeapon?:WeaponId;
  private previousHeading=0;
  private previousPitch=0;
  private draw=0;
  private lower=0;
  private slide=0;
  private running=0;
  private firing=0;
  private lagX=0;
  private lagY=0;
  private ignoreThrough=-Infinity;
  private previousShot=-Infinity;
  private presentedShot=-Infinity;

  stow(shotAt:number) {
    this.state='stowed';
    this.ignoreThrough=shotAt;
    this.ads=this.recoil=this.flash=this.trigger=this.reload=this.release=0;
    this.running=this.lower=this.slide=this.firing=this.lagX=this.lagY=0;
  }

  update(body:Body,p:WeaponEvents,time:number,delta:number,phase:number,pitch:number,reduced:boolean) {
    if (body.traversal || p.status!=='alive' || p.reviving) {
      this.stow(p.shotAt);
      return;
    }
    const spec=HANDLING[p.weapon], dt=clamp(delta,0,.1);
    const first=this.state==='stowed', swapped=this.lastWeapon!==p.weapon;
    pitch=Number.isFinite(pitch)?clamp(pitch,-.5,.65):0;
    if (first || swapped) {
      this.previousHeading=body.heading;
      this.previousPitch=pitch;
      this.draw=1;
      this.lagX=this.lagY=0;
      if (swapped && this.lastWeapon && this.previousShot===p.shotAt) this.ignoreThrough=p.shotAt;
      this.lastWeapon=p.weapon;
    }
    this.previousShot=p.shotAt;
    const age=p.shotAt>this.ignoreThrough ? time-p.shotAt : Infinity;
    const firing=age>=0 && age<.32;
    const reloading=p.weapon==='plasma' && p.reloadUntil>time;
    const aiming=canSight(body,p,time);
    const sprint=body.running && !aiming && !firing && !reloading;
    const lowered=!!body.sliding || (!body.grounded && !aiming && !firing);
    this.state=reloading?'reload':aiming?'ads':firing?'hip':sprint?'sprint':
      lowered?'lowered':this.draw>.1?'draw':'ready';
    this.ads=sightBlend(this.ads,aiming,dt);
    this.draw=damp(this.draw,0,firing?32:13,dt);
    this.running=damp(this.running,sprint?1:0,15,dt);
    this.slide=damp(this.slide,body.sliding?1:0,body.sliding?24:11,dt);
    this.lower=damp(this.lower,lowered?1:0,14,dt);
    this.firing=damp(this.firing,firing?1:0,firing?33:10,dt);
    // Course progress affects only the rendered carry. Camera kick, reticle
    // convergence, timing, damage and input gain are the same for everyone.
    const steadiness=1-.10*handlingTier(p,p.weapon);
    const weight=(reduced ? .18 : 1)*steadiness;
    const turn=angleDelta(this.previousHeading,body.heading);
    // Add angular displacement rather than a frame-dependent mouse velocity.
    this.lagX=clamp(this.lagX*Math.exp(-12*dt)-turn*.32,-.135,.135);
    this.lagY=clamp(this.lagY*Math.exp(-15*dt)+(this.previousPitch-pitch)*.28,-.1,.1);
    this.previousHeading=body.heading;
    this.previousPitch=pitch;
    const kick=shotImpulse(age,spec.recovery);
    this.trigger=age>=0&&age<.19 ? (1-smoothstep(age,.06,.19)) : 0;
    // A 100 ms simulation step can skip the entire 66 ms flash. Give a
    // newly accepted shot one sample, without replaying stale snapshots.
    const fresh=age>=0 && age<.12 && p.shotAt!==this.presentedShot;
    if(fresh)this.presentedShot=p.shotAt;
    this.flash=age>=0 && !reduced ? Math.max(fresh?.62:0,1-age/.066) : 0;
    this.recoil=kick*steadiness*(1-.42*this.ads)*(reduced ? .42 : 1);
    const t=this.reload=reloadFraction(p,time);
    const reload=smoothstep(t,0,.18)*(1-smoothstep(t,.80,1));
    const grip=this.release=smoothstep(t,.07,.25)*(1-smoothstep(t,.76,.94));
    const pull=smoothstep(t,.26,.46)*(1-smoothstep(t,.55,.75));
    const pocket=smoothstep(t,.34,.5)*(1-smoothstep(t,.51,.67));
    this.magazine.copy(MAGAZINE);
    this.magazine.y-=.178*pull+.055*pocket;
    this.magazine.x+=.132*pocket;
    this.magazine.z-=.105*pocket;
    this.magazineAngle=.28*pocket;
    this.support.copy(spec.support).lerp(this.magazine,grip);
    this.support.x+=.036*grip+.072*4*grip*(1-grip);
    this.support.y-=.085*4*grip*(1-grip);

    const speed=clamp(Math.hypot(body.velocityX??0,body.velocityZ??0)/RUN_SPEED,0,1);
    const cycle=phase*Math.PI*2;
    const motion=weight*(1-.78*this.ads)*(1-.8*reload);
    const lateral=motion*(Math.sin(cycle)*.021*speed+Math.sin(time*1.71)*.003);
    const bob=motion*(Math.cos(2*cycle)*.018*speed+Math.sin(time*2.23)*.005);
    const lag=spec.inertia*motion;
    const raised=this.ads+(1-this.ads)*this.firing;
    const drop=.6*this.draw+.46*this.running+.48*this.lower;
    const aimPitch=pitch*(1-.74*reload)*(1-.66*this.running);
    this.spinePitch=aimPitch*.35-.08*reload;
    this.spineYaw=-.14-.16*this.ads-.13*reload+.15*this.running;
    // The primary palm rotates about the shoulder line, keeping the stock
    // seated at high pitch instead of pulling the elbows straight.
    // A slide brings the shoulder close to the floor. Fold the barrel
    // across the chest instead of driving a lowered rifle into the ground.
    const carry=aimPitch+.22*(1-raised)+drop-.23*reload;
    const angle=lerp(carry,Math.min(.13,carry),this.slide);
    const extension=spec.ready-.048*this.running-.044*reload-spec.kick*this.recoil;
    this.palm.set(
      -.124-.077*this.ads+.084*reload+.055*this.running+lateral,
      -.235+(.278-spec.sight)*this.ads+.065*this.firing*(1-this.ads)-.075*this.draw
        -Math.sin(angle)*extension+bob,
      .042+Math.cos(angle)*extension+.045*this.draw,
    );
    this.angles.set(
      angle+this.lagY*lag-spec.rise*this.recoil+bob*.8,
      this.lagX*lag+lateral*.9+.38*this.running+.24*this.slide+.37*reload+.019*this.recoil,
      .035*(1-raised)-.37*this.running-.57*reload+lateral*.6+.07*this.recoil,
      'YXZ',
    );
    this.rotation.setFromEuler(this.angles);
  }
}
