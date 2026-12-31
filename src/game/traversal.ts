import {haltMovement, type MovementMode} from './locomotion';
import type {Body, MoveInput} from './physics';
import {BOUNDS, type Collider, type V3} from './world';
import {intersects, lowCover, MAX_RISE, PLAYER_RADIUS} from './collision';

const STANDING = 2.15; // Full explorer mesh including helmet.
const MARGIN = PLAYER_RADIUS + .08;
const VAULT_EXIT = .68;
const soleOffsets = Array.from({length:8},(_,i)=>[
  Math.cos(i*Math.PI/4)*PLAYER_RADIUS, Math.sin(i*Math.PI/4)*PLAYER_RADIUS,
]);
type Surface = (x:number, z:number) => number;

// Only present in snapshots during the action. Inputs never carry a target.
export interface Traversal {
  kind: 'vault' | 'mantle';
  obstacle: string;
  start: V3;
  end: V3;
  face: number;
  top: number;
  duration: number;
  progress: number;
}

function inside(x:number,z:number) {
  return x>BOUNDS.minX+MARGIN && x<BOUNDS.maxX-MARGIN &&
    z>BOUNDS.minZ+MARGIN && z<BOUNDS.maxZ-MARGIN;
}

function footing(x:number,y:number,z:number,surface:Surface) {
  const center=surface(x,z);
  if (!inside(x,z) || !Number.isFinite(y) || !Number.isFinite(center) || Math.abs(center-y)>.01) return false;
  for (const [dx,dz] of soleOffsets) {
    const h=surface(x+dx,z+dz);
    if (!Number.isFinite(h) || Math.abs(h-y)>.12) return false;
  }
  return true;
}

function peak(a:Traversal) {
  return a.top+(a.kind==='vault' ? .22 : .16);
}

// Conservative continuous sweep along a face normal. Test the whole standing
// envelope, including overhead slabs, even on frames that skip an entire phase.
function clear(a:Traversal,walls:Collider[],surface:Surface) {
  const [x,y,z]=a.start, [tx,ty,tz]=a.end;
  if (!footing(x,y,z,surface) || !inside(tx,tz)) return false;
  if (a.kind==='vault' && !footing(tx,ty,tz,surface)) return false;
  // Height fields are separate from solid boxes. Check the approach and
  // crossing for a rising bank, terrain seam or newly missing section.
  const steps=Math.ceil((Math.abs(tx-x)+Math.abs(tz-z))/.2);
  for (let i=1;i<=steps;i++) {
    const f=i/steps, h=surface(x+(tx-x)*f,z+(tz-z)*f);
    if (!Number.isFinite(h) || h>Math.max(y,ty)+.12 || h<Math.min(y,ty)-.4) return false;
  }
  const left=Math.min(x,tx)-MARGIN, right=Math.max(x,tx)+MARGIN;
  const near=Math.min(z,tz)-MARGIN, far=Math.max(z,tz)+MARGIN;
  const ceiling=peak(a)+STANDING+.12;
  let found=false;
  for (const c of walls) {
    if (c.id===a.obstacle) {
      const alongX=x!==tx, dir=Math.sign(alongX?tx-x:tz-z);
      const depth=alongX?c.w:c.d, span=alongX?c.d:c.w;
      const face=((alongX?c.x-x:c.z-z)*dir)-depth/2;
      if (!lowCover(c) || c.h!==a.top || Math.abs(face-a.face)>.001 ||
          Math.abs(alongX?c.z-z:c.x-x)+MARGIN>span/2) return false;
      const reach=Math.abs(alongX?tx-x:tz-z)-face;
      if (a.kind==='vault' ? Math.abs(reach-depth-VAULT_EXIT)>.001 : reach+MARGIN>depth) return false;
      found=true;
      continue;
    }
    const base=c.minY??0;
    if (base<ceiling && base+c.h>Math.min(y,ty) &&
        c.x+c.w/2>left && c.x-c.w/2<right && c.z+c.d/2>near && c.z-c.d/2<far) return false;
  }
  return found;
}

