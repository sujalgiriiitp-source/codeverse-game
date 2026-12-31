import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Group,Quaternion,SkinnedMesh,Vector3} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {register} from '../server/auth';
import {openDatabase} from '../server/db';
import {RoomSimulation} from '../server/simulation';
import {Social} from '../server/social';
import {ARENA_WALLS} from '../src/game/arena/map';
import {avatarPlacement} from '../src/game/avatar';
import {CharacterMachine} from '../src/game/character-state';
import {createCombat,unlockWeapon} from '../src/game/combat/engine';
import {createFootIK} from '../src/game/foot-ik';
import {intersects,spawnBody,stepBody,type Body,type MoveInput} from '../src/game/physics';
import {createTraversalPose} from '../src/game/traversal-pose';
import {CITY_COVER,GATE_COLLIDER,STATIC_COLLIDERS,type Collider} from '../src/game/world';
import {createPrediction,interpolatePlayer,reconcile} from '../src/network/prediction';
import type {NetworkPlayer} from '../src/network/protocol';

const idle:MoveInput={x:0,z:0,yaw:0,run:false,jump:false,boost:false};
const jump={...idle,jump:true}, walk={...idle,z:-1};
const [rail,crate]=CITY_COVER;
const front=(c:Collider,gap=.48)=>spawnBody([c.x,0,c.z+c.d/2+gap]);
const start=(c:Collider,input=jump)=>stepBody(front(c),input,1/60,[c]);
const network=(body:Body)=>({body} as NetworkPlayer);
const near=(a:number,b:number,epsilon=1e-6)=>assert.ok(Math.abs(a-b)<epsilon,`${a} expected ${b}`);

test('jump selects rail, deep low wall, high ledge and real arena cover by dimensions',()=>{
  assert.equal(start(rail).traversal?.kind,'vault');
  assert.equal(start({...rail,d:1}).traversal?.kind,'mantle');
  assert.equal(start(crate).traversal?.kind,'mantle');
  for (const wall of ARENA_WALLS.filter(c=>c.id.startsWith('cover-'))) {
    const actual=createPrediction({world:'dbms',arena:true}).step(front(wall),jump,1);
    assert.equal(actual.traversal?.kind,'mantle');
    assert.equal(actual.traversal?.obstacle,wall.id);
  }
});

test('walls, gates, slabs, narrow high tops, glancing approaches and corners stay solid',()=>{
  for (const c of [GATE_COLLIDER,{...rail,h:1.2},{...crate,h:1.76},{...rail,w:.7},
    {...rail,minY:1},{...crate,walkSurface:true},{...rail,h:.21}]) {
    assert.equal(start(c).traversal,undefined);
  }
  const corner=front(rail);
  corner.position[0]+=1;
  assert.equal(stepBody(corner,jump,.05,[rail]).traversal,undefined);
  for (const yaw of [Math.PI/4,Math.PI/2,Math.PI]) {
    assert.equal(start(rail,{...jump,z:-1,yaw}).traversal,undefined);
  }
  let b=front(rail);
  for(let i=0;i<50;i++) b=stepBody(b,{...walk,boost:true,run:true},.05,[rail]);
  assert.ok(!intersects(b.position[0],b.position[2],rail));
  assert.equal(b.moving,false);
});

test('idle, walk, sprint, reversed and sideways approaches use the correct face and reach',()=>{
  const moving={...jump,z:-1};
  const sprint={...moving,run:true};
  assert.ok(start(rail,sprint).traversal!.duration<start(rail,moving).traversal!.duration);
  assert.equal(stepBody(front(rail,1.18),moving,.05,[rail]).traversal,undefined);
  assert.equal(stepBody(front(rail,1.18),sprint,.05,[rail]).traversal?.kind,'vault');
  const side={...rail,w:rail.d,d:rail.w};
  for (const dir of [-1,1]) {
    const b=spawnBody([side.x-dir*.7,0,side.z]);
    const a=stepBody(b,{...jump,x:dir},.05,[side]).traversal!;
    near(a.end[0],side.x+dir*.93);
    const other=spawnBody([rail.x,0,rail.z-dir*.7]);
    near(stepBody(other,{...jump,z:dir},.05,[rail]).traversal!.end[2],rail.z+dir*.93);
  }
});

