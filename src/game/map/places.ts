import {BOUNDS, SPAWN, distanceXZ, type Collider, type V3} from '../world';
import {CITY_EXIT, SUBJECT_EXIT} from '../waypoint';
import {sitesFor, worldColliders, WORLDS, type WorldId} from '../universe/worlds';
import {NEXUS_NAME, NEXUS_PORTALS, NEXUS_SPAWN, NEXUS_WALLS, NEXUS_CORE_SIGN} from '../nexus';
import {ARENA_TERMINALS, ARENA_WALLS} from '../arena/map';
import {CHAMPIONSHIP_TERMINALS} from '../championships/protocol';
import {championshipColliders} from '../championships/map';
import {adventureMission, PORTAL} from '../adventure/catalog';
import {adventureColliders} from '../adventure/geometry';
import {labOffset, labsIn} from '../learning/catalog';
import {curriculum} from '../curriculum';
import {landmarks} from '../curriculum/landmarks';
import type {Entry} from '../curriculum/schema';
import {missing, type Cards} from '../curriculum/cards';
import {initialRevision} from '../curriculum/retrieval';
import {visible} from '../combat/navigation';
import type {Mastery} from '../learning/protocol';
import type {Bounds} from './projection';

export interface Place {
  id: string;
  name: string;
  subject: string;
  concept: string;
  position: V3;
  kind: 'lesson' | 'lab' | 'travel' | 'contest' | 'story';
  entry?: Entry;
  lab?: string;
}
export interface Region {
  name: string;
  bounds: Bounds;
  walls: Collider[];
  places: Place[];
}
export type Zone = WorldId | 'nexus' | 'arena';
interface Context {
  zone: Zone;
  combat: boolean;
  solved: string[];
  arenaIds?: string[];
  story?: string;
  championship?: boolean;
  routeOpen?: boolean;
}
const subject = {dbms: 'DBMS', dsa: 'DSA', os: 'Operating systems'};

export function region({zone, combat, solved, arenaIds, story, championship, routeOpen = false}: Context): Region {
  const places: Place[] = [];
  const travel = (id: string, name: string, topic: string, concept: string, position: V3) =>
    places.push({id, name, subject: topic, concept, position, kind: 'travel'});
  if (zone === 'nexus') {
    for (const p of NEXUS_PORTALS) travel(p.world, WORLDS[p.world].name, subject[p.world], p.label, p.position);
    travel('core', 'NEX Community Core', 'Nexus', 'Social hub', [NEXUS_CORE_SIGN[0], 0, NEXUS_CORE_SIGN[2]]);
    travel('spawn', 'Arrival plaza', 'Nexus', 'Social spawn', NEXUS_SPAWN);
    const bounds = {
      minX: Math.min(...NEXUS_WALLS.map(w => w.x)), maxX: Math.max(...NEXUS_WALLS.map(w => w.x)),
      minZ: Math.min(...NEXUS_WALLS.map(w => w.z)), maxZ: Math.max(...NEXUS_WALLS.map(w => w.z)),
    };
    return {name: NEXUS_NAME, bounds, walls: NEXUS_WALLS, places};
  }
  if (zone === 'arena') {
    for (const t of ARENA_TERMINALS) {
      if (!arenaIds?.includes(t.id)) continue;
      places.push({id: t.id, name: t.name, position: t.position, subject: subject[t.topic],
        concept: 'Contested terminal', kind: 'contest'});
    }
    return {name: 'AlgoArena', bounds: BOUNDS, walls: ARENA_WALLS, places};
  }
  for (const point of landmarks) {
    if (point.world !== zone) continue;
    const entry = curriculum.ordered.find(e => e.pack.world === zone && e.landmark.id === point.id);
    const site = sitesFor(zone).find(s => s.id === point.id);
    places.push({id: point.id, name: point.name, position: [...point.position], entry,
      subject: subject[zone], concept: entry?.node.title ?? site?.topics ?? point.name, kind: 'lesson'});
  }
  if (championship) {
    CHAMPIONSHIP_TERMINALS.forEach((position, i) => places.push({
      id: 'stage-' + i, name: 'Championship terminal ' + (i + 1), position, subject: 'Championship',
      kind: 'contest', concept: 'Team coding stage',
    }));
  } else {
    for (const lab of labsIn(zone)) {
      const [dx,,dz] = labOffset(zone, lab.id);
      const [x,y,z] = lab.position;
      places.push({id: 'lab-' + lab.id, lab: lab.id, subject: lab.category, name: 'NEX Lab · ' + lab.name,
        concept: lab.summary, kind: 'lab', position: [x + dx, y, z + dz]});
    }
  }
  travel('spawn', 'Landing zone', subject[zone], 'Expedition start', SPAWN);
  travel('exit', 'Extraction beacon', subject[zone], 'Expedition finish', zone === 'dbms' ? CITY_EXIT : SUBJECT_EXIT);
  if (story !== undefined) {
    travel('portal', 'Landing portal', 'Adventure', 'Travel between subjects', PORTAL);
    const mission = adventureMission(story);
    if (mission?.world === zone) {
      for (const key of ['entry','terminal','core'] as const) {
        places.push({id: story + '-' + key, name: mission.title + ' · ' + key, position: mission[key],
          kind: 'story', subject: subject[zone], concept: mission.recap});
      }
    }
  }
  const walls = championship ? championshipColliders(routeOpen) : story !== undefined ?
    adventureColliders(zone, {mission: story || undefined, routeOpen}) : worldColliders(zone, solved, combat);
  return {name: WORLDS[zone].name, bounds: BOUNDS, walls, places};
}

export interface Evidence {
  completed: ReadonlySet<string>;
  visited: ReadonlySet<string>;
  cards: Cards;
  mastery?: readonly Mastery[];
  claims?: Record<string, string>;
  team?: string;
  now: number;
}

// Physical visits, local retrieval and verified account records are distinct.
export function describe(place: Place, evidence: Evidence) {
  const {completed, visited, cards, mastery, claims, team, now} = evidence;
  const details: string[] = [];
  let due = false;
  const done = place.kind === 'lesson' && completed.has(place.id);
  if (done) details.push('Completed');
  if (visited.has(place.id)) details.push('Visited');
  if (place.entry) {
    const entry = place.entry, card = cards.get(entry.node.id);
    if (card) {
      const revision = card.review ?? initialRevision(entry, card);
      due = revision.due <= now;
      details.push(due ? 'Card due for revision' : 'Card collected');
    } else {
      const required = missing(entry, cards);
      details.push(required.length ? 'First study ' + required.map(id => curriculum.get(id)!.node.title).join(', ') : 'Card available');
    }
  }
  if (place.lab) {
    const record = mastery?.find(m => m.concept === place.lab);
    if (record) {
      due = record.state === 'Needs Review' || (!!record.due && Date.parse(record.due) <= now);
      details.push('Lab · ' + record.state);
      if (due) details.push('Revision due');
    }
  }
  const claimed = place.kind === 'contest' && claims?.[place.id];
  if (claimed) details.push(claimed === team ? 'Secured by your team' : 'Claimed by opponents');
  return {done, due, text: details.join(' · ') || 'Not visited this run'};
}

export function reached(from: V3, place: Place, walls: Collider[]) {
  const to = place.position;
  return distanceXZ(from, to) <= 2 && Math.abs(from[1] - to[1]) < 1 &&
    visible([from[0], from[1] + 1, from[2]], [to[0], to[1] + 1, to[2]], walls);
}
