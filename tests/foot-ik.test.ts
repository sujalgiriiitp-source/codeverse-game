import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Group, Quaternion, Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {avatarPlacement} from '../src/game/avatar';
import {CharacterMachine} from '../src/game/character-state';
import {createCombat} from '../src/game/combat/engine';
import {FootGround, sampleSupport, type HeightAt} from '../src/game/foot-ground';
import {createFootIK, remoteIKWeight, solveKnee} from '../src/game/foot-ik';
import {spawnBody, stepBody} from '../src/game/physics';
import {createStride} from '../src/game/stride';

const data = readFileSync(new URL('../public/assets/explorer.glb', import.meta.url));
const asset = await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength), '');
const up = new Vector3(0, 1, 0);
const flat = () => 0;
const near = (actual: number, expected: number, epsilon = .001) =>
  assert.ok(Math.abs(actual - expected) < epsilon, `${actual} expected ${expected} ± ${epsilon}`);

// Use the shipping skeleton, pose selector and mixer. Measure the resulting
// ankle transforms independently of the solver's intermediate targets.
function explorer() {
  const root = clone(asset.scene), group = new Group();
  const {scale, offset} = avatarPlacement(root);
  const stride = createStride(root, asset.animations[0]);
  const ik = createFootIK(root, scale, offset)!;
  const body = spawnBody([0, 0, 0], 0);
  const player = createCombat().player, machine = new CharacterMachine();
  group.add(root);
  root.scale.setScalar(scale);
  root.position.y = offset;
  const feet = ['R', 'L'].map(side => {
    const ankle = root.getObjectByName(`leg_joint_${side}_3`)!;
    const shin = ankle.parent!, base = shin.quaternion.clone();
    const inverse = ankle.getWorldQuaternion(new Quaternion()).invert();
    const sole = ankle.getWorldPosition(new Vector3()).y;
    return {ankle, shin, base, inverse, sole};
  });
  stride.start();
  let samples = 0;
  function frame(ground: HeightAt = flat, influence = 1, dt = 1 / 60) {
    ik.restore();
    for (const f of feet) f.shin.quaternion.copy(f.base);
    const pose = machine.update(body, player, 10, dt, {aim:body.aiming});
    const phase = stride.update(pose, dt);
    for (const f of feet) {
      f.base.copy(f.shin.quaternion);
      f.shin.rotation.x += pose.knee;
    }
    group.position.fromArray(body.position);
    group.position.y -= pose.lower;
    group.rotation.set(pose.lean, body.heading, pose.roll, 'YXZ');
    const before = group.position.y;
    if (influence >= 0) ik.update(group, body, pose, phase, (x,z)=>{samples++;return ground(x,z);}, dt, influence);
    group.updateMatrixWorld(true);
    const contact = feet.map(f => {
      const p = f.ankle.getWorldPosition(new Vector3());
      const normal = up.clone().applyQuaternion(f.ankle.getWorldQuaternion(new Quaternion()).multiply(f.inverse));
      return {p, normal, error:(p.y - ground(p.x,p.z)) * normal.y - f.sole};
    });
    return {contact, phase, state:pose.state, pelvis:group.position.y - before};
  }
  function settle(ground: HeightAt = flat, influence = 1) {
    for (let i = 0; i < 35; i++) frame(ground, influence);
    return frame(ground, influence);
  }
  return {body, player, frame, settle, group, root, ik, samples:()=>samples};
}

test('ground sampling follows both forest slopes, the JOIN ramp and its upper floor', () => {
  const ground = new FootGround(), normal = new Vector3();
  ground.world = 'dsa';
  near(sampleSupport(ground.height,0,-13,-1.5,normal),-1.5);
  near(normal.angleTo(new Vector3(0,1,-.5)),0);
  near(sampleSupport(ground.height,0,-24,-1.5,normal),-1.5);
  near(normal.angleTo(new Vector3(0,1,.75)),0);
  ground.world = 'dbms';
  ground.adventure = {mission:'join-infiltration',routeOpen:false};
  ground.bodyY = 1.5;
  near(sampleSupport(ground.height,14,-23,1.5,normal),1.48 + .075 * Math.sqrt(1.25));
  near(normal.angleTo(new Vector3(0,1,.5)),0);
  ground.bodyY = 3;
  near(ground.height(18,-26),2.95);
  ground.bodyY = 0;
  near(ground.height(18,-26),0);
});