test('aim, crouch, slide, disabled and midair input never initiate a climb',()=>{
  for(const input of [{...jump,aim:true},{...jump,crouch:true},{...jump,slide:true,run:true,z:-1}]) {
    assert.equal(start(crate,input).traversal,undefined);
  }
  for(const mode of ['disabled','waiting'] as const) {
    assert.deepEqual(stepBody(front(crate),jump,.05,[crate],undefined,mode).position,front(crate).position);
  }
  const air=stepBody(front(crate),{...jump,aim:true},.05,[crate]);
  assert.ok(air.velocityY>0);
  assert.equal(stepBody(air,jump,.05,[crate]).traversal,undefined);
  assert.equal(stepBody(front(crate),jump,.05,[crate],undefined,'armed').traversal?.kind,'mantle');
});

test('the swept standing envelope rejects thin blockers, ceilings and out-of-bounds landings',()=>{
  const blocker={...rail,id:'block',d:.01,h:3};
  for(const wall of [{...blocker,z:12.07},{...blocker,z:12.66},
    {...blocker,minY:2.9,h:.02,walkSurface:true},{...blocker,x:rail.x+.34,w:.04}]) {
    assert.equal(stepBody(front(rail),jump,.05,[wall,rail]).traversal,undefined);
  }
  assert.equal(start({...rail,z:-32}).traversal,undefined);
  const ceiling={...blocker,minY:4,h:.1};
  assert.ok(stepBody(front(rail),jump,.05,[ceiling,rail]).traversal);
});

test('voids, center ridges, steep edges and a missing portion of the landing footprint reject the route',()=>{
  for(const surface of [(_:number,z:number)=>z<12.5?NaN:0,(_:number,z:number)=>z<12.5?-2:0,
    (_:number,z:number)=>Math.abs(z-13)<.2?2:0,(x:number,z:number)=>z<12.5&&x>rail.x+.25?.6:0]) {
    assert.equal(stepBody(front(rail),jump,.05,[rail],surface).traversal,undefined);
  }
});

for (const obstacle of [rail,crate]) {
  test(obstacle.id+' clears the collider at 10, 30, 60 and 120 Hz without mutating prior snapshots',()=>{
    for(const fps of [10,30,60,120]) {
      let b=front(obstacle);
      const plan=start(obstacle).traversal!;
      let frames=0;
      do {
        const prev=structuredClone(b);
        const next=stepBody(b,frames?{...jump,aim:true,crouch:true,x:1}:jump,1/fps,STATIC_COLLIDERS);
        assert.deepEqual(b,prev);
        b=next;
        const [x,y,z]=b.position;
        if(intersects(x,z,obstacle)) assert.ok(y>=obstacle.h-1e-6);
        assert.ok(!b.moving&&!b.aiming&&!b.crouched);
        assert.ok(++frames<2*fps);
      } while(b.traversal);
      assert.ok(b.grounded);
      assert.deepEqual(b.position,plan.end);
      near(frames/fps,plan.duration,1/fps+1e-6);
    }
  });
}

test('a mantle supports idle, crouch and jumping on top, then gravity after walking off',()=>{
  let b=start(crate);
  while(b.traversal) b=stepBody(b,idle,.05,[crate]);
  for(let i=0;i<45;i++) {
    b=stepBody(b,{...idle,crouch:i<5,jump:i===10},1/30,[crate]);
    assert.ok(b.position[1]>=crate.h);
    if(i===12) assert.ok(!b.grounded);
  }
  assert.ok(b.grounded);
  let fell=false;
  for(let i=0;i<60;i++) {
    b=stepBody(b,walk,1/60,[crate]);
    if(!b.grounded) fell=true;
    if(intersects(b.position[0],b.position[2],crate)) assert.ok(b.position[1]>=crate.h);
  }
  assert.ok(fell&&b.grounded&&b.position[2]<11.5);
  assert.equal(b.position[1],0);
});

