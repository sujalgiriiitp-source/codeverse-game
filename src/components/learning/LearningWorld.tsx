import {useLearning,labStep,learningAction} from '../../network/learning-state';
import {useGame} from '../../game/store';
import {labsIn,labConcept} from '../../game/learning/catalog';
import {useMultiplayer} from '../../network/state';
import {Sign} from '../World';
import {distanceXZ} from '../../game/world';
export function LearningWorld(){
 const world=useGame(s=>s.world),position=useGame(s=>s.position),online=useMultiplayer(s=>s.room),attempt=useLearning(s=>s.attempt),busy=useLearning(s=>s.busy),mastery=useLearning(s=>s.summary?.mastery);
 if(online?.mode==='arena')return null;const c=attempt?labConcept(attempt.concept):null;
 return <>{labsIn(world).map(lab=>{const learned=mastery?.some(m=>m.concept===lab.id&&m.successes>0),near=distanceXZ(position,lab.position)<8;return <group key={lab.id} position={lab.position}>
  <mesh position={[2.5,.8,1.8]} onClick={e=>{e.stopPropagation();if(near){useLearning.setState({open:true});if(online)void learningAction('/api/learning/start',{concept:lab.id});}}}><cylinderGeometry args={[.45,.65,1.5,6]}/><meshStandardMaterial color={learned?'#cfff83':'#65e5e1'} emissive={learned?'#b4df63':'#2abdb7'} emissiveIntensity={.45}/></mesh>
  <Sign text={'NEX LAB / '+lab.name.toUpperCase()} position={[2.5,2.4,1.8]} color="#8ffaf0" scale={.28}/>
  {near&&learned&&<mesh position={[2.5,3.4,1.8]}><octahedronGeometry args={[.35]}/><meshBasicMaterial color="#d7ff7f"/></mesh>}
 </group>;})}
 {c&&attempt?.view&&c.world===world&&<group position={c.position}>{attempt.view.nodes.map((node,i)=>{const x=(i%5-Math.min(4,attempt.view!.nodes.length-1)/2)*1.35,z=-3-Math.floor(i/5)*1.7;return <group key={node.id} position={[x,0,z]}><mesh position={[0,node.visited?.25:.75,0]} onClick={e=>{e.stopPropagation();if(!busy&&distanceXZ(position,c.position)<8)labStep(node.id);}}><boxGeometry args={[1,.7,1]}/><meshStandardMaterial color={node.visited?'#37565b':node.active?'#d7ff7f':'#65e5e1'} emissive="#1d7474" emissiveIntensity={.3}/></mesh><Sign text={node.label} position={[0,1.4,0]} scale={.3} color="#f3ffcf"/>{node.detail&&<Sign text={node.detail} position={[0,1.05,.1]} scale={.15}/>}</group>;})}
  {attempt.view.edges?.map(([a,b],i)=>{const ai=attempt.view!.nodes.findIndex(n=>n.id===a),bi=attempt.view!.nodes.findIndex(n=>n.id===b),x1=(ai-2)*1.35,x2=(bi-2)*1.35;return <mesh key={i} position={[(x1+x2)/2,.15,-3]}><boxGeometry args={[Math.abs(x1-x2),.05,.05]}/><meshBasicMaterial color="#b4df63"/></mesh>;})}
 </group>}</>;
}
