import {useEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {useGLTF} from '@react-three/drei';
import {AnimationMixer,Group,Mesh,MeshStandardMaterial} from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import type {Body} from '../game/physics';
import {avatarPlacement} from '../game/avatar';
import {actionPose} from '../game/avatar';
import {useGame} from '../game/store';
import type {AvatarId,NetworkPlayer} from '../network/protocol';
import {WeaponModel} from './WeaponModel';

export function Character({body,lobby=false,avatar:avatarId='explorer',network,networkProfile=false}:{body?:React.RefObject<Body>;lobby?:boolean;avatar?:AvatarId;network?:React.RefObject<NetworkPlayer|null>;networkProfile?:boolean}){
  const palette={explorer:'#809498',jade:'#56b89d',violet:'#9587c7'},tint=palette[avatarId];
  const mode=useGame(s=>s.mode);
  const gltf=useGLTF('/assets/explorer.glb');
  const avatar=useMemo(()=>{
    const object=clone(gltf.scene);
    // Replace the source texture (which contains its maker's logo) with an original explorer suit.
    object.traverse(node=>{if(node instanceof Mesh){
      node.castShadow=true;node.receiveShadow=true;
      const material=new MeshStandardMaterial({color:tint,roughness:.65,metalness:.32});
      material.onBeforeCompile=shader=>{
        shader.vertexShader='varying float vSuitHeight;\n'+shader.vertexShader;
        shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSuitHeight = position.z;');
        shader.fragmentShader='varying float vSuitHeight;\n'+shader.fragmentShader;
        shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          if (vSuitHeight > 1.30) diffuseColor.rgb = vec3(0.57, 0.35, 0.24);
          else if (vSuitHeight > 1.02 && vSuitHeight < 1.12) diffuseColor.rgb = vec3(0.58, 0.80, 0.30);
          else if (vSuitHeight < 0.14) diffuseColor.rgb = vec3(0.055, 0.075, 0.09);
          else diffuseColor.rgb *= vec3(0.35, 0.44, 0.47);
        `);
      };
      node.material=material;
    }});
    return {object,...avatarPlacement(object)};
  },[gltf.scene,tint]);
  const group=useRef<Group>(null);
  const mixer=useMemo(()=>new AnimationMixer(avatar.object),[avatar.object]);
  const action=useMemo(()=>gltf.animations[0]?mixer.clipAction(gltf.animations[0]):null,[gltf.animations,mixer]);
  const arms=useMemo(()=>({right:avatar.object.getObjectByName('Skeleton_arm_joint_R'),left:avatar.object.getObjectByName('Skeleton_arm_joint_L__4_')}),[avatar.object]);
  const armBase=useMemo(()=>({right:arms.right?.quaternion.clone(),left:arms.left?.quaternion.clone()}),[arms]);
  useEffect(()=>{action?.play();return()=>{mixer.stopAllAction();mixer.uncacheRoot(avatar.object);avatar.object.traverse(n=>{if(n instanceof Mesh)(n.material as MeshStandardMaterial).dispose();});};},[action,mixer,avatar.object]);
  useFrame((state,dt)=>{
    const b=body?.current,s=useGame.getState(),c=s.combat,remote=network?.current,down=!lobby&&(remote?remote.status!=='alive':mode==='combat'&&c.player.status!=='alive');
    if(action){action.timeScale=b?.moving?(b.running?1.9:1.1):0;action.paused=!lobby&&!!b&&!b.grounded;}
    if(arms.right&&armBase.right)arms.right.quaternion.copy(armBase.right);
    if(arms.left&&armBase.left)arms.left.quaternion.copy(armBase.left);
    mixer.update(s.paused||s.panel||s.activeChallenge||s.activePuzzle||down?0:Math.min(dt,.05));
    if(arms.right&&armBase.right)armBase.right.copy(arms.right.quaternion);
    if(arms.left&&armBase.left)armBase.left.copy(arms.left.quaternion);
    if(!group.current)return;
    if(lobby){group.current.rotation.y=-.22+Math.sin(state.clock.elapsedTime*.2)*.10;group.current.position.y=Math.sin(state.clock.elapsedTime*1.8)*.008;}
    else if(b){
      group.current.position.set(...b.position);
      let diff=b.heading-group.current.rotation.y;diff=Math.atan2(Math.sin(diff),Math.cos(diff));
      group.current.rotation.y+=diff*Math.min(1,dt*12);
      if(remote){group.current.rotation.x=down?-Math.PI*.4:0;group.current.rotation.z=0;if(down)group.current.position.y+=.22;if(remote.emote==='wave'&&arms.right)arms.right.rotation.z+=-1.4+Math.sin(state.clock.elapsedTime*8)*.3;if(remote.emote==='celebrate'){group.current.position.y+=Math.abs(Math.sin(state.clock.elapsedTime*5))*.15;if(arms.right)arms.right.rotation.z-=1.7;if(arms.left)arms.left.rotation.z+=1.7;}}
      else if(mode==='combat'){
        const pose=actionPose({time:c.time,...c.player,victory:s.screen==='complete',victoryTime:state.clock.elapsedTime});
        group.current.rotation.x=pose.lean;group.current.rotation.z=pose.roll;group.current.position.y+=pose.height;
        if(c.player.owned.length||s.screen==='complete'){if(arms.right)arms.right.rotation.z+=pose.rightArm;if(arms.left)arms.left.rotation.z+=pose.leftArm;}
        avatar.object.traverse(n=>{if(n instanceof Mesh)(n.material as MeshStandardMaterial).color.set(pose.flash>.2?'#ffb6bd':tint);});
      }
    }
  });
  return <group ref={group} rotation={[0,lobby?-.2:Math.PI,0]}>
    <primitive object={avatar.object} scale={avatar.scale} position={[0,avatar.offset,0]}/>
    <mesh position={[0,1.36,-.19]} castShadow><boxGeometry args={[.38,.48,.16]}/><meshStandardMaterial color="#15232a" metalness={.65} roughness={.45}/></mesh>
    <mesh position={[0,1.37,-.28]}><boxGeometry args={[.23,.035,.025]}/><meshBasicMaterial color="#d7ff7f"/></mesh>
    {mode==='combat'&&!network&&!networkProfile&&<WeaponModel lobby={lobby}/>}
  </group>;
}
useGLTF.preload('/assets/explorer.glb');
