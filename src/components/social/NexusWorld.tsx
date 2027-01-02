import {Surface} from '../environment/Surfaces';
import {NEXUS_CORE_SIGN,NEXUS_NAME,NEXUS_PORTALS,NEXUS_WALLS} from '../../game/nexus';
import {Sign} from '../World';

export function NexusWorld(){
  return <group>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.03,0]} receiveShadow>
      <planeGeometry args={[40,36]}/><Surface finish="deck" width={40} length={36} tint="#405566"/>
    </mesh>
    {NEXUS_WALLS.map(wall=><group key={wall.id} position={[wall.x,0,wall.z]}>
      <mesh position={[0,wall.h/2,0]}><boxGeometry args={[wall.w,wall.h,wall.d]}/><meshStandardMaterial color="#203249" metalness={.65}/></mesh>
      <mesh position={[0,wall.h+.045,0]}><boxGeometry args={[wall.w,.08,wall.d]}/><meshBasicMaterial color="#4ab8bb"/></mesh>
    </group>)}
    <mesh position={[0,4.4,0]} rotation={[.26,.45,.24]}>
      <octahedronGeometry args={[1.3]}/><meshBasicMaterial color="#8fffe6" wireframe/>
    </mesh>
    <Sign text={NEXUS_NAME.toUpperCase()} position={[0,6,-4]} color="#c7ffec" scale={1.2}/>
    <Sign text="NEX · COMMUNITY CORE" position={NEXUS_CORE_SIGN} color="#8fffe6" scale={.55}/>
    {NEXUS_PORTALS.map(portal=><group key={portal.world} position={portal.position}>
      <mesh rotation={[-Math.PI/2,0,0]} position={[0,.025,0]}>
        <ringGeometry args={[2.15,2.26,40]}/><meshBasicMaterial color={portal.color}/>
      </mesh>
      <mesh position={[0,2.15,-.9]}>
        <torusGeometry args={[1.8,.13,10,40]}/><meshBasicMaterial color={portal.color}/>
      </mesh>
      <mesh position={[0,2.15,-.95]}>
        <circleGeometry args={[1.72,40]}/><meshBasicMaterial color={portal.color} transparent opacity={.15} depthWrite={false}/>
      </mesh>
      <Sign text={portal.label} position={[0,4.4,-.65]} color={portal.color} scale={.7}/>
    </group>)}
    {[[-9,8],[9,8],[-13,-2],[13,-2]].map(([x,z])=><group key={x+','+z} position={[x,.02,z]}>
      <mesh rotation={[-Math.PI/2,0,0]}><ringGeometry args={[1.6,1.65,32]}/><meshBasicMaterial color="#496d86"/></mesh>
    </group>)}
    {[-12,0,12].map(x=><mesh key={x} position={[x,.01,-5]}><boxGeometry args={[.085,.02,8]}/><meshBasicMaterial color="#43828d"/></mesh>)}
  </group>;
}