test('disappearing, moved, resized and newly blocked targets or a knock cancel to a safe stance',()=>{
  let b=start(rail);
  for(let i=0;i<5;i++) b=stepBody(b,idle,.075,[rail]);
  assert.ok(b.traversal!.progress>.5);
  const block={...rail,id:'door',z:12.07,h:4};
  for(const walls of [[],[{...rail,z:12.8}],[{...rail,h:.8}],[{...rail,d:.7}],[rail,block]]) {
    const cancelled=stepBody(b,idle,.1,walls);
    assert.deepEqual(cancelled.position,front(rail).position);
    assert.ok(cancelled.grounded&&!cancelled.traversal);
  }
  const fallback=[rail,block,{...block,id:'second',z:front(rail).position[2]}];
  const safe=stepBody(b,idle,.1,fallback);
  assert.ok(safe.grounded&&!safe.traversal);
  assert.ok(fallback.every(w=>!intersects(safe.position[0],safe.position[2],w)));
  assert.deepEqual(stepBody(b,idle,.05,[rail],undefined,'waiting').position,b.position);
  assert.deepEqual(stepBody(b,idle,.05,[rail],undefined,'disabled').position,front(rail).position);
  assert.equal(stepBody(b,idle,.05,[rail],(_,z)=>z<12.5?NaN:0).traversal,undefined);
});

test('sparse remote snapshots follow the same arc and cancel without interpolating through cover',()=>{
  const from=start(rail);
  let to=from;
  for(let i=0;i<6;i++) to=stepBody(to,idle,.1,[rail]);
  for(let i=0;i<50;i++) {
    const b=interpolatePlayer(network(from),network(to),i/50).body;
    const [x,y,z]=b.position;
    if(intersects(x,z,rail)) assert.ok(y>=rail.h);
    assert.ok(b.traversal!.progress>=from.traversal!.progress);
  }
  const landed=stepBody(to,idle,.1,[rail]);
  for (const [a,b] of [[front(rail),to],[from,landed]]) {
    const mid=interpolatePlayer(network(a),network(b),.5).body;
    assert.ok(mid.traversal&&!mid.grounded&&mid.position[1]>rail.h);
  }
  const cancelled=stepBody(to,idle,.05,[]);
  assert.deepEqual(interpolatePlayer(network(to),network(cancelled),.4).body,cancelled);
});

