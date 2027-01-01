import {compileHandlingPacks,handlingTier,handlingRewards} from '../src/game/learning/handling';
import {labConcept} from '../src/game/learning/catalog';
import packs from '../src/game/learning/handling-packs.json' with {type:'json'};
import {getSite,type TopicId} from '../src/game/universe/worlds';
import {missionById} from '../src/game/world';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Group, Mesh, Quaternion, SkinnedMesh, Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {avatarPlacement} from '../src/game/avatar';
import {CharacterMachine} from '../src/game/character-state';
import {createFootIK} from '../src/game/foot-ik';
import {createHandIK} from '../src/game/hand-ik';
import {createStride} from '../src/game/stride';
import {createWeaponController,createWeaponView} from '../src/components/WeaponModel';
import {input,lookBy,readSight,setSight,subscribeAim} from '../src/game/input';
import {aimDirection,advancePlayerTimers,createCombat,damagePlayer,equipWeapon,firePlayer,reloadWeapon,stepCombat,unlockWeapon} from '../src/game/combat/engine';
import {RELOAD_SECONDS,WEAPONS} from '../src/game/combat/config';
import type {WeaponId} from '../src/game/combat/types';
import {cameraKick,HANDLING,MAGAZINE,WeaponMotion,canSight,reloadFraction,sightBlend,solveInterval} from '../src/game/weapon-handling';
import {spawnBody,stepBody} from '../src/game/physics';
import {CITY_COVER,type V3} from '../src/game/world';
import {createPrediction,interpolatePlayer,reconcile} from '../src/network/prediction';
import {RealtimeClient} from '../src/network/client';
import {validMove,type NetworkPlayer} from '../src/network/protocol';
import {RoomSimulation} from '../server/simulation';
import {register} from '../server/auth';
import {openDatabase} from '../server/db';
import {Social} from '../server/social';

const data=readFileSync(new URL('../public/assets/explorer.glb',import.meta.url));
const asset=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
const near=(n:number,expected:number,epsilon=.00001)=>assert.ok(Math.abs(n-expected)<epsilon,`${n} expected ${expected} ± ${epsilon}`);
const guns:WeaponId[]=['blaster','plasma','logic'];
const idle={x:0,z:0,yaw:0,run:false,jump:false,boost:false};
function armed(id:WeaponId='plasma') {
  const combat=createCombat();
  for (const name of guns) unlockWeapon(combat,name);
  equipWeapon(combat,id);
  combat.player.energy=100;
  return combat;
}

function explorer() {
  const group=new Group(), root=clone(asset.scene), mount=new Group();
  for(const [name,angle] of [['Skeleton_arm_joint_R',.91],['Skeleton_arm_joint_L__4_',-.91]] as const) {
    const arm=root.getObjectByName(name)!;
    const axis=new Vector3(0,0,1).applyQuaternion(arm.parent!.getWorldQuaternion(new Quaternion()).invert());
    arm.quaternion.premultiply(new Quaternion().setFromAxisAngle(axis,angle));
  }
  const {scale,offset}=avatarPlacement(root), ik=createHandIK(root,scale)!;
  const feet=createFootIK(root,scale,offset)!, stride=createStride(root,asset.animations[0]);
  const hands=['Skeleton_arm_joint_R__3_','Skeleton_arm_joint_L__2_'].map(name=>{
    const wrist=root.getObjectByName(name)!;
    // Independently reconstruct each palm from the measured bind-pose landmark.
    const point=new Vector3(0,-.835,.55).normalize().multiplyScalar(.135/scale)
      .applyQuaternion(wrist.getWorldQuaternion(new Quaternion()).invert());
    const elbow=wrist.parent!, upper=elbow.parent!;
    return {wrist,point,elbow,upper};
  });
  const view=createWeaponController(root,scale)!;
  group.add(root,mount,view.root);
  root.scale.setScalar(scale);
  root.position.y=offset;
  stride.start();
  return {group,root,mount,ik,feet,stride,hands,view};
}

