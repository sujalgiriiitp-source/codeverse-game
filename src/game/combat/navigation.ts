import {BOUNDS,type Collider,type V3} from '../world';
import {intersects} from '../physics';
export function distance(a:V3,b:V3){return Math.hypot(a[0]-b[0],a[2]-b[2]);}
/** Earliest segment parameter in [0,1]. Full swept collision prevents fast bolts tunnelling. */
export function segmentBox(a:V3,b:V3,c:Collider,padding=0):number|null{
  let low=0,high=1;
  const min=[c.x-c.w/2-padding,(c.minY??0)-padding,c.z-c.d/2-padding],max=[c.x+c.w/2+padding,(c.minY??0)+c.h+padding,c.z+c.d/2+padding];
  for(let i=0;i<3;i++){
    const d=b[i]-a[i];if(Math.abs(d)<1e-8){if(a[i]<min[i]||a[i]>max[i])return null;continue;}
    let t0=(min[i]-a[i])/d,t1=(max[i]-a[i])/d;if(t0>t1)[t0,t1]=[t1,t0];
    low=Math.max(low,t0);high=Math.min(high,t1);if(low>high)return null;
  }
  return low;
}
export function segmentSphere(a:V3,b:V3,center:V3,radius:number):number|null{
  const d=b.map((n,i)=>n-a[i]),m=a.map((n,i)=>n-center[i]);
  const aa=d.reduce((s,n)=>s+n*n,0),bb=m.reduce((s,n,i)=>s+n*d[i],0),cc=m.reduce((s,n)=>s+n*n,0)-radius*radius;
  if(cc<=0)return 0;if(aa<1e-10||bb>0)return null;
  const disc=bb*bb-aa*cc;if(disc<0)return null;const t=(-bb-Math.sqrt(disc))/aa;
  return t>=0&&t<=1?t:null;
}
export function visible(a:V3,b:V3,colliders:Collider[]){return !colliders.some(c=>segmentBox(a,b,c)!==null);}
export function free(x:number,z:number,colliders:Collider[],radius=.48){return x>BOUNDS.minX+radius&&x<BOUNDS.maxX-radius&&z>BOUNDS.minZ+radius&&z<BOUNDS.maxZ-radius&&!colliders.some(c=>intersects(x,z,c,radius));}
/** Bounded, deterministic A* on a 2 m city grid; called only when a route expires. */
export function findPath(start:V3,goal:V3,colliders:Collider[]):V3[]{
  const size=2,key=(x:number,z:number)=>`${x},${z}`;
  const sx=Math.round(start[0]/size),sz=Math.round(start[2]/size);
  const open=[{x:sx,z:sz,g:0,f:distance(start,goal)}],parents=new Map<string,string>(),scores=new Map([[key(sx,sz),0]]),closed=new Set<string>();
  let found:string|null=null;
  for(let count=0;open.length&&count<900;count++){
    open.sort((a,b)=>a.f-b.f);const n=open.shift()!,id=key(n.x,n.z);if(closed.has(id))continue;closed.add(id);
    if(Math.hypot(n.x*size-goal[0],n.z*size-goal[2])<2.8&&visible([n.x*size,1,n.z*size],[goal[0],1,goal[2]],colliders)){found=id;break;}
    for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const x=n.x+dx,z=n.z+dz,k=key(x,z),g=n.g+size;
      if(closed.has(k)||!free(x*size,z*size,colliders)||g>=(scores.get(k)??Infinity))continue;
      if(!visible([n.x*size,1,n.z*size],[x*size,1,z*size],colliders))continue;
      scores.set(k,g);parents.set(k,id);open.push({x,z,g,f:g+Math.hypot(x*size-goal[0],z*size-goal[2])});
    }
  }
  if(!found)return [];
  const path:V3[]=[[...goal]];
  for(let k:string|undefined=found;k&&k!==key(sx,sz);k=parents.get(k)){
    const [x,z]=k.split(',').map(Number);path.unshift([x*size,0,z*size]);
  }
  return path;
}
export function nearestCover(from:V3,threat:V3,colliders:Collider[]):V3|null{
  const candidates:V3[]=[];
  for(const c of colliders){if(c.h<1.5)continue;for(const x of [-1,1])for(const z of [-1,1]){
    const p:V3=[c.x+x*(c.w/2+1.1),0,c.z+z*(c.d/2+1.1)];
    if(distance(p,from)<11&&free(p[0],p[2],colliders)&&!visible([p[0],1,p[2]],[threat[0],1.2,threat[2]],colliders))candidates.push(p);
  }}
  return candidates.sort((a,b)=>distance(a,from)-distance(b,from))[0]??null;
}
export function moveToward(position:V3,target:V3,speed:number,dt:number,colliders:Collider[]):V3{
  const d=distance(position,target);if(d<.08)return [...position];
  const amount=Math.min(d,speed*dt),dx=(target[0]-position[0])/d*amount,dz=(target[2]-position[2])/d*amount;
  const p:V3=[...position],steps=Math.max(1,Math.ceil(amount/.14));
  for(let i=0;i<steps;i++){if(free(p[0]+dx/steps,p[2],colliders))p[0]+=dx/steps;if(free(p[0],p[2]+dz/steps,colliders))p[2]+=dz/steps;}
  return p;
}