test('the shipping skeleton reaches the lip, tucks both legs, restores each layer and regains foot contact',async()=>{
  const data=readFileSync(new URL('../public/assets/explorer.glb',import.meta.url));
  const {scene}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
  for(const [name,angle] of [['Skeleton_arm_joint_R',.91],['Skeleton_arm_joint_L__4_',-.91]] as const) {
    const arm=scene.getObjectByName(name)!;
    const axis=new Vector3(0,0,1).applyQuaternion(arm.parent!.getWorldQuaternion(new Quaternion()).invert());
    arm.quaternion.premultiply(new Quaternion().setFromAxisAngle(axis,angle));
  }
  const {scale,offset}=avatarPlacement(scene), group=new Group();
  const mesh=scene.getObjectByProperty('isSkinnedMesh',true) as SkinnedMesh;
  const vertex=new Vector3();
  const layer=createTraversalPose(scene), feet=createFootIK(scene,scale,offset)!;
  const machine=new CharacterMachine(), player=createCombat().player;
  const knees=['leg_joint_R_2','leg_joint_L_2'].map(name=>scene.getObjectByName(name)!);
  const neutral=knees.map(bone=>bone.quaternion.clone());
  const thigh=scene.getObjectByName('leg_joint_R_1')!, rest=thigh.quaternion.clone();
  const position=(name:string)=>scene.getObjectByName(name)!.getWorldPosition(new Vector3());
  group.add(scene);
  scene.scale.setScalar(scale);
  scene.position.y=offset;
  for(const wall of [crate,rail]) {
    let b=front(wall), reached=false, tucked=false;
    for(let frame=0;frame<140;frame++) {
      feet.restore();
      layer.restore();
      near(thigh.quaternion.angleTo(rest),0);
      b=stepBody(b,frame===20?jump:idle,1/60,[wall]);
      const pose=machine.update(b,player,0,1/60);
      group.position.set(...b.position);
      group.position.y-=pose.lower;
      group.rotation.set(pose.lean,b.heading,pose.roll,'YXZ');
      knees.forEach((bone,i)=>{bone.quaternion.copy(neutral[i]);bone.rotation.x+=pose.knee;});
      layer.apply(group,b,false);
      feet.update(group,b,pose,0,()=>0,1/60);
      const ankle=position('leg_joint_R_3');
      if(b.traversal) {
        assert.equal(pose.state,b.traversal.kind);
        // Check the deformed gloves and shoes, not just the capsule or wrist joint.
        group.updateMatrixWorld(true);
        mesh.skeleton.update();
        let gap=Infinity;
        for(let i=0;i<mesh.geometry.attributes.position.count;i++) {
          mesh.getVertexPosition(i,vertex).applyMatrix4(mesh.matrixWorld);
          if(Math.abs(vertex.z-wall.z)<wall.d/2 && Math.abs(vertex.x-wall.x)<wall.w/2) {
            gap=Math.min(gap,vertex.y-wall.h);
          }
        }
        assert.ok(gap>=-.005,`mesh penetration ${-gap} at ${b.traversal.progress}`);
        if(wall===crate && b.traversal.progress>.14 && b.traversal.progress<.17) {
          const hand=position('Skeleton_arm_joint_R__3_');
          near(hand.y,wall.h+.11,.035);
          assert.ok(gap<.025);
          near(hand.z,wall.z+wall.d/2,.08);
          reached=true;
        }
        if(b.traversal.progress>.55&&b.traversal.progress<.65) {
          assert.ok(ankle.y>wall.h+.16);
          tucked=true;
        }
      }
    }
    assert.ok(tucked && (wall===rail||reached));
    assert.equal(machine.state,'idle');
    near(position('leg_joint_R_3').y,b.position[1]+.12,.035);
  }
});

test('the authoritative room rejects spoofed targets and firing, and matches replay through landing',async()=>{
  const db=await openDatabase(undefined,'memory://');
  try {
    const {profile}=await register(db,'TraverseUser','Traverse-test-password!');
    const room=new RoomSimulation({
      id:'traversal',owner:profile.id,mode:'combat',world:'dbms',name:'Traversal',
      topic:'general',privacy:'private',capacity:2,status:'waiting',count:0,
    },db,new Social(db,()=>true),()=>{});
    const p=await room.add(profile);
    unlockWeapon(p.combat,'blaster');
    const prediction=createPrediction({world:'dbms',mode:'armed'});
    for(const wall of [rail,crate]) {
      const seed=front(wall);
      p.body=seed;
      const pending=[];
      for(let i=0;i<24;i++) {
        const batch=[1,2,3].map(index=>({
          seq:p.ack+index,
          input:i===0 && index===1?{...jump,traversal:{end:[20,10,10]},boost:true}:idle,
        }));
        pending.push(...batch);
        room.input(profile.id,batch);
        room.tick();
        assert.deepEqual(p.body,reconcile(seed,pending,prediction));
        if(i===0) {
          assert.equal(p.body.traversal?.obstacle,wall.id);
          assert.deepEqual(room.snapshot(profile.id).players[0].body.traversal,p.body.traversal);
          await assert.rejects(room.action(profile.id,'fire',{direction:[0,0,-1]}),/Finish climbing/);
        }
      }
      assert.ok(p.body.grounded&&!p.body.traversal);
      assert.deepEqual(p.body.position,start(wall).traversal!.end);
    }
    await room.action(profile.id,'fire',{direction:[0,0,-1]});
    assert.ok(p.combat.projectiles.some(bolt=>bolt.active));
  } finally {await db.close();}
});
