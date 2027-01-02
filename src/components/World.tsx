import {CITY_EXIT} from '../game/waypoint';
import {cityShell,lobbySkyline} from '../game/cityGeometry';
import {Contacts} from './environment/Contacts';
import {Planting} from './environment/Planting';
import {Architecture,Lamps,District,Shutter,Street,Batch,type Part} from './environment/CityLayout';
import {DispatchDrone} from './dispatch/DispatchDrone';
import {useEffect,useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Sparkles} from '@react-three/drei';
import {CanvasTexture,Group,SRGBColorSpace} from 'three';
import {distanceXZ,missionById,BUILDINGS,ITEM_INFO,challengesForMode,lootForMode,type MissionId,type V3} from '../game/world';
import {onlineBridge} from '../network/bridge';
import {useGame} from '../game/store';

function Box({p,s,color='#25313a',emissive=false}:{p:V3;s:V3;color?:string;emissive?:boolean}){
  return <mesh position={p} castShadow={!emissive} receiveShadow><boxGeometry args={s}/>{emissive?<meshBasicMaterial color={color}/>:<meshStandardMaterial color={color} roughness={.72} metalness={.35}/>}</mesh>;
}
export function Sign({text,position,color='#d7ff7f',scale=1}:{text:string;position:V3;color?:string;scale?:number}){
  const texture=useMemo(()=>{
    const canvas=document.createElement('canvas');canvas.width=768;canvas.height=128;
    const ctx=canvas.getContext('2d')!;ctx.fillStyle='rgba(7,17,23,.88)';ctx.fillRect(0,0,768,128);
    ctx.fillStyle=color;ctx.fillRect(0,0,5,128);ctx.font='600 40px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,384,66,710);
    const t=new CanvasTexture(canvas);t.colorSpace=SRGBColorSpace;return t;
  },[text,color]);
  useEffect(()=>()=>texture.dispose(),[texture]);
  return <sprite position={position} scale={[6*scale,1*scale,1]}><spriteMaterial map={texture} transparent depthTest depthWrite={false}/></sprite>;
}
function StaticBoxes({parts}:{parts:ReturnType<typeof cityShell>}){
  return <>
    <Batch parts={parts.solid} shadow roughness={.72} metalness={.35}/>
    <Batch parts={parts.light} light/>
  </>;
}

