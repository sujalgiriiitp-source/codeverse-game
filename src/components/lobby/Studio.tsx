import {useEffect,useMemo} from 'react';
import {BoxGeometry,CanvasTexture,Color,Float32BufferAttribute,SRGBColorSpace} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {useGame} from '../../game/store';
import {WORLDS,type WorldId} from '../../game/universe/worlds';

// One matte batch. Slight per-plank variation and dark reveals survive low DPR
// without a texture or extra shadow caster for every shelf, chair and book.
function room() {
  const pieces:BoxGeometry[]=[];
  const steel='#29363b',oak='#b27c4a',walnut='#674631',trim='#dabb85';
  const inks=['#428f86','#d37b47','#e4cda4','#3f6473','#ba6153','#80a69c'];
  function box(x:number,y:number,z:number,w:number,h:number,d:number,tint:string,angle=0) {
    const g=new BoxGeometry(w,h,d).rotateZ(angle).translate(x,y,z);
    const color=new Color(tint);
    const colors=[];
    for(let i=0;i<g.attributes.position.count;i++){
      const ao=g.attributes.position.getY(i)<y?.78:1;
      colors.push(color.r*ao,color.g*ao,color.b*ao);
    }
    g.setAttribute('color',new Float32BufferAttribute(colors,3));
    pieces.push(g);
  }
  box(0,4.4,0,16,.1,17,'#eee6d3');
  for(const z of [-4,-1,2,5]){
    box(0,4.22,z,16,.32,.18,walnut);
    for(const x of [-3,0,3])box(x,4.02,z,2.35,.09,.29,steel);
  }
  box(0,2.15,-5.1,6.4,4.4,.2,'#c9c3ad');
  for(const side of [-1,1]){
    box(side*7.9,2,0,.2,5,14,'#a49e8b');
    box(side*5.55,.36,-5,4.8,.72,.2,walnut);
    box(side*5.55,.76,-4.91,4.8,.08,.52,oak);
    box(side*5.55,4,-5,4.8,.79,.2,walnut);
    for(let i=0;i<=5;i++)box(side*(3.2+i*.92),2.2,-5,.075,3,.14,steel);
    box(side*5.55,2.76,-5,4.8,.06,.14,steel);
    for(let i=0;i<40;i++)box(side*(3.3+i*.11),3.82,-4.86,.065,.48,.09,oak);
    for(let i=0;i<9;i++){
      const h=2+i%4;
      box(side*(4.6+i*.87),h/2-2,-10-(i%3),.84,h,1,'#849da0');
    }
    // Shelf bays, brass pulls and bound course books.
    const sx=side*2.48;
    box(sx,1.45,-4.74,1.36,2.9,.39,walnut);
    for(let r=0;r<6;r++){
      const y=.46+r*.395;
      box(sx,y,-4.45,1.36,.045,.44,oak);
      for(let i=0;i<12;i++){
        const x=sx-.574+i*.103, h=.21+((i+3*r)*7%11)*.012;
        box(x,y+h/2+.023,-4.425,.099,h,.29,inks[(i*5+r)%6]);
        box(x,y+.09,-4.277,.085,.014,.009,trim);
      }
    }
    for(const offset of [-.65,.65])box(sx+offset,1.43,-4.43,.055,2.86,.46,oak);
    for(const offset of [-.32,.32]){
      box(sx+offset,.24,-4.39,.62,.43,.28,oak);
      box(sx+offset,.32,-4.23,.17,.03,.04,trim);
    }
    // Keep the centre aisle clear for a full squad.
    for(let r=0;r<4;r++){
      const x=side*(r===0?2.93:2.34), z=-2.4+1.66*r;
      box(x,.76,z,1.68,.08,.76,oak);
      box(x,.72,z,1.6,.03,.71,walnut);
      for(const dx of [-.72,.72])for(const dz of [-.29,.29])box(x+dx,.36,z+dz,.052,.72,.05,steel);
      for(const dx of [-.41,.41]){
        const cx=x+dx;
        box(cx,.45,z+.62,.43,.055,.43,walnut);
        box(cx,.79,z+.83,.43,.24,.045,oak,-.025);
        for(const a of [-.17,.17])for(const b of [.47,.8])box(cx+a,b===.8?.43:.22,z+b,.025,b===.8?.86:.44,.025,steel);
        box(cx,.824,z,.25,.038,.33,inks[r]);
        box(cx,.848,z,.24,.009,.32,'#eee7ce');
        box(cx+.15,.813,z,.012,.014,.18,'#e7a444');
      }
    }
  }
  box(0,1.98,-4.85,3.54,1.91,.16,oak);
  box(0,1,-4.73,3.65,.06,.25,trim);
  for(let i=0;i<4;i++)box(-1+i*.19,1.05,-4.69,.12,.035,.04,'#e2eacd');
  const result=mergeGeometries(pieces);
  for(const g of pieces)g.dispose();
  return result;
}

