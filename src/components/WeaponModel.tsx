import {createGloves} from './WeaponGloves';
import type {Object3D} from 'three';
import {createHandIK} from '../game/hand-ik';
import type {Body} from '../game/physics';
import {BoxGeometry, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute,
  Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, AdditiveBlending, DoubleSide} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {WEAPONS} from '../game/combat/config';
import type {WeaponId} from '../game/combat/types';
import {HANDLING, MAGAZINE, WeaponMotion, type WeaponEvents} from '../game/weapon-handling';

// Built once per weapon type, shared across explorers. Receiver, grip,
// handguard, stock, heat fins and sight are a single vertex-coloured draw.
const shell=new MeshStandardMaterial({vertexColors:true,metalness:.42,roughness:.42});
const flashMaterial=new MeshBasicMaterial({vertexColors:true,toneMapped:false,
  blending:AdditiveBlending,transparent:true,depthWrite:false,side:DoubleSide});
flashMaterial.forceSinglePass=true;
// One additive draw. A tight hot core falls off into uneven radial streaks.
function muzzleBurst() {
  const vertices:number[]=[],colors:number[]=[];
  for(let i=0;i<15;i++) {
    const angle=i*2*Math.PI/15, x=Math.cos(angle),y=Math.sin(angle);
    const radius=i%3===0?.92:.45, length=i%2===0?.65:1.25;
    vertices.push(0,0,0, x*radius,y*radius,.25, 0,0,length,
      x*.24,y*.24,.16, -x*.24,-y*.24,.16, 0,0,1.4);
    colors.push(1,.56,.13,.02,.003,0,.025,.008,0, 1,.9,.5,1,.89,.46,0,0,0);
  }
  const burst=new BufferGeometry();
  burst.setAttribute('position',new Float32BufferAttribute(vertices,3));
  burst.setAttribute('color',new Float32BufferAttribute(colors,3));
  return burst;
}
const spark=muzzleBurst();
// Bevel and taper the shell with flat normals, keeping the silhouette
// legible under the low graphics preset. Coordinates run along the bore.
function housing(w:number,h:number,d:number,taper=1) {
  const shape=new BufferGeometry();
  const vertices:number[]=[],uv:number[]=[],indices:number[]=[];
  const rings:number[][]=[];
  for(const sign of [-1,1]) {
    const x=w*.5*(sign>0?taper:1),y=h*.5*(sign>0?taper:1);
    const cut=Math.min(x,y)*.36;
    rings.push([x-cut,y,-x+cut,y,-x,y-cut,-x,-y+cut,-x+cut,-y,x-cut,-y,x,-y+cut,x,y-cut]);
  }
  const vertex=(end:number,i:number)=>{
    vertices.push(rings[end][i*2],rings[end][i*2+1],(end-.5)*d);
    uv.push(0,0);
  };
  for(let i=0;i<8;i++) {
    const j=(i+1)%8,k=vertices.length/3;
    vertex(0,i);vertex(0,j);vertex(1,j);vertex(1,i);
    indices.push(k,k+1,k+2,k,k+2,k+3);
  }
  for(const end of [0,1]) {
    const k=vertices.length/3;
    for(let i=0;i<8;i++)vertex(end,end?i:7-i);
    for(let i=1;i<7;i++)indices.push(k,k+i,k+i+1);
  }
  shape.setAttribute('position',new Float32BufferAttribute(vertices,3));
  shape.setAttribute('uv',new Float32BufferAttribute(uv,2));
  shape.setIndex(indices);
  shape.computeVertexNormals();
  return shape;
}

function builder() {
  const parts:BufferGeometry[]=[];
  function add(part:BufferGeometry,x:number,y:number,z:number,tint:string) {
    const color=new Color(tint);
    const rgb=new Float32Array(part.attributes.position.count*3);
    for (let i=0;i<rgb.length;i+=3) color.toArray(rgb,i);
    part.setAttribute('color',new Float32BufferAttribute(rgb,3));
    parts.push(part.translate(x,y,z));
  }
  function finish() {
    const geometry=mergeGeometries(parts);
    for(const part of parts) part.dispose();
    return geometry;
  }
  return {add,finish};
}

function plasmaCell() {
  const {add,finish}=builder();
  add(housing(.066,.086,.161,.95).rotateX(-Math.PI/2),0,.003,0,'#226472');
  add(housing(.076,.094,.021).rotateX(-Math.PI/2),0,-.079,0,'#192e39');
  add(housing(.064,.084,.024).rotateX(-Math.PI/2),0,.08,0,'#8ba0a8');
  for(const sign of [-1,1]){
    add(new BoxGeometry(.005,.098,.023),sign*.032,-.009,0,'#68f2e4');
    for(let i=0;i<3;i++)add(new BoxGeometry(.006,.006,.035),sign*.032,.024-i*.026,0,'#153746');
  }
  return finish();
}
const magazine=plasmaCell();
const models=new Map<WeaponId,BufferGeometry>();

