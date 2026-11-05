import {ARENA_TERMINALS,ARENA_WALLS} from '../../game/arena/map';
import {useMultiplayer} from '../../network/state';
import {Sign} from '../World';
const colors={dbms:'#d7ff7f',dsa:'#6effc6',os:'#b7a3ff'};
export function ArenaWorld(){const arena=useMultiplayer(s=>s.snapshot?.arena);if(!arena)return null;
 return <group>
  <mesh rotation={[-Math.PI/2,0,0]} receiveShadow><planeGeometry args={[56,68]}/><meshStandardMaterial color="#10232d" roughness={.9}/></mesh>
  <gridHelper args={[60,30,'#326572','#1a3846']} position={[0,.015,-5]}/>
  {ARENA_WALLS.map(c=><mesh key={c.id} position={[c.x,c.h/2,c.z]} castShadow receiveShadow><boxGeometry args={[c.w,c.h,c.d]}/><meshStandardMaterial color={c.x<0?'#344a46':'#2c4456'} metalness={.35} roughness={.65}/></mesh>)}
  <Sign text="SQL DISTRICT" position={[-17,6,3]} color={colors.dbms} scale={.9}/><Sign text="ALGORITHM FOREST" position={[16,6,3]} color={colors.dsa} scale={.75}/>
  <Sign text="OS SECTOR" position={[0,6,-24]} color={colors.os} scale={1}/><Sign text="CENTRAL CORE" position={[0,4,-5]} color="#ffcc76" scale={.6}/>
  {[9,25].flatMap(x=>[-1,12,20].map(z=><group key={x+':'+z} position={[x,0,z]}><mesh position={[0,1.5,0]}><cylinderGeometry args={[.22,.35,3,6]}/><meshStandardMaterial color="#355e50"/></mesh><mesh position={[0,3.2,0]}><coneGeometry args={[1.1,3,7]}/><meshStandardMaterial color="#267b60"/></mesh></group>))}
  {ARENA_TERMINALS.filter(t=>arena.challengeIds.includes(t.id)).map(t=><group key={t.id} position={t.position}><mesh position={[0,.6,0]}><boxGeometry args={[1.2,1.2,1.2]}/><meshStandardMaterial color="#173a48" emissive={t.color} emissiveIntensity={arena.claims[t.id]?.12:.35} metalness={.7}/></mesh><mesh rotation={[-Math.PI/2,0,0]} position={[0,.03,0]}><ringGeometry args={[1.3,1.45,24]}/><meshBasicMaterial color={arena.claims[t.id]?'#ffa35c':t.color} side={2}/></mesh><Sign text={t.name} position={[0,2.3,0]} scale={.35} color={t.color}/></group>)}
  {arena.loot.map(l=><group key={l.id} position={l.position}><mesh position={[0,.35,0]}><octahedronGeometry args={[.35]}/><meshStandardMaterial color={l.kind==='health'?'#ff8493':l.kind==='plasma'?'#ffbd88':'#8bdfed'} emissive="#327b87" emissiveIntensity={.6}/></mesh><Sign text={l.kind.toUpperCase()} position={[0,1,0]} scale={.25} color="#b7eef7"/></group>)}
  <group position={[arena.storm.x,0,arena.storm.z]}><mesh position={[0,5,0]} scale={[arena.storm.radius,1,arena.storm.radius]}><cylinderGeometry args={[1,1,10,64,1,true]}/><meshBasicMaterial color="#c98bff" wireframe transparent opacity={.25} side={2} depthWrite={false}/></mesh><mesh rotation={[-Math.PI/2,0,0]} position={[0,.04,0]} scale={[arena.storm.nextRadius,arena.storm.nextRadius,1]}><ringGeometry args={[.985,1,64]}/><meshBasicMaterial color="#6effc6" side={2} transparent opacity={.6}/></mesh></group>
 </group>;
}