// Bake grain, desk occlusion and window light once. No per-frame light pass.
function parquet(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1024;
  const c=canvas.getContext('2d')!;
  c.fillStyle='#483a2c';c.fillRect(0,0,1024,1024);
  let seed=271;
  function random(){seed=seed*16807%2147483647;return seed/2147483647;}
  for(let x=0;x<1024;x+=32){
    for(let y=-random()*180;y<1024;y+=192){
      c.fillStyle='hsl(29,32%,'+(40+random()*8)+'%)';
      c.fillRect(x,y,31,191);
      for(let i=0;i<32;i++){
        c.fillStyle=i%2?'#f2c58624':'#4a2a1620';
        c.fillRect(x+random()*30,y+random()*80,.9,30+random()*80);
      }
    }
  }
  for(const dx of [-1,1])for(let i=0;i<4;i++){
    const x=512+dx*(i===0?2.93:2.34)*85.33,y=256+i*142;
    const shade=c.createRadialGradient(x,y,0,x,y,110);
    shade.addColorStop(0,'#201810bc');shade.addColorStop(1,'#20181000');
    c.fillStyle=shade;c.fillRect(x-110,y-110,220,220);
  }
  c.save();c.transform(1,0,-.54,1,0,0);
  const light=c.createLinearGradient(0,110,0,760);
  light.addColorStop(0,'#ffe2a269');light.addColorStop(1,'#ffd08000');
  c.fillStyle=light;
  for(let i=0;i<6;i++)for(let j=0;j<2;j++)c.fillRect(802+i*79,110+j*315,72,297);
  c.restore();
  const map=new CanvasTexture(canvas);map.colorSpace=SRGBColorSpace;
  return map;
}

function board(world:WorldId){
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=512;
  const c=canvas.getContext('2d')!;
  c.fillStyle='#103e39';c.fillRect(0,0,1024,512);
  c.fillStyle='#edf3db';c.font='bold 54px sans-serif';
  c.fillText(WORLDS[world].name,54,83);
  c.fillStyle='#ebca81';c.fillRect(54,110,916,4);
  c.font='bold 32px monospace';
  const lines={
    dbms:['PRIMARY KEY','Each row has a unique ID','Student(id, name)','SELECT name FROM Student','WHERE id = 7;'],
    dsa:['STACK  /  last in, first out','push(A)   →   [A]','push(B)   →   [A, B]','pop()     →   B','peek()    →   A'],
    os:['CPU  /  round robin','Ready queue   [A, B, C]','A runs for one time slice.','If A still needs CPU time,','requeue A     [B, C, A]'],
  };
  lines[world].forEach((line,i)=>{
    c.fillStyle=i?'#e1efdf':'#edcf88';c.fillText(line,54,188+i*62);
  });
  c.strokeStyle='#efcc81';c.lineWidth=5;
  c.font='bold 28px monospace';c.textAlign='center';
  const labels={dbms:['id','name','7','Ada','8','Lin'],dsa:['top','B','base','A'],os:['CPU','A','wait','B','wait','C']};
  labels[world].forEach((label,i)=>{
    const x=680+(i%2)*148,y=158+Math.floor(i/2)*92;
    c.strokeRect(x,y,148,92);c.fillText(label,x+74,y+55);
  });
  const texture=new CanvasTexture(canvas);
  texture.colorSpace=SRGBColorSpace;
  return texture;
}

export function Studio(){
  const world=useGame(s=>s.world);
  const batch=useMemo(room,[]);
  const floor=useMemo(parquet,[]);
  useEffect(()=>()=>floor.dispose(),[floor]);
  const chalk=useMemo(()=>board(world),[world]);
  useEffect(()=>()=>chalk.dispose(),[chalk]);
  return <>
    <mesh position={[0,0,.6]} rotation={[-Math.PI/2,0,0]} receiveShadow>
      <planeGeometry args={[12,12]}/><meshStandardMaterial map={floor} roughness={.62}/>
    </mesh>
    <mesh geometry={batch} receiveShadow><meshStandardMaterial vertexColors roughness={.74}/></mesh>
    <mesh position={[0,1.98,-4.76]}><planeGeometry args={[3.38,1.76]}/><meshBasicMaterial map={chalk}/></mesh>
    <mesh position={[0,3,-14]}><planeGeometry args={[40,16]}/><meshBasicMaterial color="#ffefcc" toneMapped={false}/></mesh>
    {[-3,0,3].map(x=><mesh key={x} position={[x,3.97,-4]}>
      <boxGeometry args={[2.25,.035,.25]}/><meshBasicMaterial color="#fff4cf" toneMapped={false}/>
    </mesh>)}
  </>;
}