export function planTraversal(b:Body,input:MoveInput,walls:Collider[],surface:Surface,mode:MovementMode):Traversal|undefined {
  if (!input.jump || !b.grounded || b.sliding || input.slide || input.crouch || input.aim ||
      mode==='waiting' || mode==='disabled') return;
  const [x,y,z]=b.position;
  const active=Math.hypot(input.x,input.z)>.08;
  const heading=active ? input.yaw+Math.atan2(input.x,input.z) : mode==='armed'?input.yaw+Math.PI:b.heading;
  const dx=Math.sin(heading), dz=Math.cos(heading);
  const alongX=Math.abs(dx)>Math.abs(dz);
  const normal=alongX?dx:dz, dir=Math.sign(normal);
  if (Math.abs(normal)<.75) return; // Glancing approach or ambiguous corner.
  const sprint=input.run && active;
  for (const c of walls) {
    if (!lowCover(c) || c.h-y<.45 || c.h-y>MAX_RISE) continue;
    const depth=alongX?c.w:c.d, span=alongX?c.d:c.w;
    const face=(alongX?c.x-x:c.z-z)*dir-depth/2;
    if (face<PLAYER_RADIUS-.001 || face>(sprint?1.25:.95) ||
        Math.abs(alongX?c.z-z:c.x-x)+MARGIN>span/2) continue;
    const vault=c.h-y<=1.1 && depth<=.95;
    if (!vault && depth<1) continue;
    const reach=face+(vault ? depth+VAULT_EXIT : Math.min(depth/2,.7));
    const tx=x+(alongX?dir*reach:0), tz=z+(alongX?0:dir*reach);
    const ty=vault?surface(tx,tz):c.h;
    if (vault && Math.abs(ty-y)>.4) continue;
    const action:Traversal={
      kind:vault?'vault':'mantle', obstacle:c.id, start:[x,y,z], end:[tx,ty,tz],
      face, top:c.h, duration:vault ? (sprint ? .56 : .68) : .76+.2*(c.h-y), progress:0,
    };
    if (clear(action,walls,surface)) return action;
  }
}

export function smooth(t:number) {
  const f=Math.max(0,Math.min(1,t));
  return f*f*(3-2*f);
}

/** Approach the lip, clear it before crossing, then settle over supported ground.
 * Remote interpolation samples this same curve, never a chord through the wall. */
export function traversalPosition(a:Traversal):V3 {
  const [x,y,z]=a.start,[tx,ty,tz]=a.end, t=a.progress;
  const vault=a.kind==='vault', up=vault ? .34 : .55, down=vault ? .69 : .86;
  const lift=smooth(t/up), across=smooth((t-up)/(down-up)), land=smooth((t-down)/(1-down));
  const distance=Math.abs(tx-x)+Math.abs(tz-z);
  const approach=Math.max(0,a.face-MARGIN);
  const exit=vault ? VAULT_EXIT-MARGIN : 0;
  const travel=approach*smooth(t/(up*.7))+(distance-approach-exit)*across+exit*land;
  const h=peak(a);
  return [x+Math.sign(tx-x)*travel, y+(h-y)*lift+(ty-h)*land, z+Math.sign(tz-z)*travel];
}

function recover(a:Traversal,walls:Collider[],surface:Surface):V3 | undefined {
  const [sx,,sz]=a.start;
  // Normally the launch point is still safe. Also handle a closing door there.
  for (let ring=0;ring<=8;ring++) {
    for (let i=0;i<(ring?8:1);i++) {
      const angle=i*Math.PI/4, x=sx+ring*.4*Math.cos(angle), z=sz+ring*.4*Math.sin(angle);
      // Never recover on the far side of a blocked or closed route.
      if ((x-sx)*Math.sign(a.end[0]-sx)+(z-sz)*Math.sign(a.end[2]-sz)>a.face-PLAYER_RADIUS+.001) continue;
      const y=surface(x,z);
      if (Math.abs(y-a.start[1])>.45 || !footing(x,y,z,surface)) continue;
      if (!walls.some(c=>(c.minY??0)<y+STANDING && (c.minY??0)+c.h>y && intersects(x,z,c))) return [x,y,z];
    }
  }
}

/** Mutates only the private stepBody copy. Freeze on short input gaps. */
export function stepTraversal(b:Body,input:MoveInput,dt:number,walls:Collider[],surface:Surface,mode:MovementMode) {
  const a=b.traversal??planTraversal(b,input,walls,surface,mode);
  if (!a) return false;
  haltMovement(b);
  b.velocityY=0;
  b.crouched=false;
  if (b.traversal && (mode==='disabled' || !clear(a,walls,surface))) {
    const safe=recover(a,walls,surface);
    if (safe) {
      b.position=safe;
      b.grounded=true;
      delete b.traversal;
    }
    return true;
  }
  const progress=Math.min(1,a.progress+(mode==='waiting'?0:dt/a.duration));
  b.heading=Math.atan2(a.end[0]-a.start[0],a.end[2]-a.start[2]);
  b.grounded=progress>=1;
  if (b.grounded) {
    b.position=[...a.end];
    delete b.traversal;
  } else {
    b.traversal={...a,progress};
    b.position=traversalPosition(b.traversal);
  }
  return true;
}
