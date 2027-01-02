import {FootShade} from './environment/Contacts';
import {useEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {useGLTF} from '@react-three/drei';
import {Group,Mesh,MeshStandardMaterial,Quaternion,Vector3} from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import type {Body} from '../game/physics';
import {avatarPlacement} from '../game/avatar';
import {createFootIK,remoteIKWeight} from '../game/foot-ik';
import {FootGround} from '../game/foot-ground';
import {useGraphics} from '../game/graphicsSettings';
import {realtime} from '../network/client';
import {nexusRoom} from '../game/nexus';
import {createTraversalPose} from '../game/traversal-pose';
import {createStride} from '../game/stride';
import {CharacterMachine} from '../game/character-state';
import {useCameraPreferences} from '../game/camera';
import {useAdventure} from '../network/adventure-state';
import {useGame} from '../game/store';
import type {AvatarId,NetworkPlayer} from '../network/protocol';
import {createWeaponController} from './WeaponModel';
import {solveInterval} from '../game/weapon-handling';
import {input} from '../game/input';

export function Character({body,lobby=false,avatar:avatarId='explorer',network,networkProfile=false}:{body?:React.RefObject<Body>;lobby?:boolean;avatar?:AvatarId;network?:React.RefObject<NetworkPlayer|null>;networkProfile?:boolean}){
  const palette={explorer:'#809498',jade:'#56b89d',violet:'#9587c7'},tint=palette[avatarId];
  const mode=useGame(s=>s.mode);
  const gltf=useGLTF('/assets/explorer.glb');
  const avatar=useMemo(()=>{
    const object=clone(gltf.scene);
    // Replace the source texture (which contains its maker's logo) with an original explorer suit.
    object.traverse(node=>{if(node instanceof Mesh){
      node.castShadow=true;node.receiveShadow=true;
      const material=new MeshStandardMaterial({color:tint,roughness:.43,metalness:.22});
      material.onBeforeCompile=shader=>{
        shader.vertexShader='varying vec3 vSuit;\n'+shader.vertexShader;
        shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSuit = position;');
        shader.fragmentShader='varying vec3 vSuit;\n'+shader.fragmentShader;
        shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
          float h=vSuit.z;
          vec3 accent=vec3(.55,1.,.24);
          vec3 shell=vec3(.54,.72,.77);
          vec3 lining=vec3(.019,.042,.064);
          vec3 suit=diffuseColor.rgb;
          diffuseColor.rgb=lining;
          if(h>1.14){
            float visor=step(1.22,h)*step(h,1.40)*step(-.032,vSuit.x);
            diffuseColor.rgb=mix(shell,vec3(.009,.047,.079),visor);
            if(visor>.5&&h>1.33&&h<1.349) diffuseColor.rgb=vec3(.08,1.9,2.5);
            if(h<1.19)diffuseColor.rgb=lining;
          } else if(h>1.01||h>.75&&h<.95){
            diffuseColor.rgb=mix(suit,shell,.28);
            if(h>1.075&&h<1.102)diffuseColor.rgb=accent;
            if(abs(vSuit.y)>.055&&abs(vSuit.y)<.085) diffuseColor.rgb=lining;
            if(abs(vSuit.y)>.39) diffuseColor.rgb=lining;
          } else if(h>.15&&h<.69){
            diffuseColor.rgb=suit*.48;
            if(h>.31&&h<.4)diffuseColor.rgb=shell*.52;
            if(h<.185)diffuseColor.rgb=accent;
          }
        `);
      };
      node.material=material;
    }});
    // Rest pose in the asset has outstretched arms. Bring the shoulders in
    // before the mixer records its original transforms for walk blending.
    object.updateMatrixWorld(true);
    for(const [name,angle] of [['Skeleton_arm_joint_R',.91],['Skeleton_arm_joint_L__4_',-.91]] as const){
      const arm=object.getObjectByName(name);
      if(!arm?.parent)continue;
      const axis=new Vector3(0,0,1).applyQuaternion(arm.parent.getWorldQuaternion(new Quaternion()).invert());
      arm.quaternion.premultiply(new Quaternion().setFromAxisAngle(axis,angle));
    }
    return {object,...avatarPlacement(object)};
  },[gltf.scene,tint]);
  const fins=useRef<Group>(null);
  const shadow=useRef<Mesh>(null);
  const group=useRef<Group>(null),machine=useRef(new CharacterMachine()),lastTint=useRef('');
  const stride=useMemo(()=>!lobby&&gltf.animations[0]?createStride(avatar.object,gltf.animations[0]):null,
    [avatar.object,gltf.animations,lobby]);
  const weapon=useMemo(()=>lobby||networkProfile||mode!=='combat'?null:
    createWeaponController(avatar.object,avatar.scale),[avatar,lobby,networkProfile,mode]);
  const remotePose=useMemo(()=>({...useGame.getState().combat.player}),[]);
  const options=useMemo(()=>({aim:false,interacting:false,victory:false,reducedMotion:false}),[]);
  const traversal=useMemo(()=>lobby?null:createTraversalPose(avatar.object),[avatar.object,lobby]);
  const feet=useMemo(()=>lobby?null:createFootIK(avatar.object,avatar.scale,avatar.offset),[avatar,lobby]);
  const ground=useMemo(()=>new FootGround(),[]);
  const arms=useMemo(()=>({right:avatar.object.getObjectByName('Skeleton_arm_joint_R'),left:avatar.object.getObjectByName('Skeleton_arm_joint_L__4_')}),[avatar.object]);
  const legs=useMemo(()=>({right:avatar.object.getObjectByName('leg_joint_R_2'),left:avatar.object.getObjectByName('leg_joint_L_2')}),[avatar.object]);
  const legBase=useMemo(()=>({right:legs.right?.quaternion.clone(),left:legs.left?.quaternion.clone()}),[legs]);
  const armBase=useMemo(()=>({right:arms.right?.quaternion.clone(),left:arms.left?.quaternion.clone()}),[arms]);
  useEffect(()=>{stride?.start();return()=>{weapon?.restore();feet?.restore();traversal?.restore();stride?.dispose();avatar.object.traverse(n=>{if(n instanceof Mesh)(n.material as MeshStandardMaterial).dispose();});};},[feet,stride,traversal,weapon,avatar.object]);
  useFrame((state,dt)=>{
    const b=body?.current,s=useGame.getState(),c=s.combat,remote=network?.current,down=!lobby&&(remote?remote.status!=='alive':mode==='combat'&&c.player.status!=='alive');
    const time=realtime.room?Math.max(0,realtime.serverTime()-(remote ? .1 : 0)):c.time;
    const p=remote?remotePose:c.player;
    if(remote) {
      p.weapon=remote.weapon as typeof p.weapon;
      p.status=remote.status;
      p.shotAt=remote.pose?.shotAt??-100;
      p.hurtAt=remote.pose?.hurtAt??-100;
      p.pickupAt=remote.pose?.pickupAt??-100;
      p.revivedAt=remote.pose?.revivedAt??-100;
      p.reloadUntil=remote.pose?.reloadUntil??0;
      p.reviving=remote.reviving;
    }
    options.aim=!!b?.aiming;
    options.interacting=!!p.reviving||(!remote&&!!useAdventure.getState().terminal);
    options.victory=!remote&&(s.screen==='complete'||!!s.adventureSession&&useAdventure.getState().view?.status==='complete');
    options.reducedMotion=useCameraPreferences.getState().reducedMotion;
    const pose=machine.current.update(b,p,time,dt,options);
    weapon?.restore();
    feet?.restore();
    traversal?.restore();
    if(arms.right&&armBase.right)arms.right.quaternion.copy(armBase.right);
    if(arms.left&&armBase.left)arms.left.quaternion.copy(armBase.left);
    if(legs.right&&legBase.right)legs.right.quaternion.copy(legBase.right);if(legs.left&&legBase.left)legs.left.quaternion.copy(legBase.left);
    const paused=!realtime.room&&!!(s.paused||s.panel||s.activeChallenge||s.activePuzzle);
    const phase=stride?.update(pose,paused||down?0:Math.min(dt,.1))??0;
    if(arms.right&&armBase.right)armBase.right.copy(arms.right.quaternion);
    if(arms.left&&armBase.left)armBase.left.copy(arms.left.quaternion);
    if(legs.right&&legBase.right)legBase.right.copy(legs.right.quaternion);if(legs.left&&legBase.left)legBase.left.copy(legs.left.quaternion);
    if(!group.current)return;group.current.visible=lobby||!!network||!b||state.camera.position.distanceTo(group.current.position)>.8;
    if(lobby){
      const time=useCameraPreferences.getState().reducedMotion?0:state.clock.elapsedTime;
      group.current.rotation.y=-.38+Math.sin(time*.4)*.08;
      group.current.scale.y=1+Math.sin(time*1.8)*.004;
    }
    else if(b){
      group.current.position.set(...b.position);
      if(shadow.current)shadow.current.visible=!b.traversal&&b.dropFloor===undefined;
      if(fins.current){
        fins.current.visible=b.dropFloor!==undefined;
        if(b.dropFloor!==undefined){
          const extension=Math.min(1,Math.max(0,(b.position[1]-b.dropFloor)/2.4));
          fins.current.scale.x=extension;
          fins.current.rotation.x=-.15*extension;
        }
      }
      // Simulation and remote interpolation already turn by the shortest arc.
      group.current.rotation.set(pose.lean,b.heading,pose.roll,'YXZ');
      group.current.position.y-=pose.lower;
      if(arms.right)arms.right.rotation.z+=pose.rightArm-.3;
      if(arms.left)arms.left.rotation.z+=pose.leftArm+.35;
      if(legs.right)legs.right.rotation.x+=pose.knee;if(legs.left)legs.left.rotation.x+=pose.knee;
      if(!b.traversal&&remote?.emote==='wave'&&arms.right)arms.right.rotation.z+=-1.4+Math.sin(state.clock.elapsedTime*8)*.3;
      if(!b.traversal&&remote?.emote==='celebrate'&&!useCameraPreferences.getState().reducedMotion)group.current.position.y+=Math.abs(Math.sin(state.clock.elapsedTime*5))*.15;
      if(pose.state==='vault'||pose.state==='mantle'){
        traversal?.apply(group.current,b,useCameraPreferences.getState().reducedMotion);
      }
      const distance=state.camera.position.distanceTo(group.current.position);
      const quality=useGraphics.getState().quality;
      if(feet){
        ground.world=s.world;
        ground.bodyY=b.position[1];
        ground.flat=!!realtime.snapshot?.arena||nexusRoom(realtime.room);
        ground.adventure=s.adventureSession?useAdventure.getState().view:null;
        const weight=network?remoteIKWeight(distance,quality):1;
        feet.update(group.current,b,pose,phase,ground.height,paused?0:dt,
          remote?.emote==='celebrate'?0:weight);
      }
      if(weapon){
        const armed=remote?!!remote.armed&&remote.emote!=='wave':!network&&p.owned.includes(p.weapon);
        weapon.update(group.current,b,p,armed&&!options.victory,time,paused?0:dt,phase,
          remote?(b.pitch??0)/100:input.pitch,options.reducedMotion,remote?solveInterval(distance,quality):0);
      }
      const color=pose.state==='hurt'?'#ffb6bd':tint;if(color!==lastTint.current){avatar.object.traverse(n=>{if(n instanceof Mesh)(n.material as MeshStandardMaterial).color.set(color);});lastTint.current=color;}

    }
  });
  return <group ref={group} rotation={[0,lobby?-.2:Math.PI,0]}>
    <primitive object={avatar.object} scale={avatar.scale} position={[0,avatar.offset,0]}/>
    <mesh ref={shadow} rotation={[-Math.PI/2,0,0]} position={[0,.046,0]} scale={[.42,.25,1]}>
      <FootShade/>
    </mesh>
    <mesh position={[0,1.395,.11]} scale={[.20,.175,.105]}>
      <icosahedronGeometry args={[1,1]}/><meshStandardMaterial color="#263f54" metalness={.4} roughness={.36}/>
    </mesh>
    <mesh position={[0,1.41,.212]} rotation={[0,0,Math.PI/4]}>
      <boxGeometry args={[.077,.077,.022]}/><meshBasicMaterial color="#d7ff7f"/>
    </mesh>
    <mesh position={[0,1.36,-.19]} castShadow><boxGeometry args={[.38,.48,.16]}/><meshStandardMaterial color="#2d495d" metalness={.35} roughness={.45}/></mesh>
    {[-1,1].map(side=><mesh key={side} position={[side*.17,1.36,-.28]}>
      <boxGeometry args={[.024,.38,.04]}/><meshBasicMaterial color="#68deed"/>
    </mesh>)}
    <mesh position={[0,1.37,-.28]}><boxGeometry args={[.23,.035,.025]}/><meshBasicMaterial color="#d7ff7f"/></mesh>
    {!lobby&&<group ref={fins} visible={false} position={[0,1.42,-.25]}>
      {[-1,1].map(side=><group key={side} rotation={[0,side*.32,side*.34]}>
        <mesh position={[side*.43,0,0]}><boxGeometry args={[.72,.058,.29]}/>
          <meshStandardMaterial color="#356576" metalness={.48} roughness={.33}/></mesh>
        <mesh position={[side*.43,.02,-.14]}><boxGeometry args={[.72,.042,.038]}/>
          <meshBasicMaterial color="#bcec65"/></mesh>
        <mesh position={[side*.76,.07,0]}><boxGeometry args={[.04,.18,.32]}/>
          <meshStandardMaterial color="#76dceb"/></mesh>
      </group>)}
    </group>}
    {weapon&&<primitive object={weapon.root} dispose={null}/>}
  </group>;
}
useGLTF.preload('/assets/explorer.glb');
