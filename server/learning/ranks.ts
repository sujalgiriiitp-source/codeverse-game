import {division,seasonAt} from '../../src/game/championships/rules';
import {LAB_CONCEPTS} from '../../src/game/learning/catalog';
import type {RankReport} from '../../src/game/learning/ranks';
import type {SQL} from '../db';
import {earnedMastery} from './mastery';

export function learningRank(rows:Record<string,unknown>[],now:number):RankReport['mastery'] {
  const history:RankReport['mastery']['history']=[],due:string[]=[];
  const labs=LAB_CONCEPTS.map(({id,name,category:subject})=>{
    const row=rows.find(r=>r.concept===id);
    const variants=[...new Set<number>(Array.isArray(row?.variants)?
      row.variants.filter(v=>Number.isInteger(v)&&v>=0):[])];
    const days=[...new Set<string>(Array.isArray(row?.review_days)?
      row.review_days.filter(d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&
        Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d)&&Date.parse(d)<=now):[])];
    const solves=Number(row?.independent??0);
    const earned=earnedMastery({independent:solves,variants,review_days:days});
    if(earned&&row?.due&&new Date(row.due as Date).getTime()<=now)due.push(name);
    for(const day of days)history.push({day,name});
    return {name,subject,solves,variants:variants.length,days:days.length,earned};
  });
  history.sort((a,b)=>b.day.localeCompare(a.day)||a.name.localeCompare(b.name));
  return {earned:labs.filter(l=>l.earned).length,total:labs.length,due,labs,history:history.slice(0,10)};
}

// Read-only, scoped to the authenticated user. Use a single statement for the
// current rating and its changes so a concurrent finalization cannot split them.
export async function readRanks(db:SQL,user:string,now:number):Promise<RankReport> {
  const season=seasonAt(now);
  const {rows}=await db.query(`SELECT r.rating,r.played,h.* FROM championship_ratings r
    LEFT JOIN LATERAL (
      SELECT c.delta,c.rating AS after_rating,m.round,e.updated_at
      FROM championship_rating_changes c JOIN championship_matches m ON m.id=c.match_id
      JOIN championship_events e ON e.id=m.event_id
      WHERE c.user_id=r.user_id AND e.season=r.season AND e.state->>'mode'='algoarena'
        AND e.status='RESULTS_FINALIZED' AND e.state->>'format'='ranked'
      ORDER BY e.updated_at DESC,m.round DESC,m.id LIMIT 10
    ) h ON true WHERE r.user_id=$1 AND r.season=$2 AND r.mode='algoarena' AND r.played>0
    ORDER BY h.updated_at DESC,h.round DESC`,[user,season.id]);
  const rating=rows.length?Number(rows[0].rating):null;
  const evidence=await db.query('SELECT concept,independent,variants,review_days,due FROM lab_mastery WHERE user_id=$1',[user]);
  return {
    arena:{season:season.name,division:rating===null?null:division(rating),rating,
      played:Number(rows[0]?.played??0),history:rows.filter(r=>r.updated_at).map(r=>({
        at:new Date(r.updated_at as Date).toISOString(),round:Number(r.round),delta:Number(r.delta),rating:Number(r.after_rating)
      }))},
    mastery:learningRank(evidence.rows,now)
  };
}
