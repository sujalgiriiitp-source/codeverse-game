import {Wet} from './Wet';
import {Surface,useTile} from './Surfaces';
import {BUILDINGS} from '../../game/world';
import {useGraphics} from '../../game/graphicsSettings';
import {useLayoutEffect,useMemo,useRef} from 'react';
import {Color,InstancedMesh,Object3D} from 'three';

import type {Part} from '../../game/cityGeometry';
export type {Part} from '../../game/cityGeometry';

export function Batch({parts,light=false,shadow=false,energy=1,roughness=.74,metalness=.14}:{
  parts:Part[];light?:boolean;shadow?:boolean;energy?:number;roughness?:number;metalness?:number;
}){
  const ref=useRef<InstancedMesh>(null);
  useLayoutEffect(()=>{
    const mesh=ref.current!,obj=new Object3D(),color=new Color();
    parts.forEach(([x,y,z,w,h,d,tint,angle=0],i)=>{
      obj.position.set(x,y,z);
      obj.rotation.z=angle;
      obj.scale.set(w,h,d);
      obj.updateMatrix();
      mesh.setMatrixAt(i,obj.matrix);
      mesh.setColorAt(i,color.set(tint).multiplyScalar(energy));
    });
    mesh.instanceMatrix.needsUpdate=true;
    if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    mesh.computeBoundingSphere();
  },[parts,energy]);
  return <instancedMesh ref={ref} args={[undefined,undefined,parts.length]} receiveShadow={!light} castShadow={shadow}>
    <boxGeometry/>
    {light?<meshBasicMaterial/>:<meshStandardMaterial roughness={roughness} metalness={metalness}/>}
  </instancedMesh>;
}

// Metres. The flush road markings and gutters remain below the walker's
// sole clearance. All barriers still use the simulation's original extents.
export function Street(){
  const road=useTile('asphalt',9,53,6);
  const parts=useMemo(()=>{
    const pieces:Part[]=[];
    for(const side of [-1,1]){
      for(let i=0;i<26;i++){
        const z=21-i*2;
        if(Math.abs(z+10)<3)continue;
        pieces.push([side*4.6,.014,z,.22,.05,1.966,'#929287'],
          [side*4.39,.012,z,.17,.022,1.98,'#292928'],
          [side*4.13,.025,z,.068,.006,2,'#e1d7ad']);
      }
      for(const z of [-18,-4,5,12,18]){
        pieces.push([side*4.37,.027,z,.234,.013,.81,'#181e22']);
        for(let i=-4;i<=4;i++)pieces.push([side*4.37,.035,z+i*.077,.236,.016,.032,'#6c6e6b']);
      }
      for(let i=0;i<10;i++)pieces.push([side*(.42+i*.37),.027,7.6,.2,.008,1.48,'#d9d6c5']);
      pieces.push([side*2.1,.027,8.72,4,.01,.15,'#dedacc']);
      for(let i=0;i<14;i++){
        const z=21-i*3.8;
        if(Math.abs(z-8)>2&&Math.abs(z+10)>3)pieces.push([side*.09,.025,z,.075,.009,1.65,'#efb74a']);
      }
    }
    return pieces;
  },[]);
  return <group>
    <mesh rotation={[-Math.PI/2,0,0]} receiveShadow><planeGeometry args={[166,166]}/><Surface finish="paving" width={166} length={166} tint="#99948c"/></mesh>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,.016,-4]} receiveShadow><planeGeometry args={[9,53]}/><meshStandardMaterial {...road} color="#48494c" roughness={1}/></mesh>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,.018,-10]} receiveShadow><planeGeometry args={[53,5]}/><Surface finish="asphalt" width={53} length={5} tint="#484448" tile={6}/></mesh>
    <Wet mask={road.aoMap} normal={road.normalMap}/>
    <Batch parts={parts}/>
  </group>;
}



function facades(adventure:boolean,lean:boolean){
  const structure:Part[]=[],glass:Part[]=[];
  for(const b of BUILDINGS){
    if(adventure&&b.id==='join-tower')continue;
    const {x,z,w,h,d}=b;
    const floors=Math.max(1,Math.floor(h/3.1)),bay=h/floors;
    for(const side of [-1,1]){
      for(const axis of [0,1]){
        const length=axis?d:w;
        const face=(u:number,y:number,projection:number,width:number,height:number,depth:number,tint:string):Part=>
          axis?[x+side*(w/2+projection),y,z+u,depth,height,width,tint]:
            [x+u,y,z+side*(d/2+projection),width,height,depth,tint];
        const door=b.id==='archive-west'&&axis===0&&side===1;
        const n=Math.floor(length/1.6),step=length/n;
        for(let j=0;j<n;j++){
          const u=(j+.5)*step-length/2;
          for(let f=0;f<floors;f++){
            if(door&&Math.abs(u)<2.15&&f*bay<4.5)continue;
            const y=(f+.55)*bay;
            structure.push(face(u,y,.04,step-.04,bay*.65,.095,'#19252c'));
            const variant=Math.abs(Math.round(x+z*3+side*13+j*11+f*19))%13;
            glass.push(face(u,y,.095,step-.17,bay*.51,.03,variant===3?'#ffd798':variant<4?'#8a9697':variant<8?'#46606d':'#2f424b'));
            if(!lean)structure.push(face(u,y+.48,.124,step-.17,.045,.048,'#23323b'));
          }
          if(!(door&&Math.abs(u-step/2)<1.6))structure.push(face(u-step/2,h/2,.106,.112,h,.14,'#838180'));
        }
        for(let i=1;i<=floors;i++)if(!door||i*bay>=4.5)
          structure.push(face(0,i*bay-.06,.1,length,.22,.24,'#888b89'));
      }
    }
    structure.push([x,h+.66,z,w*.45,1.2,d*.48,'#4c5c5c']);
    for(let i=0;i<5;i++)structure.push([x,h+.28+i*.18,z+d*.245,w*.42,.08,.06,'#202d31']);
  }
  return {structure,glass};
}