function CityBlocks({adventure}:{adventure:boolean}){
  const parts=useMemo(()=>cityShell(adventure),[adventure]);
  const depot=BUILDINGS.find(b=>b.id==='archive-west')!;
  const tower=BUILDINGS.find(b=>b.id==='join-tower')!;
  return <>
    <StaticBoxes parts={parts}/>
    <Sign text="LOOT DEPOT  /  ENTER" position={[depot.x,3.6,17.25]} scale={.6}/>
    <Sign text="CITIZEN ARCHIVES" position={[depot.x,7,depot.z+depot.d/2+.15]} scale={1.1}/>
    {!adventure&&<Sign text="JOIN TOWER" position={[tower.x,18,tower.z+tower.d/2+.15]} color="#bdabff" scale={1.5}/>}
  </>;
}
function Gate(){
  const solved=useGame(s=>onlineBridge.isActive()||s.mode==='combat'||s.solved.includes('primary'));
  const freeAccess=useGame(s=>(onlineBridge.isActive()||s.mode==='combat')&&!s.solved.includes('primary'));
  const door=useRef<Group>(null);
  useFrame((_,dt)=>{if(door.current)door.current.position.y+=( (solved?6.3:0)-door.current.position.y)*Math.min(1,dt*2.5);});
  return <group>
    <Box p={[0,6.39,3.1]} s={[11,.06,1]} color={solved?'#71e6d5':'#d7ff7f'} emissive/>
    <Sign text={freeAccess?'EXPLORATION ACCESS  ·  GATE OPEN':solved?'IDENTITY VERIFIED  ·  GATE OPEN':'01   PRIMARY KEY GATE'} position={[0,6,3.94]} scale={.89}/>
    <group ref={door}>
      <Box p={[0,2.7,3]} s={[10.4,5.4,.45]} color="#182b31"/>
      <Shutter/>
    </group>
  </group>;
}
function Terminal({id,position,color}:{id:MissionId;position:V3;color:string}){
  const solved=useGame(s=>s.solved.includes(id));
  const ping=useGame(s=>s.terminalPing===id&&distanceXZ(s.position,position)>=4);
  const ring=useRef<Group>(null);
  useFrame((_,dt)=>{if(ring.current)ring.current.rotation.y+=dt*.7;});
  return <group position={position}>
    {ping&&<Sign text={missionById(id).title.toUpperCase()} position={[0,3.6,0]} scale={.68}/>}
    <mesh position={[0,.12,0]} receiveShadow><cylinderGeometry args={[1.2,1.3,.24,20]}/><meshStandardMaterial color="#24343b" metalness={.7} roughness={.4}/></mesh>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,.25,0]}><ringGeometry args={[1.02,1.12,40]}/><meshBasicMaterial color={solved?'#71e6d5':color} side={2}/></mesh>
    <Box p={[0,.9,0]} s={[.66,1.35,.50]} color="#30434b"/>
    <Box p={[0,1.6,.08]} s={[1.05,.66,.16]} color={solved?'#71e6d5':color} emissive/>
    <group ref={ring} position={[0,2.65,0]}><mesh rotation={[Math.PI/4,0,Math.PI/4]}><octahedronGeometry args={[.32]}/><meshStandardMaterial color={color} emissive={color} emissiveIntensity={.7} wireframe={!solved}/></mesh></group>
    <mesh position={[0,5,0]}><cylinderGeometry args={[.04,.04,6,8]}/><meshBasicMaterial color={color} transparent opacity={.4}/></mesh>
  </group>;
}
function Gardens(){
  return <group>
    <mesh position={[-16,.015,-8]} rotation={[-Math.PI/2,0,0]}><circleGeometry args={[7,48]}/><meshStandardMaterial color="#1e4038"/></mesh>
    <Sign text="02   INDEX GARDEN" position={[-16,5,-8]} color="#71e6d5"/>
    <Planting/>
    <Sign text="03   RECONNECT THE SIGNAL" position={[16,4.3,-17]} color="#bdabff"/>
  </group>;
}
function LootCaches(){
  const collected=useGame(s=>s.collected),mode=useGame(s=>s.mode);
  const caches=useMemo(()=>{
    const boxes:Part[]=[],paint:Part[]=[];
    for(const item of lootForMode(mode)){
      if(collected.includes(item.id))continue;
      const [x,,z]=item.position;
      boxes.push([x,.24,z,.79,.46,.52,'#3e4b4e'],[x,.55,z,.75,.07,.49,'#253032']);
      for(const side of [-1,1])boxes.push([x+side*.24,.28,z,.067,.61,.57,'#20272c']);
      paint.push([x,.48,z,.81,.09,.54,ITEM_INFO[item.kind].color],[x,.91,z,.138,.138,.138,ITEM_INFO[item.kind].color,.785]);
    }
    return {boxes,paint};
  },[mode,collected]);
  return caches.boxes.length?<><Batch parts={caches.boxes} shadow/><Batch parts={caches.paint} light/></>:null;
}
export function Skyline({lobby=false}:{lobby?:boolean}){
  const parts=useMemo(lobbySkyline,[]);
  return <group position={lobby?[0,0,-9]:[0,0,0]}><StaticBoxes parts={parts}/></group>;
}
export function City({adventure=false}:{adventure?:boolean}){
  const mode=useGame(s=>s.mode);
  const extractionReady=useGame(s=>s.mode==='combat'?['active','complete'].includes(s.combat.operations[2].status):['primary','index','join'].every(id=>s.solved.includes(id as MissionId)));
  return <group>
    <Street/><Contacts adventure={adventure}/>
    <CityBlocks adventure={adventure}/>
    <Architecture adventure={adventure}/><Gate/><Gardens/>
    {!adventure&&mode==='learning'&&<DispatchDrone/>}
    {challengesForMode(mode).map(c=><Terminal key={c.id} id={c.id} position={c.position} color={c.color}/>)}
    {mode==='combat'&&<Sign text="NORMALIZATION VAULT  /  OPTIONAL SHIELD" position={[-3,4,-20]} color="#ffbd88" scale={.85}/>}
    <LootCaches/><District/>
    <Sign text="LANDING ZONE  /  DBMS CITY" position={[-6,2.2,21.8]} scale={.62}/>
    <group position={CITY_EXIT}>
      <mesh rotation={[-Math.PI/2,0,0]} position={[0,.05,0]}><ringGeometry args={[2.4,2.65,48]}/><meshBasicMaterial color={extractionReady?'#d7ff7f':'#4b676a'} side={2}/></mesh>
      <Sign text={extractionReady?(mode==='combat'?'EXTRACTION READY  ·  ENTER RING':'EXTRACTION READY  ·  INTERACT'):mode==='combat'?'EXTRACTION  /  COMPLETE OPERATIONS':'EXTRACTION  /  3 SIGNALS REQUIRED'} position={[0,3,0]} scale={1}/>
      {extractionReady&&<Sparkles count={30} scale={[4,5,4]} size={3} speed={.6} color="#d7ff7f"/>}
    </group>
    <Lamps/>
  </group>;
}
