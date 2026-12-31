import {Vector3} from 'three';
import {adventureSurface, ARRAY_BRIDGE, TOWER_FLOOR, TOWER_RAMP, type AdventureGeometry} from './adventure/geometry';
import {terrainHeight} from './universe/surfaces';
import type {WorldId} from './universe/worlds';

export type HeightAt = (x: number, z: number) => number;

const rampCos = Math.cos(TOWER_RAMP.pitch), rampSin = Math.sin(TOWER_RAMP.pitch);

function towerHeight(x: number, z: number, bodyY: number) {
  const {center, size} = TOWER_RAMP;
  // The top of the pitched box sits above the collision ramp. Transform
  // its top face to world space rather than treating the box as a plane.
  const localZ = (z - center[2] - rampSin * size[1] / 2) / rampCos;
  if (Math.abs(x-center[0]) <= size[0]/2 && Math.abs(localZ) <= size[2]/2) {
    return center[1] + rampCos * size[1]/2 - rampSin * localZ;
  }
  return adventureSurface('dbms',x,z,bodyY) === 3 ? TOWER_FLOOR.minY + TOWER_FLOOR.h : 0;
}

/** Sample the same walkable layer as the body, ignoring scenery, actors and ceilings. */
export class FootGround {
  world: WorldId = 'dbms';
  bodyY = 0;
  adventure: AdventureGeometry | null = null;
  flat = false;

  readonly height: HeightAt = (x, z) => {
    if (this.flat) return 0;
    if (this.adventure) {
      if (this.world === 'dbms') return towerHeight(x,z,this.bodyY);
      if (this.adventure.mission === 'array-rescue') {
        const {center, size} = ARRAY_BRIDGE;
        if (Math.abs(x-center[0]) <= size[0]/2 && Math.abs(z-center[2]) <= size[2]/2) {
          return center[1] + size[1]/2;
        }
      }
      return terrainHeight(this.world, x, z);
    }
    // On the moving lift use the interpolated rider height. A remote rider may
    // have unlocked it independently and may be rendered several ticks behind.
    if (this.world === 'dsa' && this.bodyY > .3 && Math.abs(x + 11) < 1.3 && Math.abs(z) < 1.3) {
      return this.bodyY;
    }
    return terrainHeight(this.world, x, z);
  };
}

const RADIUS = .055;
function slope(a: number, center: number, b: number) {
  // Don't tilt a shoe toward the vertical face of a step or over a drop.
  const left = Math.abs(center - a) <= RADIUS;
  const right = Math.abs(b - center) <= RADIUS;
  if (left && right) return (b - a) / (2 * RADIUS);
  if (left) return (center - a) / RADIUS;
  if (right) return (b - center) / RADIUS;
  return 0;
}

/** Five height queries per foot. The caller reuses the normal between frames. */
export function sampleSupport(height: HeightAt, x: number, z: number, bodyY: number, normal: Vector3) {
  const y = height(x, z);
  if (!Number.isFinite(y) || Math.abs(y - bodyY) > .48) {
    normal.set(0, 1, 0);
    return bodyY;
  }
  const dx = slope(height(x - RADIUS, z), y, height(x + RADIUS, z));
  const dz = slope(height(x, z - RADIUS), y, height(x, z + RADIUS));
  normal.set(-dx, 1, -dz).normalize();
  return y;
}
