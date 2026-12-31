import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {CharacterMachine} from '../src/game/character-state';
import {createCombat, unlockWeapon} from '../src/game/combat/engine';
import {input, movementInput} from '../src/game/input';
import {gait, haltMovement, RUN_SPEED, WALK_SPEED, type MovementMode} from '../src/game/locomotion';
import {intersects, spawnBody, stepBody, type Body, type MoveInput} from '../src/game/physics';
import {createStride} from '../src/game/stride';
import {register} from '../server/auth';
import {openDatabase} from '../server/db';
import {RoomSimulation} from '../server/simulation';
import {Social} from '../server/social';
import {RealtimeClient} from '../src/network/client';
import {createPrediction, interpolatePlayer, predictionFor, reconcile} from '../src/network/prediction';
import {validMove, type NetworkPlayer} from '../src/network/protocol';

const start = () => spawnBody([0, 0, 17]);
const walk: MoveInput = {x: 0, z: -1, yaw: 0, run: false, boost: false, jump: false};
const sprint = {...walk, run: true};
const idle = {...walk, z: 0};
const speed = (b: Body) => Math.hypot(b.velocityX ?? 0, b.velocityZ ?? 0);
const near = (actual: number, expected: number, epsilon = 1e-8) =>
  assert.ok(Math.abs(actual - expected) < epsilon, `${actual} should be within ${epsilon} of ${expected}`);

function advance(body: Body, control: MoveInput, frames: number, fps = 60, mode: MovementMode = 'free') {
  for (let i = 0; i < frames; i++) body = stepBody(body, control, 1 / fps, [], undefined, mode);
  return body;
}

test('walk, sprint, walk and idle ramp continuously with bounded stopping distance', () => {
  const initial = start();
  let b = advance(initial, walk, 1);
  near(speed(b), 1);
  near(17 - b.position[2], .5 / 60);
  assert.deepEqual(initial, start());
  b = advance(b, walk, 5);
  near(speed(b), WALK_SPEED);
  b = advance(b, sprint, 1);
  assert.ok(b.running && speed(b) > WALK_SPEED && speed(b) < RUN_SPEED);
  b = advance(b, sprint, 6);
  near(speed(b), RUN_SPEED);
  b = advance(b, walk, 1);
  assert.ok(speed(b) > WALK_SPEED && speed(b) < RUN_SPEED);
  b = advance(b, walk, 5);
  assert.ok(!b.running);
  const stop = b.position[2];
  b = advance(b, idle, 1);
  assert.ok(b.moving && speed(b) < WALK_SPEED);
  b = advance(b, idle, 4);
  near(stop - b.position[2], .1225);
  assert.ok(!b.moving && !b.running);
  assert.deepEqual(advance(b, idle, 60).position, b.position);
});

test('acceleration, steering, reversal and braking agree at 10 through 120 Hz', () => {
  function route(fps: number) {
    let b = start();
    for (const cmd of [walk, sprint, {...sprint,x:1}, {...sprint,x:-1,z:1}, idle]) {
      b = advance(b, cmd, fps / 5, fps);
    }
    return b;
  }
  const reference = route(60);
  for (const fps of [10, 20, 30, 90, 120]) {
    const b = route(fps);
    near(b.position[0], reference.position[0]);
    near(b.position[2], reference.position[2]);
    near(b.heading, reference.heading);
    near(speed(b), 0);
  }
});

test('dead zone, partial stick, diagonal and boosted travel retain their speed budgets', () => {
  assert.deepEqual(advance(start(), {...idle,x:.079}, 10).position, start().position);
  near(speed(advance(start(), {...idle,x:.5}, 20)), WALK_SPEED / 2);
  for (const frames of [1, 4, 20]) {
    near(speed(advance(start(), {...sprint,x:1}, frames)), speed(advance(start(), sprint, frames)));
  }
  near(speed(advance(start(), {...sprint,x:1,boost:true}, 24)), RUN_SPEED * 1.45);
  near(speed(advance(start(), {...sprint,crouch:true}, 12)), 2.2);
});

test('mixed arrow, WASD and touch input is bounded before it reaches the wire', () => {
  try {
    input.keys.add('KeyD').add('ArrowRight').add('ArrowUp').add('ShiftRight');
    input.stick = {x: 1, z: 0};
    const command = movementInput(true);
    assert.ok(command.run && validMove(command));
    near(Math.hypot(command.x, command.z), 1);
    near(command.x / command.z, -2);
    assert.deepEqual(movementInput(false), {...idle,aim:false,crouch:false,slide:false});
  } finally { input.reset(); }
});

