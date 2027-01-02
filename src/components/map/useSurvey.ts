import {useEffect, useMemo, useState} from 'react';
import {useGame} from '../../game/store';
import {input} from '../../game/input';
import {useGraphics} from '../../game/graphicsSettings';
import {nexusRoom} from '../../game/nexus';
import {useMultiplayer} from '../../network/state';
import {useAdventure} from '../../network/adventure-state';
import {useLearning} from '../../network/learning-state';
import {useCards} from '../learning/notebook';
import {useField} from '../learning/field';
import {inField} from '../../game/curriculum/visit';
import {waypoint} from '../../game/waypoint';
import {contacts, facing, sharedTarget} from '../../game/map/navigation';
import {describe, reached, region, type Region, type Zone} from '../../game/map/places';
import {sampleMs} from '../../game/map/projection';
import type {V3} from '../../game/world';

function sample(map: Region) {
  const s = useGame.getState();
  const {room, snapshot, profile, party} = useMultiplayer.getState();
  const snap = room && snapshot?.room.id === room.id ? snapshot : null;
  const stage = useAdventure.getState().view;
  const tracking = useField.getState().target;
  const arena = snap?.arena;
  const spectated = arena?.spectating && snap?.players.find(p => p.id === arena.spectating);
  const position: V3 = [...(spectated ? spectated.body.position : s.position)];
  const objective: V3 | null = tracking && inField(s, !!room, tracking) ? [...tracking.landmark.position] :
    s.adventureSession ? (stage?.status === 'active' ? stage.target : null) :
    snap ? sharedTarget(snap, profile?.id, map.places, position) : room ? null : waypoint(s);
  const players = snap ? contacts(snap.players, profile?.id, arena,
    nexusRoom(room) ? new Set(party?.members.map(p => p.id)) : undefined) : [];
  return {
    position, objective, players, arena, yaw: input.yaw,
    heading: spectated ? spectated.body.heading : facing.heading,
    team: arena?.leaderboard.find(p => p.id === profile?.id)?.team,
    minute: Math.floor(Date.now() / 60000),
  };
}

export type Reading = ReturnType<typeof sample>;

function samePoint(a: V3 | null, b: V3 | null) {
  return a === b || (!!a && !!b && a.every((v, i) => v === b[i]));
}

// Sample the current stores independently of the render loop. A stationary
// solo camera produces no map updates until the objective or clock changes.
export function useSurvey(zone: Zone, open: boolean) {
  const quality = useGraphics(s => s.quality);
  const combat = useGame(s => s.mode === 'combat');
  const missions = useGame(s => s.solved.join(','));
  const puzzles = useGame(s => s.universe.puzzles);
  const story = useAdventure(s => s.view?.mission ?? '');
  const adventure = useGame(s => s.adventureSession);
  const route = useAdventure(s => !!s.view?.routeOpen);
  const arenaIds = useMultiplayer(s => s.snapshot?.arena?.challengeIds.join(',') ?? '');
  const championship = useMultiplayer(s => s.snapshot?.championship?.mode === 'coding');
  const shortcut = useMultiplayer(s => !!s.snapshot?.championship?.routeOpen);
  const cards = useCards(s => s.cards);
  const mastery = useLearning(s => s.summary?.mastery);
  const solved = useMemo(() => [
    ...(missions ? missions.split(',') : []),
    ...Object.values(puzzles).filter(p => p?.done).map(p => p!.id),
  ], [missions, puzzles]);
  const map = useMemo(() => region({zone, combat, solved, arenaIds: arenaIds.split(','),
    story: adventure ? story : undefined, championship, routeOpen: championship ? shortcut : route}),
  [zone, combat, solved, arenaIds, adventure, story, championship, route, shortcut]);
  const [reading, setReading] = useState(() => sample(map));
  const [visited, setVisited] = useState(() => new Set<string>());
  useEffect(() => {
    let previous: Reading | undefined;
    function update() {
      if (document.hidden) return;
      const next = sample(map);
      if (previous && !next.arena && !previous.arena && !next.players.length && !previous.players.length &&
        previous.minute === next.minute && samePoint(previous.position, next.position) &&
        samePoint(previous.objective, next.objective) && previous.heading === next.heading && previous.yaw === next.yaw) return;
      previous = next;
      setReading(next);
      if (!open && !next.arena?.spectating) {
        const seen = map.places.filter(p => !visited.has(p.id) && reached(next.position, p, map.walls));
        if (seen.length) setVisited(new Set([...visited, ...seen.map(p => p.id)]));
      }
    }
    update();
    const timer = window.setInterval(update, open ? 250 : sampleMs[quality]);
    return () => window.clearInterval(timer);
  }, [map, visited, quality, open]);
  const claims = reading.arena?.claims, team = reading.team;
  const states = useMemo(() => {
    const evidence = {completed: new Set(solved), visited, cards, mastery, claims, team, now: Date.now()};
    return map.places.map(p => describe(p, evidence));
  }, [solved, visited, cards, mastery, claims, team, map, reading.minute, open]);
  return {map, reading, states};
}

export type Survey = ReturnType<typeof useSurvey>;
