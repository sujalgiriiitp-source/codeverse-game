import type {NetworkPlayer, RoomSnapshot, TeamTask} from '../../network/protocol';
import type {ArenaSnapshot} from '../arena/protocol';
import {bearing} from '../waypoint';
import {distanceXZ, type V3} from '../world';
import {edge} from './projection';
import type {Place} from './places';

export const facing = {heading: Math.PI};

export function direction(from: V3, to: V3, yaw: number) {
  const degrees = bearing(from, to, yaw);
  const height = to[1] - from[1];
  const distance = Math.ceil(Math.hypot(distanceXZ(from, to), height));
  return {degrees, distance, edge: edge(degrees), floor: height > 1.5 ? 'Up' : height < -1.5 ? 'Down' : ''};
}

type Contact = Pick<NetworkPlayer,'id'|'connected'|'status'|'username'> & {body: {position: V3}};
type Team = Pick<ArenaSnapshot,'leaderboard'|'spectating'>;

// The server already filters Arena interest. Never infer positions from scores,
// spawn points or previous snapshots. Social visitors are not squadmates.
export function contacts(players: readonly Contact[], self: string | undefined, arena?: Team,
  socialParty?: ReadonlySet<string>) {
  if (!self) return [];
  const ownTeam = arena?.leaderboard.find(s => s.id === self)?.team;
  return players.flatMap(p => {
    if (!p.connected || p.status === 'dead' || p.id === self || p.id === arena?.spectating) return [];
    const team = arena?.leaderboard.find(s => s.id === p.id)?.team;
    if (arena && (!team || !ownTeam)) return [];
    const role = arena ? (team === ownTeam ? 'ally' : 'opponent') :
      socialParty && !socialParty.has(p.id) ? 'visitor' : 'ally';
    return [{id: p.id, name: p.username, position: p.body.position, role, down: p.status === 'knocked'}];
  });
}

export function teamTarget(tasks: TeamTask[], self: string | undefined) {
  const open = tasks.filter(t => !t.complete && t.id !== 'validate');
  const task = open.find(t => t.assignedTo === self) ?? open[0] ?? tasks.find(t => !t.complete);
  return task?.id === 'validate' ? 'primary' : task?.id;
}

export function sharedTarget(snapshot: RoomSnapshot, self: string | undefined, places: Place[], from: V3) {
  const {championship, adventure, mission, arena} = snapshot;
  if (championship?.mode === 'coding') return championship.status === 'live' && !championship.ownComplete ? championship.position : null;
  if (adventure) return adventure.status === 'active' ? adventure.target : null;
  if (arena) {
    if (!['active','final'].includes(arena.phase) || arena.spectating) return null;
    const safe: V3 = [arena.storm.x, 0, arena.storm.z];
    if (distanceXZ(from, safe) >= arena.storm.nextRadius) return safe;
    let nearest: Place | undefined;
    for (const p of places) {
      if (arena.claims[p.id] || distanceXZ(p.position, safe) > arena.storm.radius) continue;
      if (!nearest || distanceXZ(p.position, from) < distanceXZ(nearest.position, from)) nearest = p;
    }
    return nearest?.position ?? null;
  }
  if (mission.status === 'active') {
    const id = teamTarget(mission.tasks, self);
    return places.find(p => p.id === id)?.position ?? null;
  }
  return null;
}
