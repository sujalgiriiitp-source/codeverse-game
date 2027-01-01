import {visible} from '../combat/navigation';
import {worldColliders} from '../universe/worlds';
import type {useGame} from '../store';
import type {Entry} from './schema';

type Session=ReturnType<typeof useGame.getState>;
export type Visit=Pick<Session,'position'|'screen'|'world'|'mode'|'paused'|'adventureSession'|
  'panel'|'activePuzzle'|'activeChallenge'|'solved'|'universe'>;

export function inField(s:Visit,online:boolean,entry:Entry) {
  return s.screen==='playing'&&s.mode==='learning'&&!online&&!s.adventureSession&&s.world===entry.pack.world;
}

export const CARD_RADIUS=3;
export function canVisit(s:Visit,online:boolean,entry:Entry) {
  if(!inField(s,online,entry)||s.paused||s.panel||s.activePuzzle||s.activeChallenge)return false;
  const [x,y,z]=s.position,[tx,ty,tz]=entry.landmark.position;
  if(!(Math.hypot(x-tx,z-tz)<=CARD_RADIUS&&Math.abs(y-ty)<=.75))return false;
  const solved=s.world==='dbms'?s.solved:Object.values(s.universe.puzzles).filter(p=>p?.done).map(p=>p!.id);
  return visible([x,y+1,z],[tx,ty+1,tz],worldColliders(s.world,solved));
}
