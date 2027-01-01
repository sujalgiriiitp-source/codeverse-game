import {useLayoutEffect,useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import {Color,InstancedMesh,Object3D} from 'three';
import {useCameraPreferences} from '../../game/camera';
import {useGame} from '../../game/store';
import {dispatchJob} from '../../game/learning/dispatch';
import {missionById} from '../../game/world';

// The preview in the terminal and this courier use the same route decisions.
// Account-specific records change the IDs, never the locations of the bays.
const routes=dispatchJob('primary').trials;
const gate=missionById('primary').position;
const parts:[number,number,number,number,number,number,string][]=[
  [0,0,0,.62,.22,.42,'#e0edf3'],[0,0,.216,.36,.115,.025,'#182b3b'],
  [0,0,.233,.13,.052,.013,'#8dffed'],[0,-.27,0,.44,.31,.31,'#e6a558'],
  [0,-.27,0,.07,.32,.32,'#83402b']
];
for(const x of [-1,1])for(const z of [-1,1]){
  parts.push([x*.32,.01,z*.16,.48,.07,.07,'#446079'],
    [x*.56,.065,z*.16,.13,.16,.13,'#e8f3f4'],
    [x*.56,.16,z*.16,.45,.025,.052,'#83d9d8']);
}

export function DispatchDrone(){
  const ref=useRef<InstancedMesh>(null);
  useLayoutEffect(()=>{
    const matrix=new Object3D(),color=new Color(),mesh=ref.current!;
    parts.forEach(([x,y,z,w,h,d,tint],i)=>{
      matrix.position.set(x,y,z);
      matrix.scale.set(w,h,d);
      matrix.updateMatrix();
      mesh.setMatrixAt(i,matrix.matrix);
      mesh.setColorAt(i,color.set(tint));
    });
    mesh.instanceMatrix.needsUpdate=true;
    mesh.instanceColor!.needsUpdate=true;
    mesh.computeBoundingSphere();
  },[]);
  useFrame(({clock},dt)=>{
    const drone=ref.current!,s=useGame.getState();
    const still=useCameraPreferences.getState().reducedMotion;
    const port=s.solved.includes('primary')?'South':
      s.activeChallenge==='primary'&&s.selectedAnswer!==null?routes[s.selectedAnswer]?.destinations[0]:null;
    const dx=(port==='South'?3.8:port==='North'?-3.8:-1.6)-drone.position.x;
    drone.position.x+=dx*(still?1:1-Math.exp(-dt*3));
    drone.rotation.z=still?0:-Math.max(-.23,Math.min(.23,dx*.08));
    drone.position.y=2.45+(still?0:Math.sin(clock.elapsedTime*2.1)*.08);
  });
  return <instancedMesh ref={ref} position={[-1.6,2.45,gate[2]-.65]} args={[undefined,undefined,parts.length]}>
    <boxGeometry/><meshStandardMaterial roughness={.57} metalness={.16}/>
  </instancedMesh>;
}
