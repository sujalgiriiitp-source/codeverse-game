import {useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Group,MeshBasicMaterial} from 'three';
import {useGame} from '../game/store';
import {WEAPONS} from '../game/combat/config';

/** Original procedural weapon geometry; shared by every equipment tier. */
export function WeaponModel({lobby=false}:{lobby?:boolean}){
  const root=useRef<Group>(null),flash=useRef<Group>(null),light=useRef<MeshBasicMaterial>(null),barrel=useRef<Group>(null);
  useFrame(()=>{
    const s=useGame.getState(),c=s.combat,p=c.player,age=c.time-p.shotAt;
    if(root.current){root.current.visible=lobby||p.owned.length>0&&p.status!=='dead';root.current.position.z=.36-(age<.12?(.12-age)*.65:0);}
    if(light.current)light.current.color.set(WEAPONS[p.weapon].color);
    if(barrel.current)barrel.current.scale.z=p.weapon==='plasma'?1.5:p.weapon==='logic'?1.15:1;
    if(flash.current)flash.current.visible=!lobby&&age>=0&&age<.09;
  });
  return <group ref={root} position={[.33,1.35,.36]} rotation={[-.06,0,0]}>
    <mesh castShadow><boxGeometry args={[.18,.22,.5]}/><meshStandardMaterial color="#263c4a" metalness={.8} roughness={.3}/></mesh>
    <mesh position={[0,-.17,-.09]} rotation={[.2,0,0]}><boxGeometry args={[.12,.28,.14]}/><meshStandardMaterial color="#101e28"/></mesh>
    <group ref={barrel} position={[0,.02,.27]}><mesh rotation={[Math.PI/2,0,0]}><cylinderGeometry args={[.075,.09,.5,8]}/><meshStandardMaterial color="#566d7e" metalness={.9} roughness={.2}/></mesh><mesh position={[0,0,.26]}><torusGeometry args={[.083,.025,6,10]}/><meshBasicMaterial ref={light} color="#71e6d5"/></mesh></group>
    {[-1,1].map(i=><mesh key={i} position={[i*.105,.02,.02]}><boxGeometry args={[.015,.055,.3]}/><meshBasicMaterial color="#71e6d5"/></mesh>)}
    <group ref={flash} position={[0,.02,.63]}><mesh><octahedronGeometry args={[.16]}/><meshBasicMaterial color="#edffe4"/></mesh></group>
  </group>;
}
