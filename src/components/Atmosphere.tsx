import {useMemo,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {BackSide,Color,Group} from 'three';
import {useCameraPreferences} from '../game/camera';
import {WORLDS,type WorldId} from '../game/universe/worlds';

const palette={
  dbms:['#071429','#348c9e','#f7bb80'],
  dsa:['#092632','#46bfa5','#ffeeb8'],
  os:['#050a22','#524c99','#bda8ff'],
};
const vertex=`
  varying vec3 ray;
  void main(){
    ray=position;
    vec4 clip=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
    gl_Position=clip.xyww;
  }`;
const fragment=`
  varying vec3 ray;
  uniform vec3 zenith, horizon, sun;
  void main(){
    vec3 d=normalize(ray);
    float h=max(d.y,0.);
    float glow=max(0.,dot(d,normalize(vec3(.24,.16,-1.))));
    vec3 sky=mix(zenith,horizon,exp(-h*5.));
    sky+=sun*(.42*pow(glow,18.)+.48*pow(glow,150.)+smoothstep(.996,.997,glow));
    vec2 tile=d.xz/max(.05,d.y)*120.;
    float rnd=fract(sin(dot(floor(tile),vec2(127.1,311.7)))*43758.5453);
    sky+=smoothstep(.989,1.,rnd)*(1.-smoothstep(.04,.25,length(fract(tile)-.5)))*smoothstep(.12,.45,h);
    gl_FragColor=vec4(sky,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
export function Atmosphere({world}:{world:WorldId}){
  const uniforms=useMemo(()=>{
    const [top,edge,light]=palette[world];
    return {zenith:{value:new Color(top)},horizon:{value:new Color(edge)},sun:{value:new Color(light)}};
  },[world]);
  return <mesh frustumCulled={false} renderOrder={-100}>
    <sphereGeometry args={[1,32,16]}/>
    <shaderMaterial side={BackSide} depthWrite={false} uniforms={uniforms} vertexShader={vertex} fragmentShader={fragment}/>
  </mesh>;
}

export function LaunchGate({world}:{world:WorldId}){
  const rotor=useRef<Group>(null);
  const accent=WORLDS[world].color;
  useFrame((_,dt)=>{
    if(rotor.current&&!useCameraPreferences.getState().reducedMotion)rotor.current.rotation.z+=dt*.09;
  });
  return <group position={[1,1.18,-1.9]}>
    <mesh><circleGeometry args={[1.9,96]}/><meshBasicMaterial color="#071e30" transparent opacity={.78} depthWrite={false}/></mesh>
    <mesh><ringGeometry args={[1.88,1.98,128]}/><meshStandardMaterial color="#304953" metalness={.5}/></mesh>
    <mesh><ringGeometry args={[1.83,1.85,128]}/><meshBasicMaterial color={accent}/></mesh>
    <mesh><ringGeometry args={[1.46,1.47,128]}/><meshBasicMaterial color="#63999e"/></mesh>
    <group ref={rotor}>
      {[0,1,2].map(i=><mesh key={i}><ringGeometry args={[2.04,2.08,48,1,i*2*Math.PI/3,1.2]}/><meshBasicMaterial color={accent}/></mesh>)}
    </group>
    <pointLight color={accent} intensity={13} distance={5}/>
  </group>;
}
