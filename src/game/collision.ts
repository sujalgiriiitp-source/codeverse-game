import type {Body} from './physics';
import type {Collider} from './world';

export const PLAYER_RADIUS = .36;
export const MAX_RISE = 1.75;

export function intersects(x:number,z:number,c:Collider,r=PLAYER_RADIUS) {
  const closestX=Math.max(c.x-c.w/2,Math.min(x,c.x+c.w/2));
  const closestZ=Math.max(c.z-c.d/2,Math.min(z,c.z+c.d/2));
  return (x-closestX)**2+(z-closestZ)**2<r*r;
}

export const lowCover = (c:Collider) => !c.walkSurface && !c.minY && c.h>=.45 && c.h<=MAX_RISE;

// The ordinary jump still cannot pass through cover. Only a rider already
// overlapping its top can use it as a floor, including after save/restore.
export function supportUnder(body:Body,walls:Collider[]) {
  const [x,y,z]=body.position;
  if (y<.45) return;
  return walls.find(c=>lowCover(c) && y>=c.h-.001 && intersects(x,z,c));
}