test('lift riders, raised adventure paths and flat arenas select the correct surface', () => {
  const ground = new FootGround();
  ground.world = 'dsa';
  ground.bodyY = 2.2;
  near(ground.height(-11,0),2.2);
  ground.bodyY = 0;
  near(ground.height(-11,0),0);
  ground.adventure = {mission:'array-rescue',routeOpen:true};
  near(ground.height(-13,8),.24);
  near(ground.height(-13,10.5),.24);
  near(ground.height(-13,10.7),0);
  near(ground.height(-13,6.1),0);
  ground.flat = true;
  near(ground.height(-13,8),0);
  near(ground.height(0,-13),0);
});

test('tread edges stay level and cliffs or missing samples cannot stretch the leg', () => {
  const normal = new Vector3();
  const stairs = (x:number) => Math.floor(x/.3)*.18;
  near(sampleSupport(stairs,.31,0,.18,normal),.18);
  near(normal.angleTo(up),0);
  for (const invalid of [NaN, Infinity, -3, 4]) {
    near(sampleSupport(()=>invalid,0,0,1,normal),1);
    near(normal.angleTo(up),0);
  }
  near(sampleSupport((x,z)=>x*.2+z*.4,0,0,0,normal),0);
  near(normal.angleTo(new Vector3(-.2,1,-.4)),0);
});

test('analytic knees preserve segment lengths at reach limits and singularities', () => {
  const hip = new Vector3(), forward = new Vector3(0,0,1);
  const knee = new Vector3(), axis = new Vector3();
  for (const target of [new Vector3(),new Vector3(0,-4,0),forward.clone(),new Vector3(.1,-.42,.2)]) {
    solveKnee(hip,target,forward,.38,.4,knee,axis);
    near(hip.distanceTo(knee),.38);
    near(knee.distanceTo(target),.4);
    assert.ok(target.length()<.78 && target.length()>.02);
    assert.ok(knee.z>=0);
  }
  assert.equal(createFootIK(new Group(),1,0),null);
});

test('idle, crouch, aim and combat poses keep soles grounded without moving the body', () => {
  const {body,player,settle} = explorer();
  function check(state:string) {
    const snapshot = structuredClone(body);
    const frame = settle();
    assert.equal(frame.state,state);
    for (const foot of frame.contact) {
      near(foot.error,0);
      near(foot.normal.angleTo(up),0);
    }
    assert.deepEqual(body,snapshot);
  }
  check('idle');
  body.crouched = true;
  check('crouch');
  body.crouched = false;
  body.aiming = true;
  check('aim');
  player.shotAt = 10;
  check('shoot');
  player.reloadUntil = 12;
  check('reload');
});

test('both feet align across a slope at arbitrary headings and the pelvis follows the lower foot', () => {
  const {body,settle} = explorer();
  const surface = (x:number,z:number) => .5*x-.3*z;
  for (const heading of [0,.8,Math.PI/2,Math.PI,-2.1]) {
    body.heading = heading;
    const frame = settle(surface);
    for (const foot of frame.contact) {
      near(foot.error,0);
      near(foot.normal.angleTo(new Vector3(-.5,1,.3)),0);
    }
    if (!heading) assert.ok(frame.pelvis<-.01 && frame.pelvis>-.1);
  }
});

test('feet can rest on separate treads and a discrete 24 cm step is eased at the hips', () => {
  const {body,frame,settle,group} = explorer();
  const stairs = (x:number) => x<0 ? 0 : .24;
  settle();
  body.position[1] = .24;
  frame(stairs);
  assert.ok(group.position.y>0 && group.position.y<.14);
  const standing = settle(stairs);
  near(standing.contact[1].p.y-standing.contact[0].p.y,.24);
  for (const foot of standing.contact) {
    near(foot.error,0);
    near(foot.normal.angleTo(up),0);
  }
  assert.ok(standing.pelvis<-.2 && standing.pelvis>=-.26);
  body.position[0] = .5;
  near(settle(stairs).pelvis,0);
});

