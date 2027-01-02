import {intersects} from '../collision';
import {region, type Place, type Region} from '../map/places';
import {terrainHeight} from '../universe/surfaces';
import {WORLDS, type WorldId} from '../universe/worlds';
import type {V3} from '../world';
import type {PartyInfo} from '../../network/protocol';

export interface Destination {
  world: WorldId;
  mode: 'learning' | 'combat';
  landmark: string;
}
export interface Plan extends Destination { revision: string }
export const DROP_HEIGHT = 18;

export function dropMap(world: WorldId, mode: Destination['mode']) {
  // Check against the closed gates too, so the same map works for new solo saves.
  const map = region({zone: world, combat: mode === 'combat', solved: []});
  return {...map, places: map.places.filter(p => p.kind === 'lesson')};
}

// Derive each slot from the actual landmark, never from client-supplied coordinates.
// Reserve a clear vertical column and leave room for the other three players.
export function formation(world: WorldId, map: Region, target: Place): V3[] {
  const [cx,,cz] = target.position, b = map.bounds;
  const slots: V3[] = [];
  for (let r = 1.9; r <= 6; r += .5) {
    for (let i = 0; i < 32; i++) {
      const angle = i * 9 * Math.PI / 16;
      const x = cx + Math.sin(angle)*r, z = cz + Math.cos(angle)*r;
      if (x < b.minX+1 || x > b.maxX-1 || z < b.minZ+1 || z > b.maxZ-1) continue;
      if (world === 'dsa' && Math.abs(x+11) < 2 && Math.abs(z) < 2) continue;
      const y = terrainHeight(world, x, z);
      if ([-.5,.5].some(d => terrainHeight(world,x,z+d)!==y || terrainHeight(world,x+d,z)!==y)) continue;
      if (map.walls.some(w => intersects(x,z,w,.68))) continue;
      if (slots.some(p => Math.hypot(x-p[0],z-p[2]) < 1.6)) continue;
      slots.push([x,y,z]);
      if (slots.length === 4) return slots;
    }
  }
  return slots;
}

export function resolveDrop({world,mode,landmark}: Destination) {
  if (!Object.hasOwn(WORLDS,world) || (mode !== 'combat' && mode !== 'learning')) return;
  const map = dropMap(world,mode);
  const place = map.places.find(p => p.id === landmark);
  if (!place) return;
  const slots = formation(world,map,place);
  if (slots.length === 4) return {place,slots};
}

export function inviteKey(raw: string) {
  const key = raw.trim().toUpperCase();
  return /^[A-Z0-9_-]{8}$/.test(key) ? key : '';
}

export function launchBlock(party: PartyInfo, id: string) {
  if (party.leader !== id) return 'Only the host can start.';
  if (!party.plan) return 'Choose a squad drop first.';
  if (party.members.length < 2) return 'Invite a study partner to drop together.';
  if (party.members.some(m => !m.online)) return 'Waiting for teammates to reconnect.';
  if (party.members.some(m => !m.ready)) return 'Everyone must ready up, including the host.';
  return '';
}
