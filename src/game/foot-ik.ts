import {MathUtils, Quaternion, Vector3, type Object3D} from 'three';
import type {CharacterPose} from './character-state';
import {sampleSupport, type HeightAt} from './foot-ground';
import type {GraphicsQuality} from './adaptiveQuality';
import type {Body} from './physics';

const UP = new Vector3(0, 1, 0);
const {clamp, smoothstep} = MathUtils;

export function remoteIKWeight(distance: number, quality: GraphicsQuality) {
  const limit = quality === 'low' ? 14 : quality === 'medium' ? 22 : 30;
  return 1 - smoothstep(distance, limit - 6, limit);
}

/** Closed-form two-link solve. Keep a small bend at full extension so the
 * knee stays on the same side of the leg even at the reach limit. */
export function solveKnee(hip: Vector3, target: Vector3, forward: Vector3,
  thigh: number, shin: number, knee: Vector3, axis: Vector3) {
  axis.subVectors(target, hip);
  const length = axis.length();
  if (length < 1e-6) axis.set(0, -1, 0);
  else axis.divideScalar(length);
  const d = clamp(length, Math.abs(thigh - shin) + .01, thigh + shin - .002);
  target.copy(hip).addScaledVector(axis, d);
  const along = (thigh * thigh - shin * shin + d * d) / (2 * d);
  const bend = Math.sqrt(Math.max(0, thigh * thigh - along * along));
  knee.copy(forward).addScaledVector(axis, -forward.dot(axis));
  if (knee.lengthSq() < 1e-6) knee.copy(UP).addScaledVector(axis, -axis.y);
  knee.normalize().multiplyScalar(bend).addScaledVector(axis, along).add(hip);
}

class Joint {
  base = new Quaternion();
  solved = new Quaternion();
  world = new Quaternion();
  position = new Vector3();

  constructor(readonly bone: Object3D) {}
  read() {
    this.base.copy(this.bone.quaternion);
    // Parent matrices are current. Only update the three joints of this leg.
    this.bone.updateWorldMatrix(false, false);
    this.bone.matrixWorld.decompose(this.position, this.world, this.scale);
  }
  private scale = new Vector3();
  apply(weight: number) {
    this.bone.quaternion.slerp(this.solved, weight);
  }
}

class Leg {
  readonly hip: Joint;
  readonly knee: Joint;
  readonly foot: Joint;
  readonly rest: Vector3;
  readonly restRotation: Quaternion;
  readonly target = new Vector3();
  readonly normal = UP.clone();
  readonly anchor = new Vector3();
  readonly thigh: number;
  readonly shin: number;
  private locked = false;
  private floor = NaN;
  private last = new Vector3();
  private contact = 0;
  private orientation = new Quaternion();
  private bindInverse: Quaternion;
  private sample = new Vector3();
  private base = new Vector3();
  private axis = new Vector3();
  private bend = new Vector3();
  private rotation = new Quaternion();
  private parent = new Quaternion();

  constructor(hip: Object3D, knee: Object3D, ankle: Object3D, scale: number, offset: number,
    readonly phaseOffset: number) {
    this.hip = new Joint(hip);
    this.knee = new Joint(knee);
    this.foot = new Joint(ankle);
    this.thigh = knee.position.length() * scale;
    this.shin = ankle.position.length() * scale;
    // Read the unparented, unanimated explorer's bind pose, including its Z-up conversion.
    this.rest = ankle.getWorldPosition(new Vector3()).multiplyScalar(scale);
    this.rest.y += offset;
    this.restRotation = ankle.getWorldQuaternion(new Quaternion());
    this.bindInverse = this.restRotation.clone().invert();
  }

  reset() {
    this.locked = false;
    this.floor = NaN;
    this.normal.copy(UP);
  }

  restore() {
    this.hip.bone.quaternion.copy(this.hip.base);
    this.knee.bone.quaternion.copy(this.knee.base);
    this.foot.bone.quaternion.copy(this.foot.base);
  }

  read() {
    this.hip.read();
    this.knee.read();
    this.foot.read();
  }