for(const id of guns) test(id+' retains both palm contacts across stride, turn, ADS, crouch, recoil and reload',()=>{
  const {group,root,mount,ik,feet,stride,hands}=explorer();
  const motion=new WeaponMotion(), machine=new CharacterMachine();
  const b=spawnBody([3,0,-7]), c=armed(id), p=c.player;
  const mesh=root.getObjectByProperty('isSkinnedMesh',true) as SkinnedMesh;
  const vertex=new Vector3();
  for(let i=0;i<480;i++) {
    ik.restore();feet.restore();
    const time=10+i/60;
    b.heading=.021*i;
    b.running=i<75;
    b.moving=i<150;
    b.velocityX=b.running?7.7:b.moving?-3.8:0;
    b.crouched=i>=150 && i<245;
    b.aiming=i>100 && i<290;
    b.sliding=i>=290 && i<321;
    if(i===168||i===205||i===245) p.shotAt=time;
    if(i===330 && id==='plasma')p.reloadUntil=time+RELOAD_SECONDS;
    const pitch=.075+.575*Math.sin(i*.07);
    const pose=machine.update(b,p,time,1/60,{aim:b.aiming});
    const phase=stride.update(pose,1/60);
    group.position.set(...b.position);
    group.position.y-=pose.lower;
    group.rotation.set(pose.lean,b.heading,pose.roll,'YXZ');
    feet.update(group,b,pose,phase,()=>0,1/60);
    const lower=root.getObjectByName('leg_joint_L_3')!, ankle=lower.getWorldPosition(new Vector3());
    const stamp=JSON.stringify(b);
    motion.update(b,p,time,1/60,phase,pitch,false);
    ik.apply(group,mount,b.heading,id,motion);
    assert.equal(JSON.stringify(b),stamp);
    const muzzle=mount.localToWorld(new Vector3(0,0,HANDLING[id].muzzle));
    assert.ok(muzzle.y>.08,`barrel at ${muzzle.y} on frame ${i}`);
    near(ankle.distanceTo(lower.getWorldPosition(new Vector3())),0);
    for(const [index,{wrist,point,elbow,upper}] of hands.entries()) {
      const palm=wrist.localToWorld(point.clone());
      const goal=mount.localToWorld((index?motion.support:HANDLING[id].grip).clone());
      near(palm.distanceTo(goal),0,.00001);
      const e=elbow.getWorldPosition(new Vector3());
      near(upper.getWorldPosition(new Vector3()).distanceTo(e),.346,.002);
      near(wrist.getWorldPosition(new Vector3()).distanceTo(e),.269,.003);
      near(wrist.quaternion.length(),1);
      if(i===64 || i===212 || i===375) {
        group.updateMatrixWorld(true);
        mesh.skeleton.update();
        let closest=Infinity;
        for(let n=0;n<mesh.geometry.attributes.position.count;n++) {
          mesh.getVertexPosition(n,vertex).applyMatrix4(mesh.matrixWorld);
          closest=Math.min(closest,vertex.distanceTo(goal));
        }
        assert.ok(closest<.072,`no glove vertices near grip, distance ${closest}`);
      }
    }
  }
  stride.dispose();
});

test('IK can be removed before mixing without accumulating rotations or touching the hips',()=>{
  const {ik,group,mount,root}=explorer(), motion=new WeaponMotion();
  assert.equal(createHandIK(new Group(),1),null);
  assert.equal(createHandIK(root,0),null);
  const b=spawnBody([0,0,0]),p=armed().player;
  const original=new Map<string,Quaternion>();
  root.traverse(n=>{original.set(n.uuid,n.quaternion.clone());});
  for(let i=0;i<50;i++) {
    motion.update(b,p,i/60,1/60,.5,-.4,false);
    ik.apply(group,mount,0,'plasma',motion);
    ik.restore();
    root.traverse(n=>assert.ok(n.quaternion.equals(original.get(n.uuid)!)));
  }
});

test('ADS damping is independent of frame rate with reversible and bounded transitions',()=>{
  for(const fps of [20,30,60,120]) {
    let blend=0;
    for(let frame=0;frame<fps/5;frame++)blend=sightBlend(blend,true,1/fps);
    near(blend,1-Math.exp(-3.4));
    for(let frame=0;frame<fps/5;frame++)blend=sightBlend(blend,false,1/fps);
    near(blend,(1-Math.exp(-3.4))*Math.exp(-2.8));
  }
});

