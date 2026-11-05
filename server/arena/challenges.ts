import {runRestricted} from '../challenges';
import type {ArenaChallenge} from '../../src/game/arena/protocol';
import {ARENA_TERMINALS} from '../../src/game/arena/map';
const specs:Record<string,[string,string,string,string]> = {
 key:['Return the fully qualified column that uniquely identifies each student in students(id PRIMARY KEY, name).','identifier','students.id','A primary key uniquely identifies a row.'],
 join:['Students: (1,Asha),(2,Kabir). Marks: (1,92),(3,85). Write a restricted INNER JOIN returning matching names and scores.','Restricted SQL','','Match shared IDs; keep only matching records.'],
 index:['Write CREATE INDEX score_idx ON marks(score) for a workload repeatedly filtering marks by score.','Index DDL','CREATE INDEX score_idx ON marks(score)','An index supports lookup at a storage and write-maintenance cost.'],
 array:['For array [11,4,8,2,7], return the value at zero-based index 3.','integer','2','Index zero refers to the first element.'],
 sort:['Use Algorithm Steps to sort exactly 4,1,3,2 in ascending order.','Algorithm Steps','SORT ASC 4 1 3 2','Reorder elements without losing or adding values.'],
 bfs:['Give BFS order from A, considering neighbors alphabetically. Undirected edges: A-B, A-C, B-D, C-E. Separate vertices with spaces.','vertex sequence','A B C D E','A queue explores one distance layer at a time.'],
 stack:['A stack starts empty. PUSH A, PUSH B, POP, PEEK. Return the final PEEK value.','identifier','A','A stack removes the most recently pushed item first.'],
 search:['Binary search [2,4,6,8,10,12,14] for 10. Use lower midpoint. Return the sequence of zero-based midpoint indices.','index sequence','3 5 4','Discard the half that cannot contain the target.'],
 rr:['P1 burst=5, P2 burst=2; both arrive at 0, order P1 then P2, quantum=2. List CPU dispatches, including the last remaining process.','process sequence','P1 P2 P1 P1','An unfinished job returns to the ready queue after a quantum.'],
 paging:['Page size=100; page table maps pages 0,1,2 to frames 5,8,3. Translate logical page 2, offset 17 to a physical address.','integer','317','Physical address = frame number times page size plus offset.'],
 deadlock:['A holds R1 and waits for R2; B holds R2 and waits for R1. Specify a global ascending acquisition order for future lock requests using ORDER followed by the two resources.','resource order','ORDER R1 R2','A consistent resource order prevents circular wait; it does not alone repair an existing deadlock.'],
 mutex:['Protect two increments of a shared counter with a mutex. Use LOCK, ADD and UNLOCK operations followed by thread A or B; separate operations with semicolons. Each thread must increment exactly once. Only the lock owner may add.','mutex operations','LOCK A; ADD A; UNLOCK A; LOCK B; ADD B; UNLOCK B','Protect the whole read-modify-write operation with mutual exclusion.']
};
export function arenaChallenges(topic='all',difficulty='beginner'):ArenaChallenge[]{return ARENA_TERMINALS.filter(t=>(topic==='all'||t.topic===topic)&&(difficulty!=='intermediate'||!['key','array','stack'].includes(t.id))).map(t=>({id:t.id,title:t.name,topic:t.topic,description:specs[t.id][0],language:specs[t.id][1],hint:specs[t.id][3]}));}
export function judgeArena(id:string,source:unknown){if(typeof source!=='string'||source.length>2000||!specs[id])return {correct:false,feedback:'Use a bounded solution for the displayed challenge.'};
 const normalized=source.trim().replace(/\s+/g,' ');
 let correct=false;
 if(id==='join'){try{correct=runRestricted('sql',source).correct;}catch{correct=false;}}
 else if(id==='sort')correct=/^SORT ASC 4 1 3 2$/i.test(normalized);
 else if(id==='index')correct=/^CREATE INDEX [A-Za-z_][A-Za-z0-9_]{0,29} ON marks\s*\(\s*score\s*\)\s*;?$/i.test(normalized);
 else if(id==='mutex'){
  let owner='',counter=0;correct=true;const completed=new Set<string>();
  for(const command of source.trim().split(';').map(x=>x.trim()).filter(Boolean)){const m=/^(LOCK|ADD|UNLOCK) ([AB])$/.exec(command.toUpperCase());if(!m){correct=false;break;}const [,op,actor]=m;if(op==='LOCK'){if(owner||completed.has(actor)){correct=false;break;}owner=actor;}else if(op==='ADD'){if(owner!==actor||completed.has(actor)){correct=false;break;}counter++;completed.add(actor);}else{if(owner!==actor){correct=false;break;}owner='';}}
  correct=correct&&!owner&&counter===2;
 }else correct=normalized.toUpperCase()===specs[id][2].toUpperCase();
 return {correct,feedback:correct?specs[id][3]:'The result does not match the stated data. Review the concept and try again.'};
}