  place(body: Body, pose: CharacterPose, phase: number, yaw: Quaternion, height: HeightAt, dt: number) {
    const [x, y, z] = body.position;
    const gait = Math.min(1, pose.forward + pose.backward + pose.left + pose.right);
    // The stride clock wraps at the right plant, with the left half a cycle later.
    const time = (phase + this.phaseOffset + .45) % 1 - .5;
    const sideways = pose.left + pose.right;
    const window = .052 - .025 * sideways;
    const stance = 1 - smoothstep(Math.abs(time), window, window * 3.1);
    this.contact = 1 - gait * smoothstep(Math.abs(time), .08, .22);
    this.base.set(this.rest.x, 0, this.rest.z).applyQuaternion(yaw);
    this.base.x += x;
    this.base.z += z;
    this.target.copy(this.base).lerp(this.foot.position, gait);

    // Aim the approaching foot at its predicted midpoint. Hold in world space
    // through stance, then return control to the authored swing trajectory.
    if (stance > 0 && (this.locked || body.moving) && pose.speed > .1) {
      if (!this.locked) {
        const lead = clamp(-time * 2 / pose.speed, -.25, .25);
        this.anchor.set(this.base.x + (body.velocityX ?? 0) * lead, 0,
          this.base.z + (body.velocityZ ?? 0) * lead);
        this.locked = true;
      }
      const drift = this.anchor.distanceTo(this.base);
      const hold = 1 - smoothstep(drift, .33, .6);
      this.target.lerp(this.anchor, stance * gait * hold);
    } else this.locked = false;

    // On release the animation can be half a stride from neutral. Ease the
    // remaining distance even if the last input stopped against a wall.
    if (!body.moving && Number.isFinite(this.floor)) this.target.lerp(this.last, Math.exp(-26 * dt));

    let ground = sampleSupport(height, this.target.x, this.target.z, y, this.sample);
    // Shorten the reach down a steep incline rather than stretching a leg
    // or driving the pelvis down toward an unreachable trailing foot.
    if (this.sample.y < .99 && ground < y - .08) {
      const shorten = .53 * smoothstep(y - ground, .08, .3);
      this.target.lerp(this.base, shorten);
      ground = sampleSupport(height, this.target.x, this.target.z, y, this.sample);
    }
    const blend = 1 - Math.exp(-32 * dt);
    if (!Number.isFinite(this.floor)) {
      this.floor = ground;
      this.normal.copy(this.sample);
    } else {
      this.normal.lerp(this.sample, blend).normalize();
      // Ease discontinuous tread changes, but track continuous ramps and lifts directly.
      const rise = ((this.last.x - this.target.x) * this.sample.x +
        (this.last.z - this.target.z) * this.sample.z) / this.sample.y;
      const jump = ground - this.floor - rise;
      this.floor = Math.abs(jump) > .055 ? ground - jump * (1 - blend) : ground;
    }
    this.last.copy(this.target);
    // Carry the animated toe-off onto the slope and level the shoe during stance.
    this.orientation.multiplyQuaternions(yaw, this.restRotation);
    this.orientation.slerp(this.foot.world, 1 - this.contact);
    this.rotation.copy(this.orientation).multiply(this.bindInverse);
    const toe = this.sample.set(0, 0, 1).applyQuaternion(this.rotation).y;
    const up = this.sample.copy(UP).applyQuaternion(this.rotation).y;
    const clearance = this.rest.y * up + Math.max(-.24 * toe, .105 * toe);
    const lift = clamp(this.foot.position.y - y + pose.lower - this.rest.y, .02, .4);
    this.target.y = this.floor + Math.max(clearance, this.rest.y + lift * (1 - this.contact)) / this.normal.y;
    this.orientation.premultiply(this.rotation.setFromUnitVectors(UP, this.normal));
    const dx = this.target.x - this.hip.position.x, dz = this.target.z - this.hip.position.z;
    const reach = this.thigh + this.shin - .008;
    const limit = this.target.y + Math.sqrt(Math.max(0, reach * reach - dx * dx - dz * dz));
    // A higher tread can lift the pelvis only as far as the other leg permits.
    return Math.min(Math.max(0, this.floor - y), limit - this.hip.position.y) * this.contact;
  }

