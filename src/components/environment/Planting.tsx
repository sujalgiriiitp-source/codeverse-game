import {useEffect,useLayoutEffect,useMemo,useRef} from 'react';
import {CanvasTexture,Color,DoubleSide,InstancedMesh,Object3D,type WebGLProgramParametersWithUniforms} from 'three';
import {useGraphics} from '../../game/graphicsSettings';
import {profiles} from '../../game/environment';
import {Batch,type Part} from './CityLayout';

type Plant = [x:number,z:number,height:number,spread:number];
const garden:Plant[]=Array.from({length:6},(_,i)=>{
  const a=i*Math.PI/3;
  return [-16+5*Math.cos(a),-8+5*Math.sin(a),3.4+i%3*.3,1.35];
});
const street:Plant[]=[...garden,[-7.9,5.3,5.3,1.7],[8.3,5,6.4,2.2],
  [-8.3,8.9,4.2,1.4],[8,9,4.4,1.55],[-19,-2,5.6,2],[23,-14,5.8,2.2]];
const forest:Plant[]=Array.from({length:52},(_,i)=>[(i%2?1:-1)*(28.3+i%5),24-Math.floor(i/2)*2.5,6.8+i%6,2.8]);

// Bake a cutout once. Each branch card contains a fan of elliptical leaves.
function leafCard(){
  const c=document.createElement('canvas');
  c.width=c.height=128;
  const g=c.getContext('2d')!;
  g.fillStyle='#fff';
  g.strokeStyle='#746956';
  g.lineWidth=2;
  for(let i=0;i<18;i++){
    const theta=i*2.4,x=64+Math.cos(theta)*(32+i%6*4),y=64+Math.sin(theta)*(28+i%5*5);
    g.beginPath();g.moveTo(64,72);g.lineTo(x,y);g.stroke();
    for(let j=0;j<18;j++){
      const a=theta+j*2.4;
      const l=154+(j*23+i*19)%102;
      g.fillStyle='rgb('+l+','+l+','+l+')';
      g.beginPath();
      g.ellipse(x+Math.sin(a)*(j%6)*3,y+Math.cos(a)*(j%7)*3,3+j%4,5+j%6,a,0,Math.PI*2);
      g.fill();
    }
  }
  return new CanvasTexture(c);
}

// Thin-leaf single-scattering approximation. Thickness decreases towards
// the blade tip. Attenuate transmitted direct light by optical path length.
function scatter(shader:WebGLProgramParametersWithUniforms){
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    #if NUM_DIR_LIGHTS > 0
      vec3 sun=directionalLights[0].direction;
      float path=(.22+.85*(1.-vUv.y))/max(.18,abs(dot(normal,sun)));
      float back=max(0.,-dot(normal,sun));
      float forwardLobe=pow(max(dot(-normalize(vViewPosition),sun),0.),4.);
      outgoingLight+=diffuseColor.rgb*directionalLights[0].color*exp(-path*vec3(1.1,.62,1.75))
        *back*(.26+forwardLobe*.65);
    #endif
    #include <opaque_fragment>
  `);
}
export function Planting({woods=false}:{woods?:boolean}){
  const leaves=useRef<InstancedMesh>(null);
  const quality=useGraphics(s=>s.quality),sss=profiles[quality].transmission;
  const count=quality==='low'?14:quality==='medium'?26:woods?32:50;
  const card=useMemo(leafCard,[]);
  useEffect(()=>()=>card.dispose(),[card]);
  const plants=woods?forest:street;
  const wood=useMemo(()=>{
    const parts:Part[]=[];
    plants.forEach(([x,z,h,r],i)=>{
      parts.push([x,h*.38,z,r*.123,h*.76,r*.128,'#5c4c3a']);
      if(!woods)parts.push([x,.21,z,1.46,.41,1.46,'#716a5f'],[x,.429,z,1.34,.05,1.34,'#3a332b']);
      for(let j=0;j<4;j++){
        const a=(j%2?-1:1)*(.38+j*.13);
        parts.push([x-Math.sin(a)*r*.31,h*(.54+.052*j),z+.25*Math.sin(j+i),r*.055,r*.84,r*.057,'#54462e',a]);
      }
    });
    return parts;
  },[plants,woods]);
  useLayoutEffect(()=>{
    const obj=new Object3D(),tint=new Color(),mesh=leaves.current!;
    let seed=71;
    function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
    plants.forEach(([x,z,h,r],tree)=>{
      for(let i=0;i<count;i++){
        const a=i*2.399963+tree,t=random()*1.75-.9;
        const radius=r*Math.sqrt(1-t*t)*Math.sqrt(random());
        obj.position.set(x+radius*Math.sin(a),h*.82+t*r*.83,z+radius*Math.cos(a));
        obj.rotation.set(random()*1.6-.4,random()*6.28,random()*3);
        const width=r*(.81+random()*.59)*Math.pow(30/count,.29);
        obj.scale.set(width,width*.78,width*.84);
        obj.updateMatrix();
        const index=tree*count+i;
        mesh.setMatrixAt(index,obj.matrix);
        mesh.setColorAt(index,tint.setHSL(.212+tree%3*.025+random()*.03,.3+random()*.33,.145+random()*.16+t*.085));
      }
    });
    mesh.instanceMatrix.needsUpdate=true;
    mesh.instanceColor!.needsUpdate=true;
    mesh.computeBoundingSphere();
  },[plants,count]);
  return <>
    <Batch parts={wood} shadow/>
    <instancedMesh ref={leaves} args={[undefined,undefined,count*plants.length]} castShadow receiveShadow>
      <planeGeometry/>
      <meshStandardMaterial key={String(sss)} side={DoubleSide} map={card} alphaTest={.3} roughness={.89}
        {...sss?{defines:{USE_UV:1},onBeforeCompile:scatter}:{}}/>
    </instancedMesh>
  </>;
}
