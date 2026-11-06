import {BOUNDS, type Collider, type V3} from './world';
export const PLAYER_RADIUS=0.36;
export interface Body {position:V3;velocityY:number;grounded:boolean;heading:number;moving:boolean;running:boolean;aiming?:boolean;crouched?:boolean;sliding?:boolean;slideLeft?:number;slideCooldown?:number;slideX?:number;slideZ?:number}
export interface MoveInput {x:number;z:number;yaw:number;run:boolean;jump:boolean;boost:boolean;aim?:boolean;crouch?:boolean;slide?:boolean}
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
  b.slideLeft=Math.max(0,(b.slideLeft??0)-delta);b.slideCooldown=Math.max(0,(b.slideCooldown??0)-delta);
  if(input.slide&&input.run&&length>.1&&body.grounded&&!b.slideCooldown){b.slideLeft=.65;b.slideCooldown=1.8;b.slideX=(input.x*Math.cos(input.yaw)+input.z*Math.sin(input.yaw))/length;b.slideZ=(-input.x*Math.sin(input.yaw)+input.z*Math.cos(input.yaw))/length;}
  if(length<.08)b.slideLeft=0;b.aiming=!!input.aim;b.sliding=!!b.slideLeft;b.crouched=!!input.crouch||b.sliding;
  b.moving=length>0.08||b.sliding;b.running=b.moving&&input.run&&!b.crouched;
  let dx=0,dz=0;
  if(b.moving){
    const x=input.x/Math.max(1,length),z=input.z/Math.max(1,length);
    const speed=(b.sliding?6+4*(b.slideLeft??0)/.65:b.crouched?2.2:input.run?7.8:4.2)*(input.boost?1.45:1);
    dx=(x*Math.cos(input.yaw)+z*Math.sin(input.yaw))*speed*delta;
    dz=(-x*Math.sin(input.yaw)+z*Math.cos(input.yaw))*speed*delta;
    if(b.sliding){dx=(b.slideX??0)*speed*delta;dz=(b.slideZ??0)*speed*delta;}
    b.heading=Math.atan2(dx,dz);
  }
  if(input.jump&&b.grounded&&!b.sliding){b.velocityY=7.2;b.grounded=false;}
  b.velocityY-=20*delta;
  b.position[1]+=b.velocityY*delta;
  if(b.velocityY>0){const height=b.crouched?1.05:1.8;for(const c of colliders)if(c.minY!==undefined&&body.position[1]+height<=c.minY+.001&&b.position[1]+height>c.minY&&intersects(b.position[0],b.position[2],c)){b.position[1]=c.minY-height;b.velocityY=0;}}
  const floor=surface(b.position[0],b.position[2]);
  if(b.position[1]<=floor){b.position[1]=floor;b.velocityY=0;b.grounded=true;}
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/0.15));
  for(let n=0;n<steps;n++){
    const x=b.position[0]+dx/steps;
    if(x>BOUNDS.minX+PLAYER_RADIUS&&x<BOUNDS.maxX-PLAYER_RADIUS&&!colliders.some(c=>!c.walkSurface&&(c.minY===undefined||b.position[1]+(b.crouched?1.05:1.8)>c.minY+.05&&b.position[1]<(c.minY+c.h)-.05)&&intersects(x,b.position[2],c)))b.position[0]=x;
    const z=b.position[2]+dz/steps;
    if(z>BOUNDS.minZ+PLAYER_RADIUS&&z<BOUNDS.maxZ-PLAYER_RADIUS&&!colliders.some(c=>!c.walkSurface&&(c.minY===undefined||b.position[1]+(b.crouched?1.05:1.8)>c.minY+.05&&b.position[1]<(c.minY+c.h)-.05)&&intersects(b.position[0],z,c)))b.position[2]=z;
  }
  const nextFloor=surface(b.position[0],b.position[2]);
  if(b.position[1]<=nextFloor||body.grounded&&!input.jump&&Math.abs(nextFloor-b.position[1])<.6){b.position[1]=nextFloor;b.velocityY=0;b.grounded=true;}else b.grounded=false;
  return b;
}
