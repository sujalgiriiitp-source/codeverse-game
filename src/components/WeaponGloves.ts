import {BufferGeometry, Color, Float32BufferAttribute, Mesh, MeshStandardMaterial,
  SkinnedMesh, Vector3, type Group, type Object3D} from 'three';
import {HANDLING, type WeaponMotion} from '../game/weapon-handling';
import type {WeaponId} from '../game/combat/types';

// explorer.glb has one solid hand on each wrist. Leave its shared geometry
// intact. A second index buffer ends each sleeve inside the glove cuff.
const sleeves=new WeakMap<BufferGeometry,BufferGeometry>();
function sleeveGeometry(skin:SkinnedMesh) {
  const original=skin.geometry;
  const cached=sleeves.get(original);
  if(cached)return cached;
  const {skinIndex,skinWeight}=original.attributes;
  const index=original.index;
  if(!index||!skinIndex||!skinWeight)return null;
  const right=skin.skeleton.bones.findIndex(n=>n.name==='Skeleton_arm_joint_R__3_');
  const left=skin.skeleton.bones.findIndex(n=>n.name==='Skeleton_arm_joint_L__2_');
  if(right<0||left<0)return null;
  const cut=new Uint8Array(skinIndex.count);
  for(let i=0;i<cut.length;i++)for(let j=0;j<4;j++){
    const bone=skinIndex.getComponent(i,j);
    if((bone===left||bone===right)&&skinWeight.getComponent(i,j)>.68)cut[i]=1;
  }
  const triangles:number[]=[];
  for(let i=0;i<index.count;i+=3) {
    const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
    if(!cut[a]&&!cut[b]&&!cut[c])triangles.push(a,b,c);
  }
  const geometry=new BufferGeometry();
  geometry.attributes=original.attributes;
  geometry.setIndex(triangles);
  sleeves.set(original,geometry);
  return geometry;
}