test('weapon priority, shortest-turn inertia, sprint, jumping and reduced motion',()=>{
  const p=armed().player,b=spawnBody([0,0,0]), motion=new WeaponMotion();
  const tick=(t:number)=>motion.update(b,p,t,1/60,.25,.1,false);
  tick(1);assert.equal(motion.state,'draw');
  for(let i=0;i<40;i++)tick(1+i/60);
  assert.equal(motion.state,'ready');
  const before=motion.rotation.clone();
  b.heading=-Math.PI+.002;tick(1.7);
  assert.ok(before.angleTo(motion.rotation)<.01);
  b.heading+=.5;tick(1.72);
  assert.ok(before.angleTo(motion.rotation)>.09);
  b.running=true;tick(2);assert.equal(motion.state,'sprint');
  p.shotAt=2;tick(2.03);assert.equal(motion.state,'hip');
  b.aiming=true;tick(2.1);assert.equal(motion.state,'ads');
  p.reloadUntil=3.6;tick(2.2);assert.equal(motion.state,'reload');
  assert.ok(!canSight(b,p,2.2));
  b.running=b.aiming=false;b.grounded=false;tick(4);assert.equal(motion.state,'lowered');
  p.status='knocked';tick(4.1);assert.equal(motion.state,'stowed');
  p.status='alive';p.shotAt=5;motion.update(b,p,5.03,.05,0,2,true);
  assert.equal(motion.flash,0);assert.ok(motion.recoil>0 && motion.recoil<.43);
});

test('only accepted shots produce a bounded impulse and recovery tied to the weapon profile',()=>{
  for(const id of guns) {
    const s=armed(id),b=spawnBody([0,0,0]), m=new WeaponMotion();
    s.time=5;
    assert.ok(firePlayer(s,[0,0,-1]));
    m.update(b,s.player,5.04,.04,0,0,false);
    assert.ok(m.flash>0&&m.recoil>.8);
    s.time+=.045;
    assert.ok(!firePlayer(s,[0,0,-1]));
    assert.equal(s.player.shotAt,5);
    m.update(b,s.player,5+HANDLING[id].recovery+.01,.1,0,0,false);
    near(m.flash,0);near(m.recoil,0);
    equipWeapon(s,id==='blaster'?'logic':'blaster');
    m.update(b,s.player,5.05,.1,0,0,false);
    assert.equal(m.flash,0);
  }
});

test('reload extracts, carries and reseats the cell before ammo transfer, including a partial refill',()=>{
  const s=armed(),p=s.player, b=spawnBody([0,0,0]),m=new WeaponMotion();
  p.magazine=1;p.reserve=5;s.time=2;
  assert.ok(reloadWeapon(s));
  const tick=(t:number)=>{
    s.time=2+t*RELOAD_SECONDS;
    advancePlayerTimers(s);
    m.update(b,p,s.time,.016,0,0,false);
  };
  tick(.25);near(m.release,1);near(m.magazine.distanceTo(MAGAZINE),0);
  tick(.5);near(reloadFraction(p,s.time),.5);
  assert.ok(m.magazine.y<-.34 && m.magazine.x>.1);
  near(m.support.distanceTo(m.magazine),.036);
  tick(.78);near(m.magazine.distanceTo(MAGAZINE),0);
  tick(.99);near(m.support.distanceTo(HANDLING.plasma.support),0);
  assert.equal(p.magazine,1);assert.equal(p.reserve,5);
  tick(1);assert.equal(p.magazine,6);assert.equal(p.reserve,0);
  assert.equal(m.reload,0);
});

test('empty trigger starts reload and switching or knockout cannot grant rounds',()=>{
  const s=armed(),p=s.player;
  s.time=10;p.magazine=0;
  assert.ok(!firePlayer(s,[0,0,-1]));
  assert.ok(p.reloadUntil>10);
  equipWeapon(s,'logic');
  assert.equal(reloadFraction(p,10.5),0);
  equipWeapon(s,'plasma');reloadWeapon(s);damagePlayer(s,1000);
  s.time=14;advancePlayerTimers(s);
  assert.equal(p.magazine,0);
  assert.equal(p.reserve,24);
});

