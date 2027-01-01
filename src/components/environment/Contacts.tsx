import {useEffect,useLayoutEffect,useMemo,useRef} from 'react';
import {DataTexture,InstancedMesh,LinearFilter,Object3D} from 'three';
import {BUILDINGS,CITY_COVER,lootForMode} from '../../game/world';
import {useGame} from '../../game/store';

type Area=[x:number,z:number,width:number,length:number];
function shadowTexture(round:boolean){
  const size=64,bytes=new Uint8Array(size*size*4);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const a=Math.abs((x+.5)/32-1),b=Math.abs((y+.5)/32-1);
    const distance=round?Math.hypot(a,b):Math.hypot(Math.max(a-.56,0),Math.max(b-.56,0))/.44;
    const fade=1-Math.min(distance,1);
    bytes.set([255,255,255,Math.round(255*fade*fade*(3-2*fade))],4*(x+size*y));
  }
  const t=new DataTexture(bytes,size,size);
  t.minFilter=t.magFilter=LinearFilter;
  t.needsUpdate=true;
  return t;
}

export function FootShade(){
  const texture=useMemo(()=>shadowTexture(true),[]);
  useEffect(()=>()=>texture.dispose(),[texture]);
  return <><planeGeometry args={[2.9,3.35]}/><meshBasicMaterial map={texture} color="#0c0b0c" transparent opacity={.73} depthWrite={false}/></>;
}

export function Contacts({adventure}:{adventure:boolean}){
  const collected=useGame(s=>s.collected),mode=useGame(s=>s.mode);
  const shadow=useMemo(()=>shadowTexture(false),[]);
  useEffect(()=>()=>shadow.dispose(),[shadow]);
  const ref=useRef<InstancedMesh>(null);
  const areas=useMemo(()=>{
    const items:Area[]=[];
    for(const b of [...BUILDINGS,...CITY_COVER])if(b.id!=='archive-west'&&(!adventure||b.id!=='join-tower'))
      items.push([b.x,b.z,b.w+2.1,b.d+1.8]);
    for(const x of [-5.8,5.8])items.push([x,3,2.7,2.56]);
    for(const x of [-4.8,4.5,6.5])items.push([x,15.8,1.26,1.05]);
    for(const c of lootForMode(mode))if(!collected.includes(c.id))items.push([c.position[0],c.position[2],1.46,1]);
    for(const [x,z] of [[-7.9,5.3],[8.3,5],[-8.3,8.9],[8,9],[-19,-2],[23,-14]])items.push([x,z,2.74,2.74]);
    return items;
  },[adventure,mode,collected]);
  useLayoutEffect(()=>{
    const obj=new Object3D(),mesh=ref.current!;
    obj.rotation.x=-Math.PI/2;
    areas.forEach(([x,z,w,d],i)=>{
      obj.position.set(x,.046,z);
      obj.scale.set(w,d,1);
      obj.updateMatrix();
      mesh.setMatrixAt(i,obj.matrix);
    });
    mesh.instanceMatrix.needsUpdate=true;
    mesh.computeBoundingSphere();
  },[areas]);
  return <instancedMesh ref={ref} args={[undefined,undefined,areas.length]}>
    <planeGeometry/><meshBasicMaterial color="#100f14" map={shadow} transparent depthWrite={false} opacity={.49}/>
  </instancedMesh>;
}
