import {useFrame,useThree} from '@react-three/fiber';
import {useMemo,useRef} from 'react';
import {Color,DirectionalLight,HemisphereLight} from 'three';
import {useCameraPreferences} from '../../game/camera';
import {daylight,profiles} from '../../game/environment';
import {useGraphics} from '../../game/graphicsSettings';

// Advance scene time independently of networking. Reduced motion fixes the
// sun at the arrival angle. No moving hitboxes or time-dependent rewards.
export function Daylight({city}:{city:boolean}){
  const sky=useRef<HemisphereLight>(null),key=useRef<DirectionalLight>(null);
  const phase=useRef(0);
  const size=useGraphics(s=>profiles[s.quality].shadows);
  const scene=useThree(s=>s.scene);
  const colors=useMemo(()=>['#273a66','#eff4ff','#635867','#c2b39d','#98b7ff','#ffdbaf','#243a50','#ccd7dd'].map(c=>new Color(c)),[]);
  useFrame((_,dt)=>{
    if(!city||!sky.current||!key.current)return;
    if(!useCameraPreferences.getState().reducedMotion)phase.current+=Math.min(dt,.1);
    const sun=daylight(phase.current);
    const fill=sky.current,light=key.current;
    fill.intensity=1.04+sun*.76;
    fill.color.lerpColors(colors[0],colors[1],sun);
    fill.groundColor.lerpColors(colors[2],colors[3],sun);
    light.intensity=.57+sun*2.81;
    light.color.lerpColors(colors[4],colors[5],sun);
    light.position.set(-22,14+25*sun,23);
    scene.fog?.color.lerpColors(colors[6],colors[7],sun);
    if(scene.environment){
      scene.environmentIntensity=.17+sun*.28;
      scene.backgroundIntensity=.06+sun*.64;
    }
  });
  return <>
    <hemisphereLight ref={sky} args={['#c3e2ed','#23352e',1.7]}/>
    <directionalLight ref={key} key={size} position={[15,24,14]} intensity={2.9} color="#ffe8c8"
      castShadow={!!size} shadow-mapSize-width={size||512} shadow-mapSize-height={size||512}
      shadow-camera-left={-32} shadow-camera-right={32} shadow-camera-top={32} shadow-camera-bottom={-32}
      shadow-camera-far={95} shadow-normalBias={.024} shadow-bias={-.0004}/>
    <directionalLight position={[-12,8,-15]} intensity={city?.41:2.3} color="#7dcfff"/>
  </>;
}
