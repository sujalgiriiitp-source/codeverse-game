import {Quaternion, Vector3, type Object3D} from 'three';
import {solveTwoLink} from './two-link';
import {HANDLING, type WeaponMotion} from './weapon-handling';
import type {WeaponId} from './combat/types';

const UP=new Vector3(0,1,0);
const RIGHT=new Vector3(1,0,0);
const FINGER=new Vector3(0,-.835,.55).normalize();
const PALM=.135; // Measured wrist-to-palm centre on explorer.glb, in metres.

class Joint {
  readonly original=new Quaternion();
  readonly held=new Quaternion();
  readonly bind=new Quaternion();
  constructor(readonly node:Object3D) { node.getWorldQuaternion(this.bind); }
  save() { this.original.copy(this.node.quaternion); }
  restore() { this.node.quaternion.copy(this.original); }
  apply() { this.node.quaternion.copy(this.held); }
}

/** Bind transforms are read before mounting the scaled, Z-up asset. Solves
 * operate in world metres, and write only local rotations, never bone lengths. */
class Arm {
  readonly shoulder:Joint;
  readonly elbow:Joint;
  readonly wrist:Joint;
  readonly base=new Vector3();
  readonly target=new Vector3();
  readonly handAxis=new Vector3();
  private readonly upper=new Vector3();
  private readonly lower=new Vector3();
  private readonly a:number;
  private readonly b:number;
  private readonly pole=new Vector3();
  private readonly bend=new Vector3();
  private readonly axis=new Vector3();
  private readonly dir=new Vector3();
  private readonly upperWorld=new Quaternion();
  private readonly lowerWorld=new Quaternion();
  private readonly handWorld=new Quaternion();

  constructor(shoulder:Object3D,elbow:Object3D,wrist:Object3D,scale:number,private side:number) {
    this.shoulder=new Joint(shoulder);
    this.elbow=new Joint(elbow);
    this.wrist=new Joint(wrist);
    const mid=elbow.getWorldPosition(this.bend);
    this.upper.subVectors(mid,shoulder.getWorldPosition(this.base));
    this.lower.subVectors(wrist.getWorldPosition(this.target),mid);
    this.a=this.upper.length()*scale;
    this.b=this.lower.length()*scale;
    this.upper.normalize();
    this.lower.normalize();
  }

  prepare(socket:Vector3,weapon:Quaternion,tilt:number) {
    // The shared shoulder parent has already been updated for this frame.
    this.shoulder.node.updateWorldMatrix(false,false);
    this.base.setFromMatrixPosition(this.shoulder.node.matrixWorld);
    // The mesh has a single rigid hand per wrist. The centre of the glove,
    // not the wrist pivot, is the contact constraint.
    if (this.side<0) this.handAxis.set(.34,-.12,.933);
    else this.handAxis.set(-.61,.22,.76).applyAxisAngle(RIGHT,tilt);
    this.handAxis.normalize();
    this.handWorld.setFromUnitVectors(FINGER,this.handAxis).multiply(this.wrist.bind).premultiply(weapon);
    this.target.copy(socket).addScaledVector(this.handAxis,-PALM).applyQuaternion(weapon);
  }

  // Project the shared weapon origin into both reachable volumes. Moving
  // only the wrist on a reach limit would visibly break the other grip.
  constrain(origin:Vector3) {
    const distance=this.axis.addVectors(origin,this.target).sub(this.base).length();
    const reach=Math.min(this.a+this.b-.006,Math.max(Math.abs(this.a-this.b)+.014,distance));
    if (distance===reach || distance<1e-7) return false;
    origin.addScaledVector(this.axis,reach/distance-1);
    return true;
  }

