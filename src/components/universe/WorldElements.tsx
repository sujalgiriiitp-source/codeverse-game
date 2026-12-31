import {useEffect,useMemo,useRef,type ReactNode} from 'react';
import {useFrame} from '@react-three/fiber';
import {Group,InstancedMesh,Object3D} from 'three';
import {Float} from '@react-three/drei';
import {Sign} from '../World';
import {useGame} from '../../game/store';
import {useGraphics} from '../../game/graphicsSettings';
import {distanceXZ,ITEM_INFO,type V3} from '../../game/world';
import {puzzleNodePosition,sitesFor,worldLoot,WORLDS,type Site,type WorldId} from '../../game/universe/worlds';
import {createPuzzle,puzzleView} from '../../game/universe/puzzles';
import {realtime} from '../../network/client';
import {towerLiftHeight} from '../../game/universe/surfaces';
export function Solid({p,size,color='#213a3e',glow=false}:{p:V3;size:V3;color?:string;glow?:boolean}){return <mesh position={p} castShadow={!glow} receiveShadow><boxGeometry args={size}/>{glow?<meshBasicMaterial color={color}/>:<meshStandardMaterial color={color} roughness={.6} metalness={.35}/>}</mesh>;}
function MotionGroup({position,children}:{position:V3;children:ReactNode}){const ref=useRef<Group>(null),initial=useRef(position);useFrame((_,dt)=>{if(ref.current){const p=ref.current.position,f=1-Math.exp(-dt*8);p.x+=(position[0]-p.x)*f;p.y+=(position[1]-p.y)*f;p.z+=(position[2]-p.z)*f;}});return <group ref={ref} position={initial.current}>{children}</group>;}
function LearningSite({site}:{site:Site}){
 const p=useGame(s=>s.universe.puzzles[site.id]),position=useGame(s=>s.position),quality=useGraphics(s=>s.quality),ring=useRef<Group>(null);
 const puzzle=p??createPuzzle(site.id),view=puzzleView(puzzle),near=distanceXZ(position,site.position)<(quality==='low'?14:22);
 useFrame((_,dt)=>{if(ring.current)ring.current.rotation.y+=dt*.35;});
 return <group position={site.position}>
  <mesh position={[0,.04,0]} rotation={[-Math.PI/2,0,0]}><circleGeometry args={[5.1,24]}/><meshStandardMaterial color={site.world==='dsa'?'#17342d':'#252c4a'}/></mesh>
  <mesh position={[0,.06,0]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[4.8,4.9,40]}/><meshBasicMaterial color={site.color} side={2}/></mesh>
  <Solid p={[0,.4,0]} size={[1,.8,.7]}/><Solid p={[0,1.1,0]} size={[1.15,.5,.15]} color={puzzle.done?'#e8ffbc':site.color} glow/>
  <group ref={ring} position={[0,2,0]}><mesh rotation={[0,0,Math.PI/4]}><octahedronGeometry args={[.35]}/><meshBasicMaterial color={site.color} wireframe={!puzzle.done}/></mesh></group>
  <Sign text={`${puzzle.done?'✓ ':''}${site.name.toUpperCase()}`} position={[0,3.5,0]} color={site.color} scale={.82}/>
  {near&&<>
   {view.nodes.map((node,i)=>{const pos=puzzleNodePosition(site,i,view.nodes.length);return <MotionGroup key={site.id==='array'||site.id==='sorting'?`${node.label}-${view.nodes.slice(0,i).filter(n=>n.label===node.label).length}`:node.id} position={[pos[0]-site.position[0],0,pos[2]-site.position[2]]}>
    <Solid p={[0,.08,0]} size={[1.1,.16,1.1]} color="#3b5662"/>
    <Float speed={1.6} floatIntensity={.15} rotationIntensity={0}>
     <mesh position={[0,.75,0]} onClick={e=>{e.stopPropagation();if(distanceXZ(useGame.getState().position,pos)<2)useGame.getState().puzzleAction(node.id,site.id);}}><boxGeometry args={[.9,.85,.8]}/><meshStandardMaterial color={node.visited?'#426565':node.active?'#f1ffab':site.color} emissive={site.color} emissiveIntensity={node.active?.7:.15} transparent opacity={node.visited?.35:.9}/></mesh>
    </Float>
    {site.id==='queue'&&<><mesh position={[0,1.35,0]}><sphereGeometry args={[.25,8,6]}/><meshStandardMaterial color={site.color}/></mesh><Solid p={[0,1.36,.23]} size={[.22,.07,.05]} color='#182635'/></>}
    <Sign text={node.label} position={[0,1.5,0]} color={node.active?'#fff7b2':site.color} scale={.28}/>
    {node.detail&&quality==='high'&&<Sign text={node.detail} position={[0,1.05,.1]} scale={.18} color="#e5efe6"/>}
   </MotionGroup>;})}
   {view.edges.map(([a,b],i)=>{const ai=view.nodes.findIndex(n=>n.label===a||n.id===`node:${a}`),bi=view.nodes.findIndex(n=>n.label===b||n.id===`node:${b}`);if(ai<0||bi<0)return null;const pa=puzzleNodePosition(site,ai,view.nodes.length),pb=puzzleNodePosition(site,bi,view.nodes.length),dx=pb[0]-pa[0],dz=pb[2]-pa[2];return <group key={`${a}${b}${i}`} position={[(pa[0]+pb[0])/2-site.position[0],.3,(pa[2]+pb[2])/2-site.position[2]]} rotation={[0,Math.atan2(dx,dz),0]}><Solid p={[0,0,0]} size={[.07,.06,Math.hypot(dx,dz)]} color={site.color} glow/>{!(site.id==='graph'&&puzzle.phase<3)&&<mesh position={[0,0,Math.hypot(dx,dz)*.3]} rotation={[Math.PI/2,0,0]}><coneGeometry args={[.15,.35,5]}/><meshBasicMaterial color={site.color}/></mesh>}</group>;})}
  </>}
  {site.id==='stack'&&<group position={[4,0,1]}><Solid p={[0,4,0]} size={[.3,8,.3]} color="#3f5761"/><Lift activated={puzzle.done}/></group>}
  {site.id==='linked'&&<group position={[0,0,-5]}>{[0,1,2,3].map(i=><Solid key={i} p={[i-1.5,.08,0]} size={[.9,.12,1.7]} color={puzzle.done?'#8effcb':'#3d4b52'} glow={puzzle.done}/>)}</group>}
 </group>;
}
function Lift({activated}:{activated:boolean}){const ref=useRef<Group>(null);useFrame(({clock})=>{if(ref.current)ref.current.position.y=activated?towerLiftHeight(realtime.room?realtime.serverTime():clock.elapsedTime)-.24:0;});return <group ref={ref}><Solid p={[0,.12,0]} size={[2.8,.24,2.8]} color={activated?'#8effcb':'#405157'}/></group>;}
export function LearningSites({world}:{world:WorldId}){return <>{sitesFor(world).map(site=><LearningSite key={site.id} site={site}/>)}</>;}
export function WorldCaches({world}:{world:WorldId}){const collected=useGame(s=>s.collected),mode=useGame(s=>s.mode);return <>{worldLoot(world,mode).filter(l=>!collected.includes(l.id)).map(l=><group key={l.id} position={l.position}><Solid p={[0,.1,0]} size={[.7,.2,.7]}/><Float speed={2.5} floatIntensity={.3}><mesh position={[0,.7,0]} rotation={[0,Math.PI/4,0]}><octahedronGeometry args={[.4]}/><meshStandardMaterial color={ITEM_INFO[l.kind].color} emissive={ITEM_INFO[l.kind].color} emissiveIntensity={.5}/></mesh></Float></group>)}</>;}
export function ExitBeacon({world}:{world:WorldId}){const ready=useGame(s=>sitesFor(world).every(site=>s.universe.puzzles[site.id]?.done));return <group position={[0,0,-30]}><mesh rotation={[-Math.PI/2,0,0]} position={[0,.08,0]}><ringGeometry args={[1.7,1.9,32]}/><meshBasicMaterial color={ready?'#eaffaa':'#627a8f'} side={2}/></mesh><Sign text={ready?'WORLD COMPLETE  /  E TO EXTRACT':'EXTRACTION  /  RESTORE ALL BEACONS'} position={[0,2.9,0]} scale={.7}/></group>;}
export function NeonTrees(){
 const trunks=useRef<InstancedMesh>(null),leaves=useRef<InstancedMesh>(null);
 const transforms=useMemo(()=>Array.from({length:48},(_,i)=>{const side=i%2===0?-1:1;return {x:side*(29+(i%4)*2.5),z:23-Math.floor(i/2)*2.5,h:4+(i%5)*.7};}),[]);
 useEffect(()=>{const o=new Object3D();transforms.forEach((p,i)=>{o.position.set(p.x,p.h/2,p.z);o.scale.set(1,p.h,1);o.updateMatrix();trunks.current!.setMatrixAt(i,o.matrix);o.position.y=p.h;o.scale.set(2.3,2.8,2.3);o.updateMatrix();leaves.current!.setMatrixAt(i,o.matrix);});trunks.current!.instanceMatrix.needsUpdate=true;leaves.current!.instanceMatrix.needsUpdate=true;},[transforms]);
 return <><instancedMesh ref={trunks} args={[undefined,undefined,transforms.length]}><cylinderGeometry args={[.15,.3,1,5]}/><meshStandardMaterial color="#3e6a69"/></instancedMesh><instancedMesh ref={leaves} args={[undefined,undefined,transforms.length]}><coneGeometry args={[1,2,5]}/><meshStandardMaterial color="#21584e" emissive="#25ad80" emissiveIntensity={.25} flatShading/></instancedMesh></>;
}
export function SelectedPreview(){const world=useGame(s=>s.world),color=WORLDS[world].color;return <group position={[-1,1.9,-4]} scale={.65}>
 <mesh ><cylinderGeometry args={[2,2,.08,32]}/><meshStandardMaterial color="#223b44" wireframe/></mesh>
 {world==='dbms'?[0,1,2,3,4].map(i=><Solid key={i} p={[(i-2)*.7,.4+i%3*.35,0]} size={[.5,.8+i%3*.7,.6]} color={color}/>):world==='dsa'?[0,1,2,3,4].map(i=><mesh key={i} position={[(i-2)*.7,.8,i%2*.5]}><coneGeometry args={[.45,1.5,5]}/><meshStandardMaterial color={color} emissive={color} emissiveIntensity={.2}/></mesh>):<mesh rotation={[.5,.3,0]} position={[0,.8,0]}><torusGeometry args={[1.4,.25,8,24]}/><meshStandardMaterial color={color} emissive={color} emissiveIntensity={.25}/></mesh>}
 <Sign text={WORLDS[world].name.toUpperCase()} position={[0,2.3,0]} scale={.7} color={color}/>
 </group>;}