test('a crouched player keeps hip height through ADS, shots and reload',()=>{
  const b=spawnBody([0,0,0]),p=armed().player,machine=new CharacterMachine();
  b.crouched=true;
  for(let i=0;i<10;i++) machine.update(b,p,1,.1,{aim:true});
  p.shotAt=1;
  near(machine.update(b,p,1,.1).lower,.48);
  p.reloadUntil=2.6;
  near(machine.update(b,p,1.3,.1).lower,.48);
});

test('remote quality tiers decimate complete poses and force a solve on equipment changes',()=>{
  assert.equal(solveInterval(7,'low'),0);
  assert.equal(solveInterval(20,'high'),0);
  assert.ok(solveInterval(15,'low')>solveInterval(15,'medium'));
  assert.ok(solveInterval(27,'medium')<solveInterval(27,'low'));
  const {view,group}=explorer(),b=spawnBody([0,0,0]),p=armed().player;
  const tick=(time:number,pitch:number)=>{
    view.restore();
    view.update(group,b,p,true,time,.016,0,pitch,false,solveInterval(42,'low'));
  };
  tick(1,0);
  const cached=view.root.quaternion.clone();
  tick(1.016,.5);
  assert.ok(view.root.quaternion.equals(cached));
  p.weapon='logic';tick(1.032,.5);
  assert.equal(view.root.children[0].name,WEAPONS.logic.name);
  assert.ok(!view.root.quaternion.equals(cached));
  p.status='dead';tick(1.048,0);
  assert.ok(!view.root.visible);
});

test('receiver geometries are shared, while cell and flash transforms belong to one explorer',()=>{
  const a=createWeaponView(),b=createWeaponView(),m=new WeaponMotion(),s=armed();
  const body=spawnBody([0,0,0]);
  for(const id of guns) {
    equipWeapon(s,id);m.update(body,s.player,1,.05,0,0,false);
    a.update(id,m);b.update(id,m);
    const mesh=a.root.children[0] as Mesh;
    assert.equal(mesh.geometry,(b.root.children[0] as Mesh).geometry);
    assert.equal(mesh.geometry.groups.length,0);
    assert.ok(mesh.geometry.index!.count/3<1000);
    assert.equal(a.root.children[1].visible,id==='plasma');
    near(a.root.children[2].position.z,HANDLING[id].muzzle+.002);
  }
  assert.notEqual(a.root.children[1],b.root.children[1]);
});

test('camera impulse returns exactly to zero, respects ADS, and never feeds input',()=>{
  const c=armed('logic');
  c.time=2;
  const pitch=input.pitch;
  firePlayer(c,[0,0,-1]);
  const kick=cameraKick(c.player,2.05,0,false);
  assert.ok(kick>0&&kick<.03);
  assert.ok(cameraKick(c.player,2.05,1,false)<kick);
  for (const t of [1.9,2,2.4,3]) near(cameraKick(c.player,t,0,false),0);
  near(cameraKick(c.player,2.05,0,true),0);
  equipWeapon(c,'plasma');
  near(cameraKick(c.player,2.05,0,false),0);
  assert.equal(input.pitch,pitch);
});

test('a point-blank shot is swept from behind thin cover, including when crouching',()=>{
  const c=armed('blaster');
  c.enemies=[];
  const wall={id:'screen',x:0,z:16.58,w:3,h:1.12,d:.035};
  assert.ok(firePlayer(c,[0,0,-1],true,[wall]));
  const shot=c.projectiles[0];
  near(shot.position[1],.87);
  assert.ok(shot.position[2]>wall.z);
  stepCombat(c,.02,[wall]);
  assert.equal(shot.active,false);
  c.time=1;
  assert.ok(firePlayer(c,[0,0,-1],false,[wall]));
  near(shot.position[1],1.35);
  stepCombat(c,.02,[wall]);
  assert.ok(shot.active);
});