test('free turns cross the wrap by the short arc and aim holds camera heading', () => {
  const b = stepBody({...start(),heading:Math.PI-.02}, {...walk,x:-.1}, 1/60, []);
  assert.ok(b.heading > Math.PI-.02 && b.heading < Math.PI+.1);
  const east = advance(start(), {...idle,x:1}, 30);
  near(east.heading, Math.PI / 2, .001);
  near(gait(east).forward, 1, .001);
  const aim = advance(east, {...idle,yaw:-.7,aim:true}, 1);
  near(aim.heading, Math.PI - .7);
});

test('all eight directions blend relative to facing, including after rotating the camera', () => {
  for (const yaw of [0, Math.PI/2, -2.7]) {
    for (const x of [-1,0,1]) for (const z of [-1,0,1]) {
      const b = advance(start(), {...walk,x,z,yaw}, 15, 60, 'armed');
      const total = Math.max(1, Math.abs(x)+Math.abs(z));
      near(gait(b).forward, -z / total);
      near(gait(b).right, x / total);
      near(b.heading, yaw + Math.PI);
    }
  }
});

test('pushing into thin cover clears blocked momentum and preserves tangential travel', () => {
  const wall = {id:'cover', x:1, z:14, w:.04, d:30, h:4};
  let b = start();
  for (let i=0; i<50; i++) {
    b = stepBody(b, {...sprint,x:1,boost:true}, 1/60, [wall]);
    assert.ok(b.position[0] < 1 && !intersects(b.position[0], b.position[2], wall));
  }
  near(b.velocityX!, 0);
  assert.ok(b.velocityZ! < -4);
  const after = advance(b, idle, 10);
  near(after.position[0], b.position[0]);
  const blocked = stepBody(b, {...idle,x:1}, .1, [wall]);
  assert.ok(!blocked.running);
});

test('pause, incapacitation and respawn cancel carried motion and slide', () => {
  const slide = stepBody(start(), {...sprint,slide:true}, 1/60, []);
  assert.ok(slide.sliding && slide.moving);
  const disabled = advance(slide, {...sprint,slide:true,jump:true}, 5, 60, 'disabled');
  assert.deepEqual(disabled.position, slide.position);
  assert.ok(!disabled.sliding && !disabled.moving && disabled.grounded);
  haltMovement(slide);
  assert.deepEqual(advance(slide, idle, 10).position, slide.position);
  const fresh = spawnBody([2,0,4], slide.heading);
  assert.deepEqual(advance(fresh, idle, 10).position, [2,0,4]);
});

test('pending commands replay from mid-ramp snapshots including armed facing and braking', () => {
  const snapshot = advance(start(), sprint, 3, 60, 'armed');
  const commands = [sprint, {...sprint,x:1}, {...walk,yaw:.5}, {...idle,yaw:.7}];
  const pending = commands.map((input,i)=>({seq:i+4,input}));
  const replay = reconcile(snapshot,pending,createPrediction({world:'os',mode:'armed'}));
  const direct = commands.reduce((b,c)=>advance(b,c,1,60,'armed'), snapshot);
  assert.deepEqual(replay, direct);
  assert.deepEqual(reconcile(snapshot,pending,createPrediction({world:'os',mode:'disabled'})).position,snapshot.position);
});

test('observers blend velocity to rest without dragging a teleported avatar', () => {
  const a = {body:advance(start(),sprint,12)} as NetworkPlayer;
  const b = {body:start()} as NetworkPlayer;
  const half = interpolatePlayer(a,b,.5).body;
  near(speed(half), RUN_SPEED / 2);
  assert.ok(half.moving && !half.running);
  assert.equal(interpolatePlayer(a,b,1).body.moving,false);
  const remote = {...b,body:spawnBody([19,0,10])};
  assert.equal(interpolatePlayer(a,remote,.5),remote);
});

test('gait blends through sprint, backpedal, diagonal and idle under combat actions', () => {
  const machine = new CharacterMachine(), p = createCombat().player;
  const walkBody = advance(start(),walk,12);
  const walking = machine.update(walkBody,p,10,.1).speed;
  const run = machine.update(advance(walkBody,sprint,12),p,10,.1);
  assert.ok(run.speed > walking && run.lean > 0);
  const back = advance(start(), {...walk,x:1,z:1}, 12, 60, 'armed');
  p.shotAt = 10;
  for (let i=0; i<6; i++) machine.update(back,p,10,.1);
  assert.equal(machine.state,'shoot');
  near(machine.pose.backward,.5,.001);
  near(machine.pose.right,.5,.001);
  for (let i=0; i<6; i++) machine.update(start(),p,11,.1);
  near(machine.pose.speed,0,.001);
  assert.equal(machine.state,'idle');
});

