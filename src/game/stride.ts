import {AnimationClip, AnimationMixer, Quaternion, QuaternionKeyframeTrack, Vector3, type Object3D} from 'three';
import type {CharacterPose} from './character-state';

// The explorer has one authored forward cycle. Generate two matching lateral
// cycles once per asset. The upper body stays free for aiming and weapon poses.
function sideStep(root: Object3D, duration: number, direction: number) {
  const tracks: QuaternionKeyframeTrack[] = [];
  const samples = 32;
  for (const leg of ['R', 'L']) {
    const sign = leg === 'R' ? -1 : 1;
    for (const joint of [1, 2, 3]) {
      const bone = root.getObjectByName(`leg_joint_${leg}_${joint}`);
      if (!bone?.parent) continue;
      // Rotate in model space even though the source skeleton is Z-up.
      const inverse = bone.parent.getWorldQuaternion(new Quaternion()).invert();
      const forward = new Vector3(0, 0, 1).applyQuaternion(inverse);
      const across = new Vector3(1, 0, 0).applyQuaternion(inverse);
      const times = [], values: number[] = [];
      for (let i = 0; i <= samples; i++) {
        // The right foot plants at phase 0 and the left half a cycle later.
        const phase = i / samples * 2 * Math.PI + (leg === 'R' ? 0 : Math.PI);
        const lift = Math.max(0, -Math.cos(phase)) ** 2;
        const spread = sign * .15 + direction * .17 * Math.sin(phase);
        const pitch = (joint === 2 ? .68 : -.34) * lift;
        const roll = joint === 1 ? spread : joint === 3 ? -spread : 0;
        const q = new Quaternion().setFromAxisAngle(forward, roll)
          .multiply(new Quaternion().setFromAxisAngle(across, pitch)).multiply(bone.quaternion);
        times.push(duration * i / samples);
        q.toArray(values, values.length);
      }
      tracks.push(new QuaternionKeyframeTrack(bone.name + '.quaternion', times, values));
    }
  }
  return new AnimationClip(direction > 0 ? 'right' : 'left', duration, tracks);
}

const cycles = new WeakMap<AnimationClip, ReturnType<typeof makeCycles>>();
function makeCycles(root: Object3D, walk: AnimationClip) {
  return {
    forward: walk,
    backward: new AnimationClip('backward', walk.duration, walk.tracks),
    left: sideStep(root, walk.duration, -1),
    right: sideStep(root, walk.duration, 1),
  };
}

/** Keep all clips on a single footfall clock, even while changing direction. */
export function createStride(root: Object3D, walk: AnimationClip) {
  const clips = cycles.get(walk) ?? makeCycles(root, walk);
  cycles.set(walk, clips);
  const mixer = new AnimationMixer(root);
  const actions = (Object.keys(clips) as (keyof typeof clips)[]).map(key => ({
    key, action: mixer.clipAction(clips[key]),
  }));
  let phase = 0;
  return {
    start() {
      for (const {action} of actions) action.setEffectiveWeight(0).play();
    },
    update(pose: CharacterPose, dt: number) {
      if (pose.speed < .001) phase = 0;
      else phase = (phase + dt * pose.speed / walk.duration) % 1;
      for (const {key, action} of actions) {
        action.time = (key === 'backward' ? (1.1 - phase) % 1 : phase) * walk.duration;
        action.setEffectiveWeight(pose[key] < .001 ? 0 : pose[key]);
      }
      mixer.update(0);
      return phase;
    },
    dispose() { mixer.stopAllAction(); mixer.uncacheRoot(root); },
  };
}
