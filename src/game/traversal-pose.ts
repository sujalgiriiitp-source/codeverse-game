import {Quaternion, Vector3, type Object3D} from 'three';
import type {Body} from './physics';
import {smooth} from './traversal';

// The explorer is Z-up in the source file. Resolve model-space pitch into
// each joint's parent space once, before the model is mounted and rotated.
function pitchJoint(root:Object3D,name:string) {
  const bone=root.getObjectByName(name);
  if (!bone?.parent) return;
  const axis=new Vector3(1,0,0).applyQuaternion(bone.parent.getWorldQuaternion(new Quaternion()).invert());
  const base=new Quaternion(), rotation=new Quaternion();
  return {
    apply(angle:number) {
      base.copy(bone.quaternion);
      bone.quaternion.premultiply(rotation.setFromAxisAngle(axis,angle));
    },
    restore() { bone.quaternion.copy(base); },
  };
}

export function createTraversalPose(root:Object3D) {
  const limbs=(['R','L'] as const).map(side=>({
    thigh:pitchJoint(root,'leg_joint_'+side+'_1'),
    shin:pitchJoint(root,'leg_joint_'+side+'_2'),
    shoulder:pitchJoint(root,side==='R'?'Skeleton_arm_joint_R':'Skeleton_arm_joint_L__4_'),
    elbow:pitchJoint(root,side==='R'?'Skeleton_arm_joint_R__2_':'Skeleton_arm_joint_L__3_'),
    wrist:pitchJoint(root,side==='R'?'Skeleton_arm_joint_R__3_':'Skeleton_arm_joint_L__2_'),
  }));
  let applied=false;
  return {
    restore() {
      if (!applied) return;
      for (const limb of limbs) {
        limb.thigh?.restore();
        limb.shin?.restore();
        limb.shoulder?.restore();
        limb.elbow?.restore();
        limb.wrist?.restore();
      }
      applied=false;
    },
    apply(group:Object3D,body:Body,reducedMotion:boolean) {
      const a=body.traversal;
      if (!a) return;
      const t=a.progress, vault=a.kind==='vault';
      const load=smooth(t/.14)*(1-smooth((t-.14)/.22));
      const tuck=smooth((t-(vault ? .20 : .39))/(vault ? .18 : .21))*(1-smooth((t-.7)/.28));
      const reachWeight=smooth(t/.1)*(1-smooth((t-(vault ? .18 : .24))/.2));
      const high=smooth((a.top-a.start[1]-1.5)/.22);
      const plant=smooth((t-.075-.05*high)/.07)*(1-smooth((t-.18-.04*high)/.06));
      const pitch=(reducedMotion ? .4 : 1)*(.025*load+.26*tuck);
      group.rotation.x=pitch;
      group.rotation.z=vault && !reducedMotion ? -.13*tuck : 0;
      group.position.y-=Math.min(Math.max(0,body.position[1]-a.start[1]),.09*load+.18*tuck);

      // Make elbow room when starting flush against the wall.
      const recoil=Math.max(0,.44-a.face)*load;
      group.position.x-=Math.sin(body.heading)*recoil;
      group.position.z-=Math.cos(body.heading)*recoil;

      // Two-link side view of the explorer's arms (34 cm + 26 cm).
      // Reach for a fixed point at the lip, extend fully, then release.
      const travel=Math.hypot(body.position[0]-a.start[0],body.position[2]-a.start[2])-recoil;
      const wristDepth=(a.face-travel-.025)*plant+.055*(1-plant);
      const forward=Math.max(.055,.1+(wristDepth-1.53*Math.sin(pitch)-.1)*reachWeight);
      const shoulderY=group.position.y+1.53*Math.cos(pitch);
      const down=.58+(shoulderY-(a.top+.11)-.58)*reachWeight;
      const reach=Math.max(.09,Math.min(.6,Math.hypot(forward,down)));
      const upperLength=.34, lowerLength=.26;
      const shoulder=Math.acos(Math.min(1,(reach**2+upperLength**2-lowerLength**2)/(2*upperLength*reach)));
      const bend=Math.acos(Math.max(-1,Math.min(1,(reach**2-upperLength**2-lowerLength**2)/(2*upperLength*lowerLength))));
      for (let i=0;i<limbs.length;i++) {
        const {thigh,shin,shoulder:arm,elbow,wrist}=limbs[i];
        const lead=i===0;
        thigh?.apply(-(lead?1.36:.84)*tuck-.2*load);
        shin?.apply((lead?1.48:1.36)*tuck+.32*load);
        const grip=vault && !lead ? 0 : smooth(t/.035)*(1-smooth((t-.39)/.12));
        const upper=(shoulder-Math.atan2(forward,down)-pitch)*grip+(lead ? .42 : -.55)*tuck*(1-grip);
        const lower=(.45-bend)*grip-.42*tuck*(1-grip);
        arm?.apply(upper);
        elbow?.apply(lower);
        wrist?.apply(vault?0:(-.67-pitch-upper-lower)*plant);
      }
      applied=true;
    },
  };
}