test('third-person reticle converges from a crouched muzzle on the nearest visible arena target',()=>{
  const c=armed();
  c.enemies=[];
  const eye:V3=[.8,1.1,20], dir:V3=[0,0,-1];
  const player={id:'other',status:'alive',body:spawnBody([.8,0,11])};
  const self={...player,id:'me',body:spawnBody([.8,0,16])};
  const direction=aimDirection(c,eye,dir,[],true,[self,player],'me');
  assert.ok(firePlayer(c,direction,true));
  const shot=c.projectiles[0], t=(11.5-shot.position[2])/shot.velocity[2];
  near(shot.position[0]+shot.velocity[0]*t,.8);
  near(shot.position[1]+shot.velocity[1]*t,1.1);
  const blocked=aimDirection(c,eye,dir,[{id:'wall',x:0,z:14,w:3,h:3,d:.6}],true,[player]);
  assert.ok(blocked[0]>direction[0]);
});

test('touch fire drag and mouse use identical capped aim; reset clears the latched sight',()=>{
  const saved=[input.pitch,input.yaw];
  let calls=0;
  const off=subscribeAim(()=>calls++);
  try {
    input.reset();input.pitch=input.yaw=0;
    lookBy(100,0,1,true);near(input.yaw,-.5);
    input.aim=true;input.aim=true;
    input.aimBlend=1;
    lookBy(100,3000,1,true);near(input.yaw,-.81);near(input.pitch,.65);
    lookBy(0,-3000,1,true);near(input.pitch,-.5);
    setSight(true);
    assert.ok(readSight());
    setSight(false);
    assert.ok(input.aim&&!readSight());
    input.fire=true;
    input.reset();
    assert.ok(!input.aim&&!input.fire&&!input.aimBlend);
    assert.equal(calls,4);
  } finally {off();[input.pitch,input.yaw]=saved;}
});

test('vault and mantle release both arms to traversal and restore weapon control on landing',()=>{
  for(const wall of CITY_COVER) {
    const {view,group,root}=explorer(),p=armed().player;
    const b=spawnBody([wall.x,0,wall.z+wall.d/2+.45]);
    const arm=root.getObjectByName('Skeleton_arm_joint_R')!;
    const before=arm.quaternion.clone();
    view.update(group,b,p,true,1,.05,0,0,false,0);
    assert.ok(view.root.visible&&!arm.quaternion.equals(before));
    let next=stepBody(b,{...idle,jump:true},.05,[wall]);
    assert.ok(next.traversal);
    while(next.traversal) {
      view.restore();
      view.update(group,next,p,true,1,.05,0,0,false,0);
      assert.ok(!view.root.visible&&arm.quaternion.equals(before));
      next=stepBody(next,idle,.05,[wall]);
    }
    view.update(group,next,p,true,2,.05,0,0,false,0);
    assert.ok(view.root.visible);
    view.restore();
    view.update(group,next,p,false,2,.05,0,0,false,0);
    assert.ok(!view.root.visible&&arm.quaternion.equals(before));
  }
});

test('optional signed pitch is bounded, backwards-compatible, armed-only and interpolated',()=>{
  for(const pitch of [-51,66,1.4,NaN,Infinity,'1',null]) assert.ok(!validMove({...idle,pitch}));
  for(const pitch of [undefined,-50,0,65]) assert.ok(validMove({...idle,pitch}));
  const body=spawnBody([0,0,0]);
  assert.equal(stepBody(body,{...idle,pitch:55},.05,[]).pitch,undefined);
  const prediction=createPrediction({world:'dbms',mode:'armed'});
  const a=prediction.step(body,{...idle,pitch:-40},1);
  const b=prediction.step(a,{...idle,pitch:20},2);
  const remote=interpolatePlayer({body:a} as NetworkPlayer,{body:b} as NetworkPlayer,.5);
  assert.equal(remote.body.pitch,-10);
  assert.equal(prediction.step(b,idle,3).pitch,20);
  assert.equal(a.pitch,-40);
});

