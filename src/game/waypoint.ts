import type {useGame} from './store';
import {CHALLENGES,distanceXZ,missionById,type V3} from './world';
import {sitesFor,worldLoot} from './universe/worlds';

export const CITY_EXIT: V3 = [0,0,-29];
export const SUBJECT_EXIT: V3 = [0,0,-30];

type Session=ReturnType<typeof useGame.getState>;
export function nearestTopic(s:Session){
  return sitesFor(s.world).filter(site=>!s.universe.puzzles[site.id]?.done)
    .sort((a,b)=>distanceXZ(a.position,s.position)-distanceXZ(b.position,s.position))[0];
}

/** Clockwise from the player's view, with north along negative Z. */
export function bearing(from:V3,to:V3,yaw:number){
  return (Math.atan2(to[0]-from[0],from[2]-to[2])+yaw)*180/Math.PI;
}

export function waypoint(s:Session):V3|null{
  const c=s.combat;
  const remaining=worldLoot(s.world,s.mode).filter(item=>!s.collected.includes(item.id));
  if(s.mode==='combat'){
    if(c.player.status!=='alive')return null;
    if(!c.player.owned.length){
      const gun=remaining.find(item=>item.kind==='blaster'||item.kind==='plasma');
      if(gun)return gun.position;
    }
  }
  if(s.world!=='dbms')return nearestTopic(s)?.position??SUBJECT_EXIT;
  if(s.mode==='learning')return CHALLENGES.find(x=>!s.solved.includes(x.id))?.position??CITY_EXIT;
  const [defend,assault,escape]=c.operations;
  if(defend.status==='failed')return null;
  if(!c.collected)return remaining[0]?.position??null;
  if(defend.status!=='complete')return missionById('primary').position;
  if(assault.status!=='complete')return missionById('join').position;
  if(escape.status==='ready'){
    if(!s.solved.includes('index'))return missionById('index').position;
    if(c.collected<3)return remaining.sort((a,b)=>distanceXZ(a.position,s.position)-distanceXZ(b.position,s.position))[0]?.position??null;
    if(!c.indexBoostActivated||c.player.speedUntil<=c.time)return s.inventory.boost?null:missionById('index').position;
  }
  return CITY_EXIT;
}