  solve(pelvis: number, forward: Vector3) {
    const {hip, knee, foot, axis, bend, rotation, target} = this;
    hip.position.y += pelvis;
    knee.position.y += pelvis;
    foot.position.y += pelvis;
    solveKnee(hip.position, target, forward, this.thigh, this.shin, bend, axis);

    // Solve in world space, then convert each joint relative to its solved parent.
    this.parent.copy(hip.base).multiply(rotation.copy(hip.world).invert());
    rotation.setFromUnitVectors(axis.subVectors(knee.position, hip.position).normalize(),
      this.sample.subVectors(bend, hip.position).normalize());
    hip.world.premultiply(rotation);
    hip.solved.multiplyQuaternions(this.parent, hip.world);
    rotation.setFromUnitVectors(axis.subVectors(foot.position, knee.position).normalize(),
      this.sample.subVectors(target, bend).normalize());
    knee.world.premultiply(rotation);
    knee.solved.copy(hip.world).invert().multiply(knee.world);
    foot.solved.copy(knee.world).invert().multiply(this.orientation);
  }

  apply(weight: number) {
    this.hip.apply(weight);
    this.knee.apply(weight);
    this.foot.apply(weight);
  }
}

/** One visual controller per explorer. Never writes to the simulation body. */
export function createFootIK(root: Object3D, scale: number, offset: number) {
  const legs: Leg[] = [];
  for (const side of ['R', 'L']) {
    const hip = root.getObjectByName(`leg_joint_${side}_1`);
    const knee = root.getObjectByName(`leg_joint_${side}_2`);
    const ankle = root.getObjectByName(`leg_joint_${side}_3`);
    if (!hip?.parent || !knee || !ankle || knee.parent !== hip || ankle.parent !== knee) return null;
    legs.push(new Leg(hip, knee, ankle, scale, offset, side === 'R' ? 0 : .5));
  }
  const yaw = new Quaternion(), forward = new Vector3(), previous = new Vector3();
  const pelvisBone = legs[0].hip.bone.parent!;
  let weight = 0, pelvis = 0, applied = false;
  return {
    // Undo the last solve before sampling the mixer. Three can omit unchanged tracks.
    restore() {
      if (applied) for (const leg of legs) leg.restore();
      applied = false;
    },
    update(group: Object3D, body: Body, pose: CharacterPose, phase: number, height: HeightAt,
      delta: number, influence = 1) {
      const dt = clamp(delta, 0, .1);
      const active = body.grounded && !body.sliding && pose.state !== 'knocked' && pose.state !== 'victory';
      const target = active ? influence : 0;
      const [x, y, z] = body.position;
      const rise = y - previous.y;
      const distance = Math.hypot(x - previous.x, z - previous.z);
      if (distance > 2 || Math.abs(rise) > 1) {
        weight = pelvis = 0;
        for (const leg of legs) leg.reset();
      } else if (target && weight > .99 && Math.abs(rise) > .08 + distance * .8) {
        // Counter a discrete collision step in the visual root, then ease it out.
        pelvis = clamp(pelvis - rise, -.3, .3);
      }
      previous.set(x, y, z);
      weight += (target - weight) * (1 - Math.exp(-24 * dt));
      if (weight < .001) {
        weight = pelvis = 0;
        for (const leg of legs) leg.reset();
        return;
      }
      pelvisBone.updateWorldMatrix(true, false);
      for (const leg of legs) leg.read();
      if (target > 0) {
        yaw.setFromAxisAngle(UP, body.heading);
        forward.set(0, 0, 1).applyQuaternion(yaw);
        let desired = .14;
        for (const leg of legs) desired = Math.min(desired, leg.place(body, pose, phase, yaw, height, dt));
        pelvis += (Math.max(-.26, desired) - pelvis) * (1 - Math.exp(-28 * dt));
        for (const leg of legs) leg.solve(pelvis, forward);
      } else {
        for (const leg of legs) leg.reset();
      }
      group.position.y += pelvis * weight;
      for (const leg of legs) leg.apply(weight);
      applied = true;
    },
  };
}