for (const [name,vx,vz] of [
  ['walk',0,4.2],['sprint',0,7.8],['strafe left',4.2,0],['strafe right',-4.2,0],
  ['backward',0,-4.2],['diagonal',3,3],
] as const) {
  test(`${name} reduces world-space slip during the planted part of both strides`, () => {
    function measure(enabled:boolean) {
      const {body,frame} = explorer();
      Object.assign(body,{moving:true,running:vz>5,velocityX:vx,velocityZ:vz});
      let previous = frame(flat,enabled?1:-1), slip = 0, count = 0;
      for (let i=0; i<240; i++) {
        body.position[0] += vx/60;
        body.position[2] += vz/60;
        const current = frame(flat,enabled?1:-1);
        const phase = current.phase % .5;
        if (i>60 && phase>=.035 && phase<=.075) {
          const side = current.phase<.5 ? 0 : 1;
          const foot = current.contact[side], last = previous.contact[side];
          slip += Math.hypot(foot.p.x-last.p.x,foot.p.z-last.p.z);
          count++;
          if (enabled) near(foot.error,0,.012);
        }
        previous = current;
      }
      assert.ok(count>10);
      return slip/count;
    }
    assert.ok(measure(true)<measure(false)*.5);
  });
}

test('jump, slide, knockout and return to ground blend instead of leaving a stale solve', () => {
  const {body,frame,settle,player,samples} = explorer();
  const slope = (x:number) => x*.5;
  const initial = settle(slope).contact[0].normal.angleTo(up);
  body.grounded = false;
  const first = frame(slope).contact[0].normal.angleTo(up);
  assert.ok(first>0 && first<initial);
  settle(slope);
  body.grounded = true;
  body.sliding = true;
  const before = samples();
  settle(slope);
  body.sliding = false;
  player.status = 'knocked';
  const surfaceNormal = new Vector3(-.5,1,0).normalize();
  const knocked = settle(slope).contact[0].normal.angleTo(surfaceNormal);
  assert.equal(samples(),before);
  player.status = 'alive';
  const firstGrounded = frame(slope).contact[0].normal.angleTo(surfaceNormal);
  assert.ok(firstGrounded > .1 && firstGrounded < knocked);
  near(settle(slope).contact[0].normal.angleTo(surfaceNormal),0);
});

test('remote distance fades with quality and distant rigs stop probing terrain', () => {
  assert.equal(remoteIKWeight(6,'low'),1);
  near(remoteIKWeight(11,'low'),.5);
  assert.equal(remoteIKWeight(16,'low'),0);
  assert.equal(remoteIKWeight(16,'medium'),1);
  assert.equal(remoteIKWeight(16,'high'),1);
  const {settle,frame,samples} = explorer();
  settle();
  const before = samples();
  settle(flat,0);
  assert.equal(samples(),before);
  frame();
  assert.equal(samples()-before,10);
});

test('mixer restoration is drift-free and teleports discard the previous support', () => {
  const {root,frame,body,settle,ik} = explorer();
  const bone = root.getObjectByName('leg_joint_R_1')!;
  const rotation = bone.quaternion.clone();
  const slope = (x:number) => .6*x;
  const first = settle(slope);
  for (let i=0; i<180; i++) frame(slope);
  near(frame(slope).contact[0].p.distanceTo(first.contact[0].p),0);
  ik.restore();
  near(rotation.angleTo(bone.quaternion),0);
  body.position = [20,0,-10];
  const fresh = frame();
  near(fresh.pelvis,0);
  near(fresh.contact[0].normal.angleTo(up),0);
});

test('sprint release eases the planted foot back to idle across different stride phases', () => {
  const {body,frame} = explorer();
  const control = {x:0,z:-1,yaw:0,boost:false,run:true,jump:false};
  let worst = 0;
  for (let n=0; n<12; n++) {
    body.position = [0,0,0];
    let previous = frame();
    for (let i=0; i<64; i++) {
      const moving = i<32+n;
      const wasMoving = body.moving;
      Object.assign(body,stepBody(body,moving?control:{...control,z:0,run:false},1/60,[],undefined,'armed'));
      const current = frame();
      if (!body.moving && wasMoving) {
        for (let side=0; side<2; side++) {
          worst = Math.max(worst,previous.contact[side].p.distanceTo(current.contact[side].p));
        }
      }
      previous = current;
    }
  }
  assert.ok(worst>0 && worst<.115,`largest release step was ${worst} m`);
});