export function Architecture({adventure}:{adventure:boolean}){
  const lean=useGraphics(s=>s.quality==='low');
  const walls=useMemo(()=>facades(adventure,lean),[adventure,lean]);
  const gate=useMemo(()=>{
    const parts:Part[]=[];
    for(const side of [-1,1]){
      for(let i=0;i<=10;i++){
        const x=side*(6.36+i*2);
        parts.push([x,2.95,3,.135,3.45,.17,'#78868a']);
      }
      for(let i=0;i<10;i++)parts.push([side*16.55,1.6+i*.32,3,20.6,.055,.07,'#42494c']);
      const x=side*5.8;
      parts.push([x,1.12,3.67,1.37,2.24,.18,'#a7a297'],[x,3.75,3.74,.78,2.34,.1,'#293c44'],
        [x,.18,3.78,1.42,.36,.28,'#3b4144'],[x,5.59,3.8,1.5,.42,.44,'#293036']);
      for(let i=0;i<7;i++)parts.push([x,3+i*.19,3.82,.69,.065,.05,'#697579']);
      for(let i=0;i<5;i++)parts.push([x,.48+i*.33,3.796,1.18,.15,.024,'#be892e',side*.14]);
      for(const offset of [-.52,.52])parts.push([x+offset,3.91,3.74,.07,2.9,.08,'#c3c8c9']);
    }
    parts.push([0,6.5,3.8,12.94,.22,.43,'#939c9d'],[0,6,3.76,9.87,.77,.13,'#17232e']);
    return parts;
  },[]);
  return <><Batch parts={walls.structure} shadow/><Batch parts={walls.glass} light/><Batch parts={gate} shadow/></>;
}

export function Shutter(){
  const parts=useMemo(()=>{
    const p:Part[]=[];
    for(let i=0;i<27;i++)p.push([0,.11+i*.2,3.25,10.34,.174,.09,i%5===0?'#576562':'#657074']);
    for(const x of [-4.9,-1.66,1.66,4.9])p.push([x,2.7,3.31,.103,5.39,.125,'#323938']);
    for(const x of [-3.3,0,3.3]){
      p.push([x,3.12,3.31,2.5,.7,.08,'#253134'],[x,3.12,3.36,2.25,.45,.03,'#536f76']);
      for(const side of [-1,1])p.push([x+side*.44,3.12,3.39,.05,.6,.036,'#263438']);
    }
    p.push([0,.13,3.3,10.34,.26,.15,'#252d30']);
    return p;
  },[]);
  return <Batch parts={parts} shadow/>;
}

export function District(){
  const lean=useGraphics(s=>s.quality==='low');
  const {blocks,panes}=useMemo(()=>{
    const blocks:Part[]=[],panes:Part[]=[];
    for(let i=0;i<(lean?18:32);i++){
      const x=(i%18-8.5)*6.9,z=-43-(i%3)*5-(i>=18?17:0),h=8+((i*13)%21);
      blocks.push([x,h/2,z,6,h,5.7,i%2?'#5d656e':'#565853'],[x,h+.68,z,3,1.36,3.9,'#343e43']);
      for(let j=2;j<h;j+=2.7){
        panes.push([x,j,z+2.89,5.65,1.47,.07,'#2b3f4b']);
        if(!lean)for(let k=-2;k<3;k++)if((j*100+i*19+k*47)%13<3)
          panes.push([x+k*1.09,j,z+2.96,.89,1.27,.06,'#ffe7c2']);
      }
    }
    return {blocks,panes};
  },[lean]);
  return <><Batch parts={blocks}/><Batch parts={panes} light/></>;
}

export function Lamps(){
  const {posts,lights}=useMemo(()=>{
    const posts:Part[]=[],lights:Part[]=[];
    for(const x of [-5.8,5.8]){
      const side=Math.sign(x);
      posts.push([x,5.31,4.15,.99,.19,.98,'#313035']);
      lights.push([x,5.185,4.23,.87,.068,.62,'#ffdfab']);
      for(const dx of [-.5,.5])lights.push([x+dx,3.8,3.823,.034,1.9,.069,'#ffb661']);
      for(let i=0;i<6;i++)lights.push([side*(7.1+i*3.34),4.77,3.12,.85,.054,.17,'#fdd7a5']);
    }
    for(const x of [-24,24])for(const z of [17,-1,-21]){
      posts.push([x,3.5,z,.15,7,.15,'#495056'],[x,7,z,2.1,.19,.47,'#2c3f43']);
      lights.push([x,6.87,z,2,.074,.4,'#ffd8b6']);
    }
    return {posts,lights};
  },[]);
  return <><Batch parts={posts}/><Batch parts={lights} light energy={4.8}/></>;
}
