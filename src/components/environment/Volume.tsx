import {useFrame} from '@react-three/fiber';
import {useMemo,useRef} from 'react';
import {AdditiveBlending,BackSide,Points} from 'three';
import {useGraphics} from '../../game/graphicsSettings';
import {useCameraPreferences} from '../../game/camera';
import {profiles} from '../../game/environment';

const volumeVertex=`
  varying vec3 local,observer;
  void main(){
    local=position;
    observer=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`;
// Integrate a tapered pool of suspended dust inside a 2 x 5 x 2 m volume.
// Volume bounds keep the marching work off the rest of the screen.
const volumeFragment=`
  varying vec3 local,observer;
  void main(){
    vec3 direction=normalize(observer-local);
    float scatter=0.;
    for(int i=0;i<8;i++){
      vec3 p=local+direction*(float(i)+.5)*.32;
      float t=clamp((2.5-p.y)/5.,0.,1.);
      float width=.14+t*.85;
      float beam=1.-smoothstep(.16,1.,length(p.xz)/width);
      scatter+=beam*smoothstep(0.,.038,t)*(1.-smoothstep(.75,1.,t))/(1.+t*t*9.);
    }
    gl_FragColor=vec4(1.,.83,.56,scatter*.044);
    #include <colorspace_fragment>
  }`;
function Shaft({x,z}:{x:number;z:number}){
  return <mesh position={[x,2.68,z]} renderOrder={2}>
    <boxGeometry args={[2,5,2]}/>
    <shaderMaterial vertexShader={volumeVertex} fragmentShader={volumeFragment} side={BackSide}
      transparent depthWrite={false} blending={AdditiveBlending}/>
  </mesh>;
}
function Dust({count,city}:{count:number;city:boolean}){
  const ref=useRef<Points>(null);
  const positions=useMemo(()=>{
    const points=new Float32Array(count*3);
    for(let i=0;i<count;i++){
      const lit=city&&i%3!==0;
      points[i*3]=lit?(i%2?5.8:-5.8)+Math.sin(i*1.9)*.66:Math.sin(i*4.7)*19;
      points[i*3+1]=.5+((i*173)%488)*.009;
      points[i*3+2]=lit?4.25+Math.cos(i*3.88)*.56:12-Math.cos(i*3.4)*26;
    }
    return points;
  },[city,count]);
  useFrame(({clock})=>{
    const t=clock.elapsedTime;
    ref.current!.position.set(.22*Math.sin(t*.35),.18*Math.cos(t*.5),.14*Math.cos(t*.29));
  });
  return <points ref={ref}>
    <bufferGeometry><bufferAttribute attach="attributes-position" args={[positions,3]}/></bufferGeometry>
    <pointsMaterial transparent size={.032} color="#ffebb4" opacity={.49} depthWrite={false} blending={AdditiveBlending}/>
  </points>;
}

export function Particles({city}:{city:boolean}){
  const profile=useGraphics(s=>profiles[s.quality]);
  const still=useCameraPreferences(s=>s.reducedMotion);
  return <>
    {city&&profile.shafts>0&&<><Shaft x={-5.8} z={4.35}/><Shaft x={5.8} z={4.35}/></>}
    {city&&profile.shafts>2&&<><Shaft x={-24} z={-1}/><Shaft x={24} z={-1}/></>}
    {!still&&profile.dust>0&&<Dust count={profile.dust} city={city}/>}
  </>;
}
