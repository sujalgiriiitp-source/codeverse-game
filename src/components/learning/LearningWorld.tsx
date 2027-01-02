import {useField} from './field';
import {CARD_RADIUS,inField} from '../../game/curriculum/visit';
import {useLearning,labStep,learningAction} from '../../network/learning-state';
import {useGame} from '../../game/store';
import {labsIn,labConcept,labOffset} from '../../game/learning/catalog';
import {useMultiplayer} from '../../network/state';
import {Sign} from '../World';
import {distanceXZ} from '../../game/world';
export function LearningWorld(){
 const world=useGame(s=>s.world),position=useGame(s=>s.position),online=useMultiplayer(s=>s.room),attempt=useLearning(s=>s.attempt),busy=useLearning(s=>s.busy),mastery=useLearning(s=>s.summary?.mastery);
 const pin=useField(s=>s.target);
 const tracking=useGame(s=>!!pin&&inField(s,!!online,pin));
 if(online?.mode==='arena')return null;const c=attempt?labConcept(attempt.concept):null;
 return <>
 {pin&&tracking&&<group position={pin.landmark.position}>
   <mesh rotation={[-Math.PI/2,0,0]} position={[0,.07,0]}>
     <ringGeometry args={[CARD_RADIUS-.12,CARD_RADIUS,32]}/><meshBasicMaterial color="#78f8ff"/>
   </mesh>
   <mesh position={[0,2.9,0]}><octahedronGeometry args={[.3]}/><meshBasicMaterial color="#78f8ff"/></mesh>
 </group>}
 {labsIn(world).map(lab=>{const learned=mastery?.some(m=>m.concept===lab.id&&m.successes>0),near=distanceXZ(position,lab.position)<8;
  const [offset,,front]=labOffset(world,lab.id);return <group key={lab.id} position={lab.position}>
  <group position={[offset,0,front]} onClick={e=>{e.stopPropagation();if(near){useLearning.setState({open:true});if(online)void learningAction('/api/learning/start',{concept:lab.id});}}}>
    <mesh position={[0,.6,0]} castShadow><boxGeometry args={[.46,1.2,.37]}/><meshStandardMaterial color="#35434c" metalness={.3}/></mesh>
    <mesh position={[0,1.31,0]} rotation={[-.22,0,0]}><boxGeometry args={[.72,.53,.41]}/><meshStandardMaterial color="#8b9090"/>
      <mesh position={[0,0,.21]}><planeGeometry args={[.59,.37]}/><meshBasicMaterial color={learned?'#cfff83':'#65e5e1'}/></mesh>
    </mesh>
    <mesh position={[0,.14,0]}><boxGeometry args={[.62,.28,.53]}/><meshStandardMaterial color="#1e3038"/></mesh>
  </group>
  <Sign text={'NEX LAB / '+lab.name.toUpperCase()} position={[offset,2.1,front]} color="#8ffaf0" scale={.28}/>
  {near&&learned&&<mesh position={[offset,2.8,front]}><octahedronGeometry args={[.35]}/><meshBasicMaterial color="#d7ff7f"/></mesh>}
 </group>;})}
 {c&&attempt?.view&&c.world===world&&<group position={c.position}>{attempt.view.nodes.map((node,i)=>{const x=(i%5-Math.min(4,attempt.view!.nodes.length-1)/2)*1.35,z=-3-Math.floor(i/5)*1.7;return <group key={node.id} position={[x,0,z]}><mesh position={[0,node.visited?.25:.75,0]} onClick={e=>{e.stopPropagation();if(!busy&&distanceXZ(position,c.position)<8)labStep(node.id);}}><boxGeometry args={[1,.7,1]}/><meshStandardMaterial color={node.visited?'#37565b':node.active?'#d7ff7f':'#65e5e1'} emissive="#1d7474" emissiveIntensity={.3}/></mesh><Sign text={node.label} position={[0,1.4,0]} scale={.3} color="#f3ffcf"/>{node.detail&&<Sign text={node.detail} position={[0,1.05,.1]} scale={.15}/>}</group>;})}
  {attempt.view.edges?.map(([a,b],i)=>{const ai=attempt.view!.nodes.findIndex(n=>n.id===a),bi=attempt.view!.nodes.findIndex(n=>n.id===b),x1=(ai-2)*1.35,x2=(bi-2)*1.35;return <mesh key={i} position={[(x1+x2)/2,.15,-3]}><boxGeometry args={[Math.abs(x1-x2),.05,.05]}/><meshBasicMaterial color="#b4df63"/></mesh>;})}
 </group>}</>;
}
