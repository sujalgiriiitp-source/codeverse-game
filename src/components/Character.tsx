import {useEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {useGLTF} from '@react-three/drei';
import {AnimationMixer,Group,Mesh,MeshStandardMaterial} from 'three';
import {clone} from 'three/addons/utils/SkeletonUtils.js';
import type {Body} from '../game/physics';
import {avatarPlacement} from '../game/avatar';

export function Character({body,lobby=false}:{body?:React.RefObject<Body>;lobby?:boolean}){
  const gltf=useGLTF('/assets/explorer.glb');
  const avatar=useMemo(()=>{
    const object=clone(gltf.scene);
    // Replace the source texture (which contains its maker's logo) with an original explorer suit.
    object.traverse(node=>{if(node instanceof Mesh){
      node.castShadow=true;node.receiveShadow=true;
      const material=new MeshStandardMaterial({color:'#809498',roughness:.65,metalness:.32});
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
  },[gltf.scene]);
  const group=useRef<Group>(null);
  const mixer=useMemo(()=>new AnimationMixer(avatar.object),[avatar.object]);
  const action=useMemo(()=>gltf.animations[0]?mixer.clipAction(gltf.animations[0]):null,[gltf.animations,mixer]);
  useEffect(()=>{action?.play();return()=>{mixer.stopAllAction();mixer.uncacheRoot(avatar.object);avatar.object.traverse(n=>{if(n instanceof Mesh)(n.material as MeshStandardMaterial).dispose();});};},[action,mixer,avatar.object]);
  useFrame((state,dt)=>{
    const b=body?.current;
    if(action){action.timeScale=b?.moving?(b.running?1.9:1.1):0;action.paused=!lobby&&!!b&&!b.grounded;}
    mixer.update(Math.min(dt,.05));
    if(!group.current)return;
    if(lobby){group.current.rotation.y=-.22+Math.sin(state.clock.elapsedTime*.2)*.10;group.current.position.y=Math.sin(state.clock.elapsedTime*1.8)*.008;}
    else if(b){
      group.current.position.set(...b.position);
      let diff=b.heading-group.current.rotation.y;diff=Math.atan2(Math.sin(diff),Math.cos(diff));
      group.current.rotation.y+=diff*Math.min(1,dt*12);
    }
  });
  return <group ref={group} rotation={[0,lobby?-.2:Math.PI,0]}>
    <primitive object={avatar.object} scale={avatar.scale} position={[0,avatar.offset,0]}/>
    <mesh position={[0,1.36,-.19]} castShadow><boxGeometry args={[.38,.48,.16]}/><meshStandardMaterial color="#15232a" metalness={.65} roughness={.45}/></mesh>
    <mesh position={[0,1.37,-.28]}><boxGeometry args={[.23,.035,.025]}/><meshBasicMaterial color="#d7ff7f"/></mesh>
  </group>;
}
useGLTF.preload('/assets/explorer.glb');