type Ring=[x:number,y:number,z:number,radius:number];
const leather='#273641',pad='#526575',seam='#97b2bd',rubber='#141f2a';
const fabric=new MeshStandardMaterial({vertexColors:true,roughness:.73,metalness:.09});
const designs=new Map<string,BufferGeometry>();
// Loft an elliptical section down the palm, cuff and each curved digit.
// All poses have matching topology so the two contacts take one draw each.
function glove(primary:boolean,pose:'hold'|'press'|'cell'|'open',width:number) {
  const points:number[]=[],colors:number[]=[],indices:number[]=[];
  const sides=7;
  function loft(path:Ring[],color:string,flatten=1) {
    const tint=new Color(color);
    const normal=new Vector3(),across=new Vector3(),tangent=new Vector3();
    const base=points.length/3;
    for(let i=0;i<path.length;i++) {
      const prev=path[Math.max(0,i-1)], next=path[Math.min(i+1,path.length-1)];
      tangent.set(next[0]-prev[0],next[1]-prev[1],next[2]-prev[2]).normalize();
      if(i===0)normal.set(0,1,0);
      across.crossVectors(normal,tangent).normalize();
      normal.crossVectors(tangent,across).normalize();
      const [x,y,z,r]=path[i];
      for(let j=0;j<sides;j++) {
        const a=2*Math.PI*j/sides, u=Math.cos(a)*r*flatten,v=Math.sin(a)*r;
        points.push(x+across.x*u+normal.x*v,y+across.y*u+normal.y*v,z+across.z*u+normal.z*v);
        colors.push(tint.r,tint.g,tint.b);
        if(i>0){
          const first=base+(i-1)*sides, p=first+j, q=first+(j+1)%sides;
          indices.push(p,q,p+sides,q,q+sides,p+sides);
        }
      }
    }
  }
  if(primary) {
    loft([[-.048,.017,-.161,.032],[-.048,.016,-.14,.064],[-.046,.013,-.114,.066],
      [-.045,.01,-.095,.054]],rubber);
    loft([[-.048,.016,-.14,.063],[-.048,.016,-.134,.067],[-.047,.015,-.126,.065]],pad);
    loft([[-.046,.012,-.124,.049],[-.052,.004,-.08,.058],[-.055,-.007,-.032,.061],
      [-.056,-.008,.009,.049],[-.048,-.006,.024,.016]],leather,.55);
    loft([[-.073,.002,-.087,.014],[-.079,.001,-.068,.042],[-.081,-.003,-.02,.043],
      [-.077,-.005,.001,.025]],pad,.26);
    // The index rests outside the guard and curls to the trigger on fire.
    const pull=pose==='press';
    loft([[-.061,.027,-.015,.016],[-.056,.028,.012,.015],[-.047,.029,.042,.014],
      [pull?-.031:-.043,.029,pull?.069:.078,.013],[pull?-.012:-.039,.027,pull?.061:.104,.012],
      [pull?-.01:-.039,.026,pull?.055:.111,.005]],seam);
    for(let i=0;i<3;i++) {
      const y=.003-i*.024, z=.047-i*.005;
      loft([[-.061,y,-.019,.016],[-.055,y,.014,.015],[-.04,y,z,.014],
        [-.013,y,z+.006,.013],[.023,y,z+.002,.012],[.041,y,z-.014,.011],[.04,y,z-.024,.004]],i===1?leather:pad);
    }
    loft([[-.045,.021,-.091,.024],[-.019,.028,-.068,.019],[.024,.029,-.053,.017],
      [.044,.022,-.029,.015],[.044,.015,.002,.013],[.043,.013,.008,.004]],leather);
  } else {
    const cell=pose==='cell',open=pose==='open';
    const h=cell?-.004:-.037,x=cell?.035:.048;
    loft([[.104,-.028,-.135,.035],[.095,-.028,-.111,.062],[.076,-.029,-.081,.061],
      [.067,-.029,-.064,.052]],rubber);
    loft([[.098,-.027,-.119,.06],[.095,-.028,-.111,.065],[.091,-.028,-.104,.063]],pad);
    loft([[.091,-.03,-.11,.047],[.069,-.032,-.065,.054],[x,h,-.023,.05],
      [x-.018,h,.026,.043],[x-.023,h,.047,.015]],leather,1.03);
    loft([[.104,-.043,-.076,.016],[.088,-.056,-.057,.031],[x+.023,h-.032,-.009,.03],
      [x+.014,h-.029,.021,.012]],pad,.52);
    for(let i=0;i<4;i++) {
      const z=.044-i*.025, y=.032-i*.023, edge=-width*.47-.025;
      const path:Ring[]=cell ?
        [[.036,y,-.018,.016],[.018,y,.025,.015],[-.008,y,.051,.014],
          [-.038,y,.056,.013],[-.065,y,.05,.012],[-.077,y,.027,.011],[-.077,y,.016,.005]] :
        [[.037,-.039,z,.016],[.008,-.051,z,.015],[-.026,-.052,z,.014],
          [edge+.018,-.042,z,.013],[edge,open?-.044:-.015,z,.012],
          [edge-(open?.024:0),open?-.039:.012,z,.011],[edge-(open?.03:0),open?-.036:.019,z,.004]];
      loft(path,i%2?leather:pad);
    }
    const thumb=cell?.013:width*.5-.009;
    loft([[.062,-.029,-.065,.022],[.063,-.007,-.043,.019],[thumb+.009,.022,-.021,.017],
      [thumb,.036,.005,.016],[thumb,.043,.038,.013],[thumb,.042,.047,.004]],seam);
  }
  const geometry=new BufferGeometry();
  geometry.setAttribute('position',new Float32BufferAttribute(points,3));
  geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function design(id:WeaponId,primary:boolean) {
  const key=primary?'grip':id;
  const existing=designs.get(key);
  if(existing)return existing;
  const width=HANDLING[id].width;
  const geometry=glove(primary,'hold',width);
  const targets=primary?[glove(true,'press',width)]:[glove(false,'cell',width),glove(false,'open',width)];
  geometry.morphAttributes.position=targets.map(t=>t.attributes.position);
  geometry.morphAttributes.normal=targets.map(t=>t.attributes.normal);
  geometry.computeBoundingSphere();
  designs.set(key,geometry);
  return geometry;
}

export function createGloves(avatar:Object3D,mount:Group) {
  const skin=avatar.getObjectByProperty('isSkinnedMesh',true) as SkinnedMesh|undefined;
  if(!skin)return null;
  const original=skin.geometry,cut=sleeveGeometry(skin);
  if(!cut)return null;
  const grip=new Mesh(design('blaster',true),fabric),support=new Mesh(design('blaster',false),fabric);
  design('logic',false);design('plasma',false);
  grip.name='TriggerGlove';support.name='SupportGlove';
  mount.add(grip,support);
  function show(active:boolean){
    grip.visible=support.visible=active;
    skin!.geometry=active?cut!:original;
  }
  return {
    show,
    update(id:WeaponId,motion:WeaponMotion) {
      grip.position.copy(HANDLING[id].grip);
      grip.morphTargetInfluences![0]=motion.trigger;
      support.geometry=design(id,false);
      support.position.copy(motion.support);
      support.rotation.x=motion.magazineAngle;
      const t=motion.release;
      support.morphTargetInfluences![0]=t*t;
      support.morphTargetInfluences![1]=2*t*(1-t);
    },
  };
}
