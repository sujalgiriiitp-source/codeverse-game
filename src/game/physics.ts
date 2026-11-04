import {BOUNDS, type Collider, type V3} from './world';
export const PLAYER_RADIUS=0.36;
export interface Body {position:V3;velocityY:number;grounded:boolean;heading:number;moving:boolean;running:boolean}
export interface MoveInput {x:number;z:number;yaw:number;run:boolean;jump:boolean;boost:boolean}
export function intersects(x:number,z:number,c:Collider,r=PLAYER_RADIUS) {
  const closestX=Math.max(c.x-c.w/2,Math.min(x,c.x+c.w/2));
  const closestZ=Math.max(c.z-c.d/2,Math.min(z,c.z+c.d/2));
  return (x-closestX)**2+(z-closestZ)**2<r*r;
}
/** Fixed small substeps prevent sprint tunnelling. The world is a flat, bounded city. */
export function stepBody(body:Body,input:MoveInput,dt:number,colliders:Collider[],surface:(x:number,z:number)=>number=()=>0):Body {
  const b={...body,position:[...body.position] as V3};
  const delta=Math.min(Math.max(dt,0),0.1);
  const length=Math.hypot(input.x,input.z);
  b.moving=length>0.08;b.running=b.moving&&input.run;
  let dx=0,dz=0;
  if(b.moving){
    const x=input.x/Math.max(1,length),z=input.z/Math.max(1,length);
    const speed=(input.run?7.8:4.2)*(input.boost?1.45:1);
    dx=(x*Math.cos(input.yaw)+z*Math.sin(input.yaw))*speed*delta;
    dz=(-x*Math.sin(input.yaw)+z*Math.cos(input.yaw))*speed*delta;
    b.heading=Math.atan2(dx,dz);
  }
  if(input.jump&&b.grounded){b.velocityY=7.2;b.grounded=false;}
  b.velocityY-=20*delta;
  b.position[1]+=b.velocityY*delta;
  const floor=surface(b.position[0],b.position[2]);
  if(b.position[1]<=floor){b.position[1]=floor;b.velocityY=0;b.grounded=true;}
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/0.15));
  for(let n=0;n<steps;n++){
    const x=b.position[0]+dx/steps;
    if(x>BOUNDS.minX+PLAYER_RADIUS&&x<BOUNDS.maxX-PLAYER_RADIUS&&!colliders.some(c=>intersects(x,b.position[2],c)))b.position[0]=x;
    const z=b.position[2]+dz/steps;
    if(z>BOUNDS.minZ+PLAYER_RADIUS&&z<BOUNDS.maxZ-PLAYER_RADIUS&&!colliders.some(c=>intersects(b.position[0],z,c)))b.position[2]=z;
  }
  const nextFloor=surface(b.position[0],b.position[2]);
  if(b.position[1]<=nextFloor||body.grounded&&!input.jump&&Math.abs(nextFloor-b.position[1])<.6){b.position[1]=nextFloor;b.velocityY=0;b.grounded=true;}
  return b;
}
