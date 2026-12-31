import {Sparkles} from '@react-three/drei';
import {onlineBridge} from '../../network/bridge';
import {useGame} from '../../game/store';
import {useGraphics} from '../../game/graphicsSettings';
import {FOREST_OBSTACLES,ARRAY_BARRIER,LINK_BARRIER} from '../../game/universe/worlds';
import {ExitBeacon,LearningSites,NeonTrees,Solid,WorldCaches} from './WorldElements';
export default function DSAForest(){const puzzles=useGame(s=>s.universe.puzzles),quality=useGraphics(s=>s.quality);return <group>
 {[-46.5,46.5].map(x=><mesh key={x} position={[x,-.02,0]} rotation={[-Math.PI/2,0,0]} receiveShadow><planeGeometry args={[87,180]}/><meshStandardMaterial color="#102e29" roughness={.95}/></mesh>)}
 <Solid p={[0,-.12,40]} size={[6,.2,100]} color="#102e29"/><Solid p={[0,-.12,-58]} size={[6,.2,64]} color="#102e29"/>
 <mesh position={[0,-1.5,-13]} rotation={[-Math.PI/2-Math.atan(.5),0,0]} receiveShadow><planeGeometry args={[6,Math.hypot(6,3)]}/><meshStandardMaterial color="#28443f"/></mesh>
 <Solid p={[0,-3.12,-19]} size={[6,.24,6]} color="#28443f"/>
 <mesh position={[0,-1.5,-24]} rotation={[-Math.PI/2+Math.atan(.75),0,0]} receiveShadow><planeGeometry args={[6,5]}/><meshStandardMaterial color="#28443f"/></mesh>
 {[-3,3].map(x=><Solid key={x} p={[x,-1.5,-19]} size={[.15,3,6]} color="#345b55"/>)}
 <Solid p={[0,-2.95,-19]} size={[.13,.06,5.7]} color="#6effc6" glow/>
 <mesh position={[0,-1.6,-19]}><octahedronGeometry args={[.7]}/><meshStandardMaterial color="#bdabff" emissive="#bdabff" emissiveIntensity={.5} wireframe/></mesh>
 <Solid p={[0,.02,6.5]} size={[6,.035,33]} color="#244a42"/>
 {[12,-1,-14,-27].map(z=><Solid key={z} p={[0,.04,z]} size={[46,.025,.16]} color="#478f76" glow/>)}
 {[-26.8,26.8].map(x=><Solid key={x} p={[x,.1,-5]} size={[.14,.2,56]} color="#63dda8" glow/>)}
 {FOREST_OBSTACLES.map(c=><group key={c.id}><Solid p={[c.x,c.h/2,c.z]} size={[c.w,c.h,c.d]} color={c.id.startsWith('tree')?'#31574a':'#38545e'}/>{c.id.startsWith('tree')?<mesh position={[c.x,c.h,c.z]}><icosahedronGeometry args={[2,0]}/><meshStandardMaterial color="#36a57e" emissive="#278b74" emissiveIntensity={.25}/></mesh>:<Solid p={[c.x,c.h,c.z]} size={[c.w+.5,.12,c.d+.5]} color="#6effc6" glow/>}</group>)}
 {[{c:ARRAY_BARRIER,id:'array' as const},{c:LINK_BARRIER,id:'linked' as const}].map(({c,id})=>!onlineBridge.isActive()&&!puzzles[id]?.done&&<mesh key={id} position={[c.x,c.h/2,c.z]}><boxGeometry args={[c.w,c.h,c.d]}/><meshStandardMaterial color="#ffac71" wireframe transparent opacity={.7}/></mesh>)}
 <NeonTrees/><LearningSites world="dsa"/><WorldCaches world="dsa"/><ExitBeacon world="dsa"/>
 {quality==='high'&&<Sparkles count={60} scale={[52,9,55]} position={[0,3,-5]} color="#65ffd1" size={2} speed={.3}/>}
 </group>;}