test('reduced motion removes movement tilt and landing expires with a paused combat clock', () => {
  const machine = new CharacterMachine(), p = createCombat().player;
  const b = advance(start(), {...sprint,x:1}, 12, 60, 'armed');
  const pose = machine.update(b,p,10,.1,{reducedMotion:true});
  near(pose.roll,0);
  near(pose.lean,0);
  assert.ok(pose.right>0);
  machine.update({...b,grounded:false},p,10,.1);
  assert.equal(machine.update(b,p,10,.1).state,'land');
  for(let i=0;i<3;i++)machine.update(b,p,10,.1);
  assert.equal(machine.state,'sprint');
});

test('the bundled skeleton plants the right foot in opposite directions for each gait', async () => {
  const data = readFileSync(new URL('../public/assets/explorer.glb',import.meta.url));
  const {scene,animations} = await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
  const foot = scene.getObjectByName('leg_joint_R_3')!;
  for (const key of ['forward','backward','left','right'] as const) {
    const stride = createStride(scene,animations[0]);
    const pose = {...new CharacterMachine().pose,[key]:1,speed:1};
    stride.start();
    stride.update(pose,0);
    const before = foot.getWorldPosition(new Vector3());
    stride.update(pose,.2);
    const delta = foot.getWorldPosition(new Vector3()).sub(before);
    // During stance the foot travels opposite the character relative to its root.
    if (key==='forward') assert.ok(delta.z < -.1);
    if (key==='backward') assert.ok(delta.z > .1);
    if (key==='left') assert.ok(delta.x < -.04);
    if (key==='right') assert.ok(delta.x > .04);
    stride.dispose();
  }
});

test('live prediction, replay and an authoritative room agree across boost expiry and disconnect', async () => {
  const db = await openDatabase(undefined,'memory://');
  try {
    const {profile} = await register(db,'MovementUser','Movement-test-password!');
    const room = new RoomSimulation({
      id:'training',owner:profile.id,mode:'learning',world:'os',name:'Training',
      topic:'general',privacy:'private',capacity:2,status:'waiting',count:0,
    },db,new Social(db,()=>true),()=>{});
    const player = await room.add(profile);
    unlockWeapon(player.combat,'blaster');
    player.combat.player.speedUntil = .075;
    const client = new RealtimeClient();
    client.status = 'connected';
    client.userId = profile.id;
    client.snapshot = structuredClone(room.snapshot(profile.id));
    client.body = structuredClone(player.body);
    const seed = client.snapshot.players[0].body;
    const prediction = predictionFor(client.snapshot);
    for (const control of [sprint,sprint,{...sprint,x:1,yaw:.45},{...walk,x:-1,yaw:.2}]) {
      for (let i=0; i<3; i++) client.predict(1/60, control);
      room.input(profile.id,client.pending.slice(-3));
      room.tick();
      assert.equal(player.ack,client.pending.length);
      assert.deepEqual(client.body,player.body);
      assert.deepEqual(reconcile(seed,client.pending,prediction),player.body);
    }
    // One missing batch must neither add displacement nor restart acceleration.
    const waiting = structuredClone(player.body);
    room.tick();
    assert.deepEqual(player.body.position,waiting.position);
    near(speed(player.body),speed(waiting));
    const resume = [1,2,3].map(offset=>({seq:player.ack+offset,input:walk}));
    room.input(profile.id,resume);
    room.tick();
    assert.deepEqual(player.body,advance(waiting,walk,3,60,'armed'));
    const stationary = player.body.position;
    room.tick();room.tick();room.tick();
    assert.deepEqual(player.body.position,stationary);
    near(speed(player.body),0);
    room.input(profile.id,[1,2,3].map(offset=>({seq:player.ack+offset,input:sprint})));
    room.tick();
    assert.ok(speed(player.body)>0);
    const before = player.body.position;
    player.disconnectedAt = room.time;
    room.tick();
    assert.deepEqual(player.body.position,before);
    assert.equal(speed(player.body),0);
  } finally { await db.close(); }
});
