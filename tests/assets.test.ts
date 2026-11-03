import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {AnimationMixer,Box3,Group,SkinnedMesh,Vector3} from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import {avatarPlacement} from '../src/game/avatar';
import {intersects,PLAYER_RADIUS} from '../src/game/physics';
import {BOUNDS,CHALLENGES,LOOT,SPAWN,availableColliders,type MissionId,type V3} from '../src/game/world';

test('bundled character loads, has a humanoid skin and plays skeletal animation',async()=>{
  const bytes=readFileSync(new URL('../public/assets/explorer.glb',import.meta.url));
  const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  let human:SkinnedMesh|undefined;
  gltf.scene.traverse(n=>{if(n instanceof SkinnedMesh)human=n;});
  assert.ok(human);assert.ok(human.skeleton.bones.length>=18);assert.ok(gltf.animations.length>=1);
  const joint=gltf.scene.getObjectByName('leg_joint_R_2')!;
  const mixer=new AnimationMixer(gltf.scene);mixer.clipAction(gltf.animations[0]).play();mixer.setTime(0);const before=joint.quaternion.clone();mixer.setTime(.4);
  assert.ok(before.angleTo(joint.quaternion)>.01,'walking animation must actually move the skeleton');
  gltf.scene.updateMatrixWorld(true);assert.ok(joint.getWorldPosition(new Vector3()).toArray().every(Number.isFinite));
});

test('cloned avatar stays human-sized after the skeleton animates',async()=>{
  const bytes=readFileSync(new URL('../public/assets/explorer.glb',import.meta.url));
  const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
  const object=clone(gltf.scene),placement=avatarPlacement(object),root=new Group();
  object.scale.setScalar(placement.scale);object.position.y=placement.offset;root.add(object);
  const mixer=new AnimationMixer(object);mixer.clipAction(gltf.animations[0]).play();
  for(const t of [0,.25,.5,.75,1]){
    mixer.setTime(t);root.updateMatrixWorld(true);
    object.traverse(n=>{if(n instanceof SkinnedMesh)n.computeBoundingBox();});
    const bounds=new Box3().setFromObject(root),height=bounds.getSize(new Vector3()).y;
    assert.ok(height>1.8&&height<2.5,`rendered height ${height} at ${t}s`);
    assert.ok(bounds.min.y>-.2&&bounds.min.y<.3,`feet must stay near the ground at ${t}s`);
  }
});

/** Grid reachability checks use the same collision shape and boundaries as the controller. */
function reachable(from:V3,to:V3,solved:MissionId[]){
 const colliders=availableColliders(solved),step=.5,encode=(x:number,z:number)=>`${x},${z}`;
 const start=[Math.round(from[0]/step),Math.round(from[2]/step)];
 const queue=[start],visited=new Set([encode(start[0],start[1])]);
 for(let cursor=0;cursor<queue.length;cursor++){
   const [ix,iz]=queue[cursor],x=ix*step,z=iz*step;
   if(Math.hypot(x-to[0],z-to[2])<.8)return true;
   for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
     const nx=ix+dx,nz=iz+dz,k=encode(nx,nz),px=nx*step,pz=nz*step;
     if(visited.has(k)||px<=BOUNDS.minX+PLAYER_RADIUS||px>=BOUNDS.maxX-PLAYER_RADIUS||pz<=BOUNDS.minZ+PLAYER_RADIUS||pz>=BOUNDS.maxZ-PLAYER_RADIUS||colliders.some(c=>intersects(px,pz,c)))continue;
     visited.add(k);queue.push([nx,nz]);
   }
 }
 return false;
}
test('primary gate is reachable, while other districts are physically locked',()=>{
 assert.equal(reachable(SPAWN,CHALLENGES[0].position,[]),true);
 assert.equal(reachable(SPAWN,CHALLENGES[1].position,[]),false);
 assert.equal(reachable(SPAWN,CHALLENGES[2].position,[]),false);
});
test('all loot, mission terminals, depot interior and extraction are reachable after unlocking',()=>{
 for(const point of [...LOOT.map(l=>l.position),...CHALLENGES.map(c=>c.position),[0,0,-29] as V3])assert.equal(reachable(SPAWN,point,['primary']),true,`unreachable point ${point}`);
});
