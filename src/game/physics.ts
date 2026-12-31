import {BOUNDS, type Collider, type V3} from './world';
import {advanceMovement, WALK_SPEED, type MovementMode} from './locomotion';
export const PLAYER_RADIUS=0.36;
export interface Body {position:V3;velocityX?:number;velocityZ?:number;velocityY:number;grounded:boolean;heading:number;moving:boolean;running:boolean;aiming?:boolean;crouched?:boolean;sliding?:boolean;slideLeft?:number;slideCooldown?:number;slideX?:number;slideZ?:number}
export interface MoveInput {x:number;z:number;yaw:number;run:boolean;jump:boolean;boost:boolean;aim?:boolean;crouch?:boolean;slide?:boolean}
export function spawnBody(position:V3,heading=Math.PI):Body {
  return {position:[...position],velocityY:0,grounded:true,heading,moving:false,running:false};
}
export function intersects(x:number,z:number,c:Collider,r=PLAYER_RADIUS) {
  const closestX=Math.max(c.x-c.w/2,Math.min(x,c.x+c.w/2));
  const closestZ=Math.max(c.z-c.d/2,Math.min(z,c.z+c.d/2));
  return (x-closestX)**2+(z-closestZ)**2<r*r;
}
/** Fixed small substeps prevent sprint tunnelling. The world is a flat, bounded city. */
export function stepBody(body:Body,input:MoveInput,dt:number,colliders:Collider[],surface:(x:number,z:number)=>number=()=>0,mode:MovementMode='free'):Body {
  const b={...body,position:[...body.position] as V3};
  const delta=Math.min(Math.max(dt,0),0.1);
  const {dx,dz}=advanceMovement(b,input,delta,mode);
  const jump=mode!=='disabled'&&mode!=='waiting'&&input.jump;
  if(jump&&b.grounded&&!b.sliding){b.velocityY=7.2;b.grounded=false;}
  b.velocityY-=20*delta;
  b.position[1]+=b.velocityY*delta;
  if(b.velocityY>0){const height=b.crouched?1.05:1.8;for(const c of colliders)if(c.minY!==undefined&&body.position[1]+height<=c.minY+.001&&b.position[1]+height>c.minY&&intersects(b.position[0],b.position[2],c)){b.position[1]=c.minY-height;b.velocityY=0;}}
  const floor=surface(b.position[0],b.position[2]);
  if(b.position[1]<=floor){b.position[1]=floor;b.velocityY=0;b.grounded=true;}
  const canOccupy=(x:number,z:number)=>!colliders.some(c=>
    !c.walkSurface && (c.minY===undefined ||
      b.position[1]+(b.crouched?1.05:1.8)>c.minY+.05 && b.position[1]<c.minY+c.h-.05
    ) && intersects(x,z,c));
  const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/0.15));
  for(let n=0;n<steps;n++){
    const x=b.position[0]+dx/steps;
    if(dx && x>BOUNDS.minX+PLAYER_RADIUS && x<BOUNDS.maxX-PLAYER_RADIUS && canOccupy(x,b.position[2]))b.position[0]=x;
    else if(dx)b.velocityX=0;
    const z=b.position[2]+dz/steps;
    if(dz && z>BOUNDS.minZ+PLAYER_RADIUS && z<BOUNDS.maxZ-PLAYER_RADIUS && canOccupy(b.position[0],z))b.position[2]=z;
    else if(dz)b.velocityZ=0;
  }
  const speed=Math.hypot(b.velocityX??0,b.velocityZ??0);
  b.moving=speed>.001;
  b.running=!b.crouched && speed>WALK_SPEED+.01 && (input.run||body.running);
  const nextFloor=surface(b.position[0],b.position[2]);
  if(b.position[1]<=nextFloor||body.grounded&&!jump&&Math.abs(nextFloor-b.position[1])<.6){b.position[1]=nextFloor;b.velocityY=0;b.grounded=true;}else b.grounded=false;
  return b;
}