function model(id:WeaponId) {
  const cached=models.get(id);
  if (cached) return cached;
  const spec=HANDLING[id], {add,finish}=builder();
  const accent=WEAPONS[id].color, dark='#10202b', steel='#698394';
  const w=spec.width, {grip,support,muzzle}=spec;
  const tube=(z:number,length:number,r:number,color:string)=>
    add(new CylinderGeometry(r,r,length,10).rotateX(Math.PI/2),0,0,z,color);
  add(housing(w,.135,.293,.93),0,0,-.007,'#344b60');
  add(housing(w*.87,.1,id==='plasma'?.16:.114,.96),0,0,.169,dark);
  add(housing(.071,.079,.192,.86).rotateX(Math.PI/2-.18),0,grip.y,grip.z,dark);
  add(new BoxGeometry(.024,.042,.018),0,grip.y+.026,grip.z+.058,accent);
  add(new BoxGeometry(.028,.016,.088),0,grip.y-.006,grip.z+.073,steel);
  add(housing(w*.83,.07,.124,.85),0,support.y+.022,support.z,dark);
  if (id!=='blaster') {
    add(housing(.084,.102,spec.stock-.12,.67),0,.012,-(spec.stock+.12)/2,dark);
    add(housing(.093,.16,.041,.88).rotateX(.08),0,-.029,-spec.stock,steel);
    add(housing(.096,.154,.016).rotateX(.08),0,-.029,-spec.stock-.022,dark);
    add(new BoxGeometry(.048,.024,spec.stock-.16).rotateX(-.38),0,-.058,-(spec.stock+.145)/2,steel);
  }
  if (id==='logic') {
    for(let i=0;i<4;i++) tube(.17+i*.05,.033,.094-i*.006,i%2?accent:steel);
  }
  tube((muzzle+.11)/2,muzzle-.11,id==='logic'?.062:.039,dark);
  tube(muzzle-.058,.092,w*.46,steel);
  tube(muzzle-.009,.018,w*.45,accent);
  tube(muzzle,.003,w*.28,dark);
  add(housing(.061,.017,.239),0,.07,-.007,dark);
  add(new BoxGeometry(.071,.009,.039),0,.129,-.056,steel);
  add(new BoxGeometry(.008,.018,.008),0,.09,-.05,accent);
  add(new BoxGeometry(.012,.023,.014),0,.054,muzzle-.078,steel);
  for(const side of [-1,1]) {
    add(new BoxGeometry(.009,.058,.042),side*.031,.103,-.056,dark);
    add(housing(.013,.054,.173,.75),side*w*.482,0,-.035,steel);
    add(new BoxGeometry(.014,.014,.087),side*w*.504,.003,-.055,accent);
    for(let i=0;i<3;i++)add(new BoxGeometry(.016,.022,.006).rotateX(.36),side*w*.485,0,.002+i*.013,dark);
    for(let i=0;i<(id==='plasma'?5:3);i++) {
      add(new BoxGeometry(.014,.084,.015),side*w*.435,0,.093+i*.032,steel);
    }
  }
  const geometry=finish();
  models.set(id,geometry);
  return geometry;
}

export function createWeaponView() {
  // Warm each variant once, outside the frame callback.
  model('logic'); model('plasma');
  const root=new Group(), receiver=new Mesh(model('blaster'),shell);
  const cell=new Mesh(magazine,shell), flash=new Mesh(spark,flashMaterial);
  root.name='WeaponMount';
  root.visible=false;
  cell.name='PlasmaCell';
  cell.position.copy(MAGAZINE);
  flash.name='MuzzleFlash';
  root.add(receiver,cell,flash);
  let last:WeaponId|undefined;
  return {
    root,
    update(id:WeaponId,motion:WeaponMotion) {
      if (id!==last) {
        receiver.geometry=model(id);
        receiver.name=WEAPONS[id].name;
        flash.position.z=HANDLING[id].muzzle+.002;
        last=id;
      }
      root.visible=true;
      cell.visible=id==='plasma';
      cell.position.copy(motion.magazine);
      cell.rotation.x=motion.magazineAngle;
      flash.visible=motion.flash>0;
      if (flash.visible) {
        const radius=.094*motion.flash;
        flash.scale.set(radius,radius,radius*1.95);
      }
    },
  };
}

/** One controller per active explorer, after the stride, traversal and foot layers. */
export function createWeaponController(avatar:Object3D,scale:number) {
  const rig=createHandIK(avatar,scale);
  if (!rig) return null;
  const view=createWeaponView(), motion=new WeaponMotion();
  const gloves=createGloves(avatar,view.root);
  let elapsed=0, previous:WeaponId|undefined, stamp=-Infinity, reload=0;
  return {
    root:view.root,
    restore() {rig.restore();gloves?.show(false);},
    update(group:Object3D,body:Body,p:WeaponEvents,armed:boolean,time:number,dt:number,
      phase:number,pitch:number,reduced:boolean,interval:number) {
      if (!armed || body.traversal || p.status!=='alive' || p.reviving) {
        if (view.root.visible) motion.stow(p.shotAt);
        view.root.visible=false;
        return;
      }
      elapsed+=dt;
      const sample=!view.root.visible || elapsed>=interval || previous!==p.weapon ||
        stamp!==p.shotAt || reload!==p.reloadUntil || motion.flash>0 || motion.reload>0;
      if (sample) {
        motion.update(body,p,time,elapsed,phase,pitch,reduced);
        elapsed=0;
        previous=p.weapon;
        stamp=p.shotAt;
        reload=p.reloadUntil;
        view.update(p.weapon,motion);
        gloves?.update(p.weapon,motion);
      }
      gloves?.show(interval===0);
      rig.apply(group,view.root,body.heading,p.weapon,motion,sample);
    },
  };
}