  solve(origin:Vector3,yaw:Quaternion,parentInverse:Quaternion,raised:number) {
    this.target.add(origin);
    this.pole.set(this.side*(.48+.23*raised),-1,-.32).applyQuaternion(yaw);
    solveTwoLink(this.base,this.target,this.pole,this.a,this.b,this.bend,this.axis);
    this.upperWorld.setFromUnitVectors(this.axis.copy(this.upper).applyQuaternion(yaw),
      this.dir.subVectors(this.bend,this.base).normalize()).multiply(yaw).multiply(this.shoulder.bind);
    this.lowerWorld.setFromUnitVectors(this.axis.copy(this.lower).applyQuaternion(yaw),
      this.dir.subVectors(this.target,this.bend).normalize()).multiply(yaw).multiply(this.elbow.bind);
    this.shoulder.held.multiplyQuaternions(parentInverse,this.upperWorld);
    this.elbow.held.copy(this.upperWorld).invert().multiply(this.lowerWorld);
    this.wrist.held.copy(this.lowerWorld).invert().multiply(this.handWorld);
  }
}

export function createHandIK(root:Object3D,scale:number) {
  const chest=root.getObjectByName('Skeleton_torso_joint_2');
  const right=root.getObjectByName('Skeleton_arm_joint_R');
  const left=root.getObjectByName('Skeleton_arm_joint_L__4_');
  const re=root.getObjectByName('Skeleton_arm_joint_R__2_');
  const le=root.getObjectByName('Skeleton_arm_joint_L__3_');
  const rw=root.getObjectByName('Skeleton_arm_joint_R__3_');
  const lw=root.getObjectByName('Skeleton_arm_joint_L__2_');
  if (!chest?.parent || !right?.parent || !left || left.parent!==right.parent ||
      !re || re.parent!==right || !le || le.parent!==left || !rw || rw.parent!==re ||
      !lw || lw.parent!==le || !(scale>0) || !Number.isFinite(scale)) return null;
  const shoulders=right.parent, parent=chest.parent;
  const spine=new Joint(chest);
  const primary=new Arm(right,re,rw,scale,-1), support=new Arm(left,le,lw,scale,1);
  const joints=[spine,primary.shoulder,primary.elbow,primary.wrist,support.shoulder,support.elbow,support.wrist];
  const yaw=new Quaternion(), rotation=new Quaternion(), inverse=new Quaternion(), offset=new Quaternion();
  const axis=new Vector3(), origin=new Vector3(), worldRotation=new Quaternion();
  const position=new Vector3(), worldScale=new Vector3();
  let applied=false;
  return {
    restore() {
      if (applied) for (const joint of joints) joint.restore();
      applied=false;
    },
    apply(group:Object3D,weapon:Object3D,heading:number,id:WeaponId,motion:WeaponMotion,resample=true) {
      for (const joint of joints) joint.save();
      if (resample) {
        yaw.setFromAxisAngle(UP,heading);
        parent.getWorldQuaternion(inverse).invert().multiply(yaw);
        rotation.setFromAxisAngle(axis.copy(UP).applyQuaternion(inverse),motion.spineYaw);
        offset.setFromAxisAngle(axis.copy(RIGHT).applyQuaternion(inverse),motion.spinePitch);
        spine.held.copy(rotation).multiply(offset).multiply(spine.original);
        spine.apply();
        shoulders.getWorldQuaternion(inverse).invert();
        const spec=HANDLING[id];
        worldRotation.multiplyQuaternions(yaw,motion.rotation);
        primary.prepare(spec.grip,worldRotation,0);
        support.prepare(motion.support,worldRotation,motion.magazineAngle);
        origin.addVectors(primary.base,support.base).multiplyScalar(.5)
          .add(axis.copy(motion.palm).applyQuaternion(yaw))
          .sub(axis.copy(spec.grip).applyQuaternion(worldRotation));
        for (let i=0;i<5;i++) {
          const adjust=primary.constrain(origin);
          if (!support.constrain(origin) && !adjust) break;
        }
        primary.solve(origin,yaw,inverse,motion.ads);
        support.solve(origin,yaw,inverse,motion.ads);
        group.matrixWorld.decompose(position,rotation,worldScale);
        rotation.invert();
        weapon.position.subVectors(origin,position).applyQuaternion(rotation).divide(worldScale);
        weapon.quaternion.multiplyQuaternions(rotation,worldRotation);
      }
      for (const joint of joints) joint.apply();
      applied=true;
    },
  };
}
