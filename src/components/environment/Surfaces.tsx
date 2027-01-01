import {useEffect,useMemo} from 'react';
import {DataTexture,LinearFilter,LinearMipmapLinearFilter,RepeatWrapping} from 'three';
import {useGraphics} from '../../game/graphicsSettings';
import {makeTile,profiles,type Finish} from '../../game/environment';

export function useTile(finish:Finish,width:number,length:number,tile=4){
  const tier=useGraphics(s=>s.quality);
  const {mirror,tile:size}=profiles[tier];
  const wet=!!mirror&&finish==='asphalt';
  const maps=useMemo(()=>{
    const data=makeTile(size,finish,wet);
    function texture(bytes:Uint8Array){
      const t=new DataTexture(bytes,size,size);
      t.wrapS=t.wrapT=RepeatWrapping;
      t.repeat.set(width/tile,length/tile);
      t.generateMipmaps=true;
      t.minFilter=LinearMipmapLinearFilter;
      t.magFilter=LinearFilter;
      t.anisotropy=size===128?1:4;
      t.needsUpdate=true;
      return t;
    }
    const orm=texture(data.orm);
    return {map:texture(data.base),normalMap:texture(data.normal),roughnessMap:orm,aoMap:orm};
  },[size,finish,wet,width,length,tile]);
  useEffect(()=>()=>{maps.map.dispose();maps.normalMap.dispose();maps.aoMap.dispose();},[maps]);
  return maps;
}
export function Surface({finish,width,length,tint,tile}:{finish:Finish;width:number;length:number;tint:string;tile?:number}){
  const maps=useTile(finish,width,length,tile);
  return <meshStandardMaterial {...maps} color={tint} metalness={finish==='deck'?.44:.02} roughness={1}/>;
}
