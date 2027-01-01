import {useEffect} from 'react';
import {useThree} from '@react-three/fiber';
import {Color,EquirectangularReflectionMapping,type Texture} from 'three';
import type {WorldId} from '../../game/universe/worlds';

// CC0 Poly Haven panoramas. Load only the current biome, with no CDN requests.
const probes={
  dbms:()=>import('@pmndrs/assets/hdri/city.exr.js'),
  dsa:()=>import('@pmndrs/assets/hdri/forest.exr.js'),
  os:()=>import('@pmndrs/assets/hdri/night.exr.js'),
  nexus:()=>import('@pmndrs/assets/hdri/lobby.exr.js'),
};
export function Sky({world}:{world:WorldId|'nexus'}){
  const scene=useThree(s=>s.scene);
  useEffect(()=>{
    let active=true,probe:Texture|undefined;
    const fallback=new Color(world==='dbms'?'#9cabbc':world==='dsa'?'#749887':'#0c1427');
    scene.background=fallback;
    const old=scene.environmentIntensity,oldSky=scene.backgroundIntensity;
    async function load(){
      const [{EXRLoader},image]=await Promise.all([import('three/examples/jsm/loaders/EXRLoader.js'),probes[world]()]);
      if(!active)return;
      const texture=await new EXRLoader().loadAsync(image.default);
      if(!active){texture.dispose();return;}
      probe=texture;
      texture.mapping=EquirectangularReflectionMapping;
      scene.environment=texture;
      scene.environmentIntensity=world==='dbms'?.46:.35;
      if(world!=='nexus'){
        scene.background=texture;
        scene.backgroundIntensity=world==='os'?.3:.68;
      }
    }
    load().catch(()=>{if(active)console.warn('HDR sky unavailable. Using local sky lighting.');});
    return ()=>{
      active=false;
      if(probe&&scene.environment===probe){scene.environment=null;scene.environmentIntensity=old;}
      if(scene.background===fallback||(probe&&scene.background===probe)){scene.background=null;scene.backgroundIntensity=oldSky;}
      probe?.dispose();
    };
  },[scene,world]);
  return null;
}
