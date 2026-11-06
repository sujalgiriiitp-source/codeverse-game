import type {ThreeEvent} from '@react-three/fiber';
import {input} from '../../game/input';
import {useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Group,Mesh,MeshBasicMaterial} from 'three';
import {useGame} from '../../game/store';
import {useAdventure,adventureCommand} from '../../network/adventure-state';
import {adventureMission,BOSS_NAMES,PORTAL,INDEX_EXIT} from '../../game/adventure/catalog';
import {mechanismNodePosition,routeWall,TOWER_WALLS,spatialDistance,recordPosition} from '../../game/adventure/geometry';
import {useCameraPreferences} from '../../game/camera';
import {Sign} from '../World';
import type {V3} from '../../game/world';
function interactPointer(e:ThreeEvent<PointerEvent>){e.stopPropagation();e.nativeEvent.stopImmediatePropagation();input.fire=false;}
function Block({position,size,color='#294452'}:{position:V3;size:V3;color?:string}){return <mesh position={position} castShadow receiveShadow><boxGeometry args={size}/><meshStandardMaterial color={color} roughness={.6} metalness={.4}/></mesh>;}
function TowerInterior(){return <>
 {TOWER_WALLS.map(w=><Block key={w.id} position={[w.x,(w.minY??0)+w.h/2,w.z]} size={[w.w,w.h,w.d]}/>)}
 <mesh position={[14.25,1.48,-23]} rotation={[Math.atan(.5),0,0]} receiveShadow><boxGeometry args={[2.5,.15,Math.sqrt(45)]}/><meshStandardMaterial color="#526678" roughness={.7}/></mesh>
 <Sign text="JOIN TOWER / RECORDS FLOOR ↑" position={[17,5.5,-19.25]} color="#c4b2ff" scale={.8}/>
 <Sign text="IDENTITY LINKS / RESTORE THE UPPER TERMINAL" position={[18,5.4,-27.8]} color="#c4b2ff" scale={.55}/>
 <Block position={[17,11,-28.5]} size={[1,22,.7]} color="#443f66"/>
 <mesh position={[17,22,-28.5]}><octahedronGeometry args={[1]}/><meshStandardMaterial color="#c4b2ff" emissive="#8b6cce" emissiveIntensity={.5}/></mesh>
 </>;}
