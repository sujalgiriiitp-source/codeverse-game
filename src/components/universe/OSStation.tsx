import {Surface} from '../environment/Surfaces';
import {Stars} from '@react-three/drei';
import {STATION_OBSTACLES} from '../../game/universe/worlds';
import {ExitBeacon,LearningSites,Solid,WorldCaches} from './WorldElements';
export default function OSStation(){return <group>
 <Stars radius={95} depth={30} count={1300} factor={3} saturation={.3} fade speed={.15}/>
 <mesh position={[0,-.2,-5]} receiveShadow><boxGeometry args={[55,.4,57]}/><Surface finish="deck" width={55} length={57} tint="#384868"/></mesh>
 <Solid p={[0,.012,-5]} size={[5,.02,55]} color="#35405e"/>
 {[12,-3,-18,-28].map(z=><Solid key={z} p={[0,.025,z]} size={[50,.02,.2]} color="#7c87da" glow/>)}
 {[-27,27].map(x=><group key={x}><Solid p={[x,1,-5]} size={[.18,2,56]} color="#586c9a"/><Solid p={[x,2,-5]} size={[.22,.08,56]} color="#b7a3ff" glow/></group>)}
 {[-33,23].map(z=><Solid key={z} p={[0,1,z]} size={[54,2,.18]} color="#586c9a"/>)}
 {STATION_OBSTACLES.map(c=><group key={c.id}><Solid p={[c.x,c.h/2,c.z]} size={[c.w,c.h,c.d]} color="#334563"/>{[.6,1.3,2,2.7].map(y=><Solid key={y} p={[c.x,y,c.z+c.d/2+.03]} size={[c.w*.7,.06,.05]} color="#bdabff" glow/>)}</group>)}
 {[-12,12].map(x=><mesh key={x} position={[x,12,-43]} rotation={[Math.PI/2,0,0]}><torusGeometry args={[8,.45,8,40]}/><meshStandardMaterial color="#637ab0" emissive="#4a65a0" emissiveIntensity={.3}/></mesh>)}
 <mesh position={[25,24,-80]}><sphereGeometry args={[18,24,16]}/><meshStandardMaterial color="#365574" emissive="#1b355c" emissiveIntensity={.3}/></mesh>
 <LearningSites world="os"/><WorldCaches world="os"/><ExitBeacon world="os"/>
 </group>;}