test('authoritative snapshots, prediction and replay share quantized pitch and combat timing',async()=>{
  const db=await openDatabase(undefined,'memory://');
  try {
    const {profile}=await register(db,'GripUser','Grip-test-password!');
    const room=new RoomSimulation({
      id:'ik',owner:profile.id,mode:'combat',world:'dbms',name:'Arm test',topic:'general',
      privacy:'private',capacity:2,status:'waiting',count:0,
    },db,new Social(db,()=>true),()=>{});
    const actor=await room.add(profile),c=actor.combat;
    unlockWeapon(c,'plasma');
    const client=new RealtimeClient();
    client.status='connected';client.userId=profile.id;
    client.snapshot=structuredClone(room.snapshot(profile.id));client.body=structuredClone(actor.body);
    const seed=structuredClone(actor.body);
    for (const pitch of [23,23,23,-17,-17,-17]) client.predict(1/60,{...idle,pitch,aim:true});
    assert.deepEqual(client.pending.map(c=>c.input.pitch),[23,undefined,undefined,-17,undefined,undefined]);
    room.input(profile.id,client.pending);
    room.tick();room.tick();
    assert.deepEqual(client.body,actor.body);
    assert.deepEqual(reconcile(seed,client.pending,createPrediction({world:'dbms',mode:'armed'})),actor.body);
    assert.throws(()=>room.input(profile.id,[{seq:7,input:{...idle,pitch:900}}]),/Invalid/);
    await room.action(profile.id,'fire',{direction:[0,0,-1]});
    await room.action(profile.id,'reload',{});
    const remote=room.snapshot(profile.id).players[0];
    assert.equal(remote.body.pitch,-17);
    assert.equal(remote.weapon,'plasma');
    assert.equal(remote.pose!.shotAt,c.player.shotAt);
    assert.equal(remote.pose!.reloadUntil,c.time+RELOAD_SECONDS);
    const wall=CITY_COVER[1];
    actor.body=spawnBody([wall.x,0,wall.z+wall.d/2+.48]);
    room.input(profile.id,[{seq:7,input:{...idle,jump:true}}]);
    room.tick();
    assert.equal(actor.body.traversal?.kind,'mantle');
    assert.equal(c.player.reloadUntil,0);
    assert.equal(c.player.magazine,11);
    await assert.rejects(room.action(profile.id,'reload',{}),/Finish climbing/);
  } finally {await db.close();}
});

test('campaign handling links resolve to actual labs and landmarks without minting gear or mastery offline',()=>{
  const p=createCombat().player;
  for(const pack of packs)for(const link of pack.links) {
    const tool=link.tool as WeaponId;
    const lab=labConcept(link.concept)!;
    assert.equal(lab.world,pack.zone);
    const site=pack.zone==='dbms'?missionById('join'):getSite(link.landmark as TopicId);
    assert.deepEqual(lab.position,site.position);
    assert.equal(link.name,'title' in site?site.title:site.name);
    assert.equal(handlingRewards.goal(tool,pack.zone)?.concept,link.concept);
    assert.equal(handlingTier(p,tool),0);
    handlingRewards.restoreSolo(p,[link.ledger,link.ledger,'lab:'+link.concept]);
    assert.equal(handlingTier(p,tool),1);
    handlingRewards.complete(p,link.landmark);
    assert.equal(handlingTier(p,tool),1);
  }
  assert.deepEqual(p.owned,[]);
  for(const tool of guns)assert.equal(handlingTier(p,tool),1);
});

test('data-only subject packs reuse tools, reject conflicting ids and never stack rewards',()=>{
  const link={concept:'example-queue',landmark:'example-lab',name:'Queue Lab',ledger:'example:queue',tool:'plasma'};
  const pack={version:1,subject:'Example subject',zone:'example',links:[link]};
  const registry=compileHandlingPacks([...packs,pack]);
  assert.equal(registry.goal('plasma','example')?.name,'Queue Lab');
  const p=armed().player;
  registry.complete(p,'unregistered');
  assert.equal(handlingTier(p,'plasma'),0);
  registry.complete(p,'lab:example-queue');
  assert.equal(handlingTier(p,'plasma'),1);
  registry.master(p,link.concept);
  registry.complete(p,'scheduling');
  assert.equal(handlingTier(p,'plasma'),2);
  assert.equal(handlingTier(p,'logic'),0);
  assert.throws(()=>compileHandlingPacks([pack,pack]),/Duplicate/);
  assert.throws(()=>compileHandlingPacks([{...pack,version:2}]),/Invalid/);
  for(const tool of ['unknown','constructor','__proto__']) {
    assert.throws(()=>compileHandlingPacks([{...pack,links:[{...link,tool}]}]),/Invalid/);
  }
});