function BossVisual(){
 const root=useRef<Group>(null),rotor=useRef<Group>(null),shield=useRef<Mesh>(null),telegraph=useRef<Mesh>(null),mat=useRef<MeshBasicMaterial>(null),mission=adventureMission(useAdventure(s=>s.view?.mission??'')),reduced=useCameraPreferences(s=>s.reducedMotion);
 useFrame(()=>{const c=useGame.getState().combat,e=c.enemies.find(e=>e.boss);if(!root.current)return;root.current.visible=!!e&&e.active&&e.state!=='dead';if(!e)return;root.current.position.set(e.position[0],e.position[1]+1.25,e.position[2]);root.current.rotation.y=e.heading;if(rotor.current)rotor.current.rotation.z=reduced?0:c.time*(e.boss==='sentinel'?1.6:.5);if(shield.current)shield.current.visible=!!e.shielded;if(mat.current)mat.current.color.set(c.time-e.hurtAt<.2?'#ffffff':e.shielded?'#b4a1ff':'#ff8e86');if(telegraph.current){telegraph.current.visible=!!e.telegraph;if(e.telegraph){telegraph.current.position.set(e.telegraph.position[0],e.telegraph.position[1]+.06,e.telegraph.position[2]);telegraph.current.scale.setScalar(e.telegraph.radius*(reduced?1:.92+.08*Math.sin(c.time*8)));}}});
 const kind=mission?.boss;if(!kind)return null;return <><group ref={root}>
 <Sign text={BOSS_NAMES[kind]} position={[0,2.5,0]} color="#ffd1aa" scale={.65}/>
 <mesh castShadow>{kind==='titan'?<boxGeometry args={[1.7,2.1,1.1]}/>:<icosahedronGeometry args={[1.15,kind==='guardian'?1:0]}/>}<meshStandardMaterial color={kind==='titan'?'#353257':'#293c4f'} metalness={.75} roughness={.3}/></mesh>
 <mesh position={[0,.2,.85]}><boxGeometry args={[1,.19,.1]}/><meshBasicMaterial ref={mat} color="#ff8e86"/></mesh>
 <group ref={rotor}>{Array.from({length:kind==='sentinel'?6:4},(_,i)=>{const angle=i*Math.PI*2/(kind==='sentinel'?6:4);return <group key={i} position={[Math.cos(angle)*1.4,Math.sin(angle)*1.1,0]} rotation={[0,0,angle]}><Block position={[0,0,0]} size={[.9,.35,.45]} color={kind==='titan'?'#71638a':'#557488'}/><mesh position={[.4,0,.3]}><sphereGeometry args={[.14,8,6]}/><meshBasicMaterial color="#ffbd88"/></mesh></group>;})}</group>
 <mesh ref={shield}><sphereGeometry args={[2.05,16,12]}/><meshBasicMaterial color="#af9cff" transparent opacity={.25} wireframe depthWrite={false}/></mesh>
 </group><mesh ref={telegraph} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[.65,1,32]}/><meshBasicMaterial color="#ff526d" transparent opacity={.85} side={2} depthWrite={false}/></mesh></>;
}
export function AdventureWorld(){
 const active=useGame(s=>s.adventureSession),world=useGame(s=>s.world),position=useGame(s=>s.position),view=useAdventure(s=>s.view),busy=useAdventure(s=>s.busy),door=useRef<Mesh>(null),core=useRef<Mesh>(null),reduced=useCameraPreferences(s=>s.reducedMotion);
 const mission=view?adventureMission(view.mission):null,wall=mission?routeWall(mission.id):undefined;
 const nodePositions=useMemo(()=>view?.mechanism&&mission?view.mechanism.nodes.map((_,i)=>mechanismNodePosition(mission.terminal,i,view.mechanism!.nodes.length)):[],[mission?.id,view?.mechanism?.nodes.length]);
 useFrame((_,dt)=>{if(door.current&&wall){const target=(wall.minY??0)+wall.h/2+(view?.routeOpen?4:0);door.current.position.y+=(target-door.current.position.y)*(reduced?1:Math.min(1,dt*7));}if(core.current&&!reduced)core.current.rotation.y+=dt;});
 if(!active)return null;return <>
 {world==='dbms'&&<TowerInterior/>}
 <group position={PORTAL}><mesh rotation={[-Math.PI/2,0,0]} position={[0,.05,0]}><ringGeometry args={[1.5,1.8,40]}/><meshBasicMaterial color="#78e1e4" side={2}/></mesh><Sign text="CODEVERSE TRANSIT / GATHER & INTERACT" position={[0,3.5,0]} color="#78e1e4" scale={.7}/></group>
 {mission&&view&&<>
  <group position={view.target}><mesh position={[0,1,0]}><octahedronGeometry args={[.22]}/><meshBasicMaterial color="#e4ff8a"/></mesh><Sign text={view.stageTitle.toUpperCase()} position={[0,3.5,0]} scale={.55}/></group>
  {view.stage===1&&view.status==='active'&&<group position={mission.entry}><mesh position={[0,.65,0]} onPointerDown={interactPointer} onClick={e=>{e.stopPropagation();if(!busy)void adventureCommand('cache');}}><boxGeometry args={[.75,.75,.75]}/><meshStandardMaterial color="#d5c38b" metalness={.6} roughness={.4} emissive="#a28433" emissiveIntensity={.25}/></mesh><Sign text="FIELD KIT / RARE / EACH PLAYER COLLECTS" position={[0,2.1,0]} color="#f1d594" scale={.4}/></group>}
  {view.stage===2&&!view.event.complete&&<group position={[mission.entry[0]+1.5,mission.entry[1],mission.entry[2]]}><mesh position={[0,.5,0]} onPointerDown={interactPointer} onClick={e=>{e.stopPropagation();void adventureCommand('event');}}><octahedronGeometry args={[.35]}/><meshBasicMaterial color="#75bbff"/></mesh><Sign text="OPTIONAL LOST DATA / +20 SHIELD" position={[0,1.5,0]} scale={.3} color="#75bbff"/></group>}
  {wall&&<mesh ref={door} position={[wall.x,(wall.minY??0)+wall.h/2,wall.z]}><boxGeometry args={[wall.w,wall.h,wall.d]}/><meshStandardMaterial color={view.routeOpen?'#71e6d5':'#5a5477'} emissive={view.routeOpen?'#71e6d5':'#403654'} emissiveIntensity={.3} transparent opacity={.85}/></mesh>}
  {mission.kind==='array'&&<Block position={[mission.core[0],mission.core[1]+.12,(mission.terminal[2]+mission.core[2])/2]} size={[4,.24,4.3]} color={view.routeOpen?'#72b494':'#243344'}/>}
  {mission.kind==='join'&&view.stage===2&&['students','marks'].filter(table=>!view.records.includes(table)).map(table=><group key={table} position={recordPosition(mission.terminal,table)}><mesh position={[0,.6,0]} onPointerDown={interactPointer} onClick={e=>{e.stopPropagation();void adventureCommand('record',{table});}}><boxGeometry args={[.5,.7,.2]}/><meshStandardMaterial color="#dcc1ff" emissive="#9772bd" emissiveIntensity={.4}/></mesh><Sign text={table.toUpperCase()+' / RECOVER RECORDS'} position={[0,1.7,0]} scale={.3} color="#dcc1ff"/></group>)}
  {view.mechanism&&<>
   <mesh position={[mission.terminal[0],mission.terminal[1]+.8,mission.terminal[2]]} onPointerDown={interactPointer} onClick={e=>{e.stopPropagation();if(spatialDistance(position,mission.terminal)<7)useAdventure.setState({terminal:true});}}><cylinderGeometry args={[.6,.75,1.6,6]}/><meshStandardMaterial color="#85dfe6" emissive="#37a4a6" emissiveIntensity={.4}/></mesh>
   {view.mechanism.objects?.map((object,i)=><group key={i} position={[mission.terminal[0]+(i-(view.mechanism!.objects!.length-1)/2)*1.15,mission.terminal[1],mission.terminal[2]-1.5]}><Block position={[0,object.size/2,0]} size={[.85,object.size,.8]} color={object.active?'#d9e6a5':'#69859b'}/><Sign text={object.label} position={[0,object.size+.5,0]} scale={.24}/><Sign text={object.detail} position={[0,object.size+.17,0]} scale={.15}/></group>)}
   {view.mechanism.nodes.map((node,i)=><group position={nodePositions[i]} key={node.id}><mesh position={[0,node.visited?.15:.65,0]} onPointerDown={interactPointer} onClick={e=>{e.stopPropagation();if(!busy)void adventureCommand('step',{operation:node.id});}}><boxGeometry args={[.9,.6,.9]}/><meshStandardMaterial color={node.visited?'#354d59':'#8fe4c7'} emissive="#2f7a70" emissiveIntensity={.2}/></mesh><Sign text={node.label} position={[0,1.4,0]} scale={.21}/>{node.detail&&<Sign text={node.detail} position={[0,1.05,0]} scale={.15}/>}</group>)}
   {view.mechanism.edges?.map(([a,b],i)=>{const ai=view.mechanism!.nodes.findIndex(n=>n.id===a),bi=view.mechanism!.nodes.findIndex(n=>n.id===b);if(ai<0||bi<0)return null;const p=nodePositions[ai],q=nodePositions[bi],dx=q[0]-p[0],dz=q[2]-p[2];return <mesh key={i} position={[(p[0]+q[0])/2,p[1]+.08,(p[2]+q[2])/2]} rotation={[0,-Math.atan2(dz,dx),0]}><boxGeometry args={[Math.hypot(dx,dz),.05,.05]}/><meshBasicMaterial color="#a2e4bc"/></mesh>;})}
  </>}
  {view.stage===5&&<mesh ref={core} position={[mission.kind==='index'?INDEX_EXIT[0]:mission.core[0],(mission.kind==='index'?INDEX_EXIT[1]:mission.core[1])+.8,mission.kind==='index'?INDEX_EXIT[2]:mission.core[2]]} onPointerDown={interactPointer} onClick={e=>{e.stopPropagation();void adventureCommand('core');}}><icosahedronGeometry args={[.5,1]}/><meshStandardMaterial color="#e4ff8a" emissive="#b8d959" emissiveIntensity={.6}/></mesh>}
  <BossVisual/>
 </>}
 </>;
}