test('first clear and mastery steady the visual pose while leaving aim, projectile and cooldown unchanged',()=>{
  const motion=(level:number)=>{
    const c=armed('plasma'),b=spawnBody([1,0,1]),m=new WeaponMotion();
    if(level>=1)handlingRewards.complete(c.player,'scheduling');
    if(level===2)handlingRewards.master(c.player,'cpu-scheduling');
    c.time=8;
    assert.ok(firePlayer(c,[0,.12,-1]));
    b.velocityZ=4;
    m.update(b,c.player,8.03,.03,.25,.1,false);
    return {recoil:m.recoil,sway:m.palm.x+.124,kick:cameraKick(c.player,8.03,.4,false),
      shot:c.projectiles[0],cooldown:c.player.nextShot,magazine:c.player.magazine};
  };
  const {recoil,sway,...base}=motion(0);
  assert.ok(recoil>0&&sway>0);
  for(const level of [1,2]) {
    const {recoil:r,sway:s,...rest}=motion(level);
    near(r/recoil,1-level*.1);
    near(s/sway,1-level*.1);
    assert.deepEqual(rest,base);
  }
});

test('glove poses track the trigger and moving cell, and leave the original mesh intact on stow or LOD',()=>{
  const {view,group,root}=explorer(),p=armed().player,b=spawnBody([0,0,0]);
  const mesh=root.getObjectByProperty('isSkinnedMesh',true) as SkinnedMesh,original=mesh.geometry;
  const right=view.root.getObjectByName('TriggerGlove') as Mesh;
  const left=view.root.getObjectByName('SupportGlove') as Mesh;
  const cell=view.root.getObjectByName('PlasmaCell') as Mesh;
  const tick=(time:number,interval=0)=>{
    view.restore();
    view.update(group,b,p,true,time,1/60,0,.1,false,interval);
  };
  p.shotAt=1;tick(1.04);
  assert.ok(mesh.geometry.index!.count<original.index!.count);
  assert.equal(mesh.geometry.attributes.position,original.attributes.position);
  assert.equal(right.morphTargetInfluences![0],1);
  near(left.position.distanceTo(HANDLING.plasma.support),0);
  for(const glove of [left,right]){
    assert.ok(glove.geometry.index!.count/3<800);
    for(const target of glove.geometry.morphAttributes.position) {
      assert.equal(target.count,glove.geometry.attributes.position.count);
      assert.ok(Array.from(target.array).every(Number.isFinite));
    }
  }
  p.reloadUntil=2+RELOAD_SECONDS;
  tick(2.8);
  near(right.morphTargetInfluences![0],0);
  near(left.morphTargetInfluences![0],1);
  near(left.position.distanceTo(cell.position),.036);
  near(left.rotation.x,cell.rotation.x);
  tick(3.62);
  near(left.position.distanceTo(HANDLING.plasma.support),0);
  tick(4,1/6);
  assert.equal(mesh.geometry,original);
  assert.ok(!left.visible&&!right.visible);
  tick(4.1);
  assert.ok(left.visible&&right.visible);
  p.status='knocked';tick(4.2);
  assert.equal(mesh.geometry,original);
  assert.ok(!view.root.visible);
});

test('slow frames show a fresh shot once, with no stale, future or reduced-motion flash',()=>{
  const motion=new WeaponMotion(),p=armed().player,b=spawnBody([0,0,0]);
  const sample=(time:number,reduced=false)=>{
    motion.update(b,p,time,.1,0,0,reduced);
    return motion.flash;
  };
  p.shotAt=4;
  assert.equal(sample(3.95),0);
  assert.ok(sample(4.1)>.5);
  assert.equal(sample(4.11),0);
  p.shotAt=5;
  assert.equal(sample(5.5),0);
  p.shotAt=6;
  assert.equal(sample(6.1,true),0);
  assert.equal(sample(6.11),0);
});
