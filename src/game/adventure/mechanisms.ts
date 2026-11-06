import type {MechanismKind} from './catalog';
import {selectSQL,equivalentRows,type Tables,type Cell} from '../learning/sql';
import {schedule,type Job} from '../learning/scheduling';
export interface Mechanism {kind:MechanismKind;seed:number;ops:string[];mistakes:number;hints:number;done:boolean}
export interface MechanismView {prompt:string;nodes:{id:string;label:string;detail?:string;visited?:boolean}[];edges?:[string,string][];trace:string[];complete:boolean;objects?:{label:string;detail:string;size:number;active?:boolean}[];tables?:Tables;gantt?:{process:string;start:number;end:number}[];metrics?:{process:string;waiting:number;turnaround:number}[];detail?:string}
export const newMechanism=(kind:MechanismKind,seed:number):Mechanism=>({kind,seed,ops:[],mistakes:0,hints:0,done:false});
export function joinTables(seed:number):Tables{return {students:[{id:1,name:'Asha'+seed%7},{id:2,name:'Kabir'+seed%7},{id:3,name:'Asha'+seed%7}],marks:[{student_id:1,score:82+seed%9},{student_id:2,score:65+seed%10},{student_id:4,score:95},{student_id:3,score:88+seed%5}]};}
/** Reconstruct physical state from accepted decisions. No arbitrary program execution. */
function describe(m:Mechanism):{view:MechanismView;allowed:string[]}{
 const {kind,seed,ops}=m,nodes:MechanismView['nodes']=[],view:MechanismView={prompt:'',nodes,trace:ops,complete:m.done};let allowed:string[]=[];
 if(kind==='join'){view.tables=joinTables(seed);view.prompt='Return student names and scores >= 80 by joining students.id to marks.student_id. Select name, score in that order.';view.detail='Restricted SELECT engine; inspect actual result rows. Names alone are not relationship keys.';return {view,allowed:[]};}
 if(kind==='keys'){
  view.tables=joinTables(seed);view.prompt=ops.length?'Connect the identified parent key to its foreign-key column.':'Inspect the records. Select the unique, non-null student identity socket.';
  nodes.push(...(ops.length?[{id:'connect:student_id',label:'marks.student_id → students.id'},{id:'connect:name',label:'marks.score → students.name'}]:[{id:'key:id',label:'students.id',detail:'identity socket'},{id:'key:name',label:'students.name',detail:'display-name socket'},{id:'key:score',label:'marks.score',detail:'measurement socket'}]));allowed=[ops.length?'connect:student_id':'key:id'];
 }else if(['array','binary','index'].includes(kind)){
  const values=Array.from({length:kind==='index'?15:7},(_,i)=>seed%5+4+i*3),target=values[(seed*3+2)%values.length];let low=0,high=values.length-1;
  for(const op of ops){const i=Number(op);if(values[i]<target)low=i+1;else if(values[i]>target)high=i-1;}
  const i=kind==='array'?ops.length:Math.floor((low+high)/2);allowed=[String(i)];view.prompt=kind==='array'?`Traverse zero-based indices in order until you locate energy ${target}.`:`Find ${target}. Inclusive range [${low}, ${high}]; choose floor((low + high) / 2).`;
  nodes.push(...values.map((v,j)=>({id:String(j),label:String(v),detail:'index '+j,visited:kind==='array'?j<ops.length:j<low||j>high})));view.detail=`Comparisons: ${ops.length}; a full sequential scan may inspect ${values.length} entries. This ordered-array index model is not a full database B-tree.`;
 }else if(kind==='bfs'){
  const edges:[string,string][]=seed%2?[['A','B'],['A','D'],['B','C'],['D','E'],['C','F']]:[['A','C'],['A','E'],['C','B'],['B','D'],['E','F']],queue=['A'],visited:string[]=[];
  for(const op of ops){queue.shift();visited.push(op);for(const next of edges.flatMap(([a,b])=>a===op?[b]:b===op?[a]:[]).sort())if(!visited.includes(next)&&!queue.includes(next))queue.push(next);}
  allowed=[queue[0]];view.edges=edges;view.prompt='Undirected graph. Start A; visit the FIFO queue head; discover neighbors alphabetically. Queue: '+queue.join(' → ');nodes.push(...'ABCDEF'.split('').map(id=>({id,label:id,visited:visited.includes(id)})));
 }else if(kind==='sorting'){
  const values=[6+seed%4,2,8+seed%3,1,4+seed%2];let pass=0,index=0;
  for(const op of ops){if(op==='swap')[values[index],values[index+1]]=[values[index+1],values[index]];index++;if(index===values.length-1-pass){index=0;pass++;}}
  allowed=[values[index]>values[index+1]?'swap':'keep'];view.prompt=`Bubble pass ${pass+1}: compare indices ${index} and ${index+1}. Swap only when left > right. Current blocks: ${values.join(', ')}.`;
  nodes.push({id:'swap',label:'SWAP',detail:'exchange adjacent inversion'},{id:'keep',label:'KEEP',detail:'already ordered'});view.detail='Energy blocks: '+values.join(' | ');view.objects=values.map((v,i)=>({label:String(v),detail:'index '+i,size:.4+v*.07,active:i===index||i===index+1}));
 }else if(kind==='scheduling'){
  const jobs:Job[]=[{id:'P1',arrival:0,burst:3+seed%3,priority:3},{id:'P2',arrival:1,burst:2,priority:1},{id:'P3',arrival:2,burst:1+seed%2,priority:2}],algorithm=['FCFS','SJF','RR','PRIORITY'][seed%4],result=schedule(jobs,algorithm),active=result.segments.filter(s=>s.process!=='IDLE'),at=active[ops.length];
  allowed=[at?.process];view.prompt=`${algorithm}${algorithm==='RR'?' q=2':''}, t=${at?.start??active.at(-1)!.end}. `+jobs.map(j=>`${j.id}: arrival ${j.arrival}, burst ${j.burst}, priority ${j.priority}`).join('; ');nodes.push(...jobs.map(j=>({id:j.id,label:j.id,detail:'dispatch process'})));view.objects=jobs.map(j=>({label:j.id,detail:'burst '+j.burst,size:.4+j.burst*.12,active:at?.process===j.id}));view.gantt=m.done?result.segments:result.segments.filter(s=>s.end<=(at?.start??0));view.metrics=m.done?result.metrics:undefined;view.detail='SJF and Priority are non-preemptive. Lower priority numbers win. RR admits arrivals before requeuing the expired job.';
 }else if(kind==='deadlock'){
  const first=seed%2?'A':'B',second=first==='A'?'B':'A',aborted=ops[0]?.slice(9),survivor=aborted==='A'?'B':'A';view.objects=[{label:'PROCESS '+first,detail:ops.length?first===aborted?'rolled back':'resource released':'holds R1 / waits R2',size:.9,active:!ops.length},{label:'R1',detail:ops.length?'available':'owned',size:.5},{label:'PROCESS '+second,detail:ops.length?second===aborted?'rolled back':'resource released':'holds R2 / waits R1',size:.9,active:!ops.length},{label:'R2',detail:ops.length?'available':'owned',size:.5}];view.edges=[['A','R1'],['R1','B'],['B','R2'],['R2','A']];
  if(!ops.length){allowed=['rollback:A','rollback:B'];view.prompt=`${first} holds R1 and waits R2; ${second} holds R2 and waits R1. Roll back either process, releasing its locks.`;nodes.push({id:'rollback:A',label:'ROLL BACK A'},{id:'rollback:B',label:'ROLL BACK B'});}
  else if(ops.length===1){allowed=['finish:'+survivor];view.prompt=`${aborted} rolled back; its held resources are free. Let ${survivor} obtain the missing resource and finish.`;nodes.push({id:'finish:A',label:'RUN A TO COMPLETION'},{id:'finish:B',label:'RUN B TO COMPLETION'});}
  else {allowed=['restart:'+aborted];view.prompt=`Restart ${aborted} with global acquisition order R1 then R2 to avoid recreating circular wait.`;nodes.push({id:'restart:A',label:'RESTART A: R1 → R2'},{id:'restart:B',label:'RESTART B: R1 → R2'});}
 }else if(kind==='memory'){
  let holes=[4+seed%2,5,3],request=0;const requests=[3+seed%2,4,4];for(const op of ops){if(op==='compact')holes=[holes.reduce((a,b)=>a+b,0)];else{holes[Number(op)]-=requests[request++];}}
  const amount=requests[request],fit=holes.findIndex(h=>h>=amount);allowed=[fit<0?'compact':String(fit)];view.prompt=m.done?'All processes allocated.':`First-fit: allocate ${amount} units. Inspect holes in address order; split the first fitting hole.`;view.objects=holes.map((size,i)=>({label:String(size)+' FREE',detail:'address hole '+i,size:.25+size*.12,active:fit===i}));nodes.push(...holes.map((size,i)=>({id:String(i),label:String(size),detail:'free hole '+i})),{id:'compact',label:'COMPACT',detail:'relocate and merge free space'});view.detail='Requests: '+requests.join(' → ')+'. Free: '+holes.join(' + ')+'. Compaction is valid only with relocation support and sufficient total free space.';
 }
 return {view,allowed:allowed.filter(Boolean)};
}
export function mechanismView(m:Mechanism){return describe(m).view;}
export function operateMechanism(m:Mechanism,operation:string):{correct:boolean;message:string}{
 if(m.done||typeof operation!=='string'||operation.length>50||m.ops.length>=64)return {correct:false,message:'Mechanism is complete or its operation budget is exhausted.'};
 const {allowed}=describe(m);if(!allowed.includes(operation)){m.mistakes++;return {correct:false,message:hintMechanism(m,2)};}m.ops.push(operation);
 const kind=m.kind,n=m.ops.length;
 if(kind==='keys')m.done=n===2;
 if(['array','binary','index'].includes(kind)){const values=Array.from({length:kind==='index'?15:7},(_,i)=>m.seed%5+4+i*3);m.done=Number(operation)===(m.seed*3+2)%values.length;}
 if(kind==='bfs')m.done=n===6;if(kind==='sorting')m.done=n===10;
 if(kind==='scheduling'){const jobs=[{id:'P1',arrival:0,burst:3+m.seed%3,priority:3},{id:'P2',arrival:1,burst:2,priority:1},{id:'P3',arrival:2,burst:1+m.seed%2,priority:2}];m.done=n===schedule(jobs,['FCFS','SJF','RR','PRIORITY'][m.seed%4]).segments.filter(s=>s.process!=='IDLE').length;}
 if(kind==='deadlock')m.done=n===3;
 if(kind==='memory')m.done=m.ops.filter(op=>op!=='compact').length===3;
 return {correct:true,message:m.done?'Mechanism restored. The validated action powers the route.':'Physical mechanism advanced.'};
}
export function submitJoin(m:Mechanism,source:string,submit=true):{correct:boolean;message:string;columns?:string[];rows?:Cell[][]}{
 if(m.kind!=='join'||m.done)return {correct:false,message:'No open JOIN mechanism.'};
 try{const tables=joinTables(m.seed),actual=selectSQL(source,tables),expected=selectSQL('SELECT s.name,m.score FROM students s JOIN marks m ON s.id=m.student_id WHERE m.score >= 80',tables),correct=equivalentRows(actual.rows,expected.rows);if(submit){if(correct){m.done=true;m.ops.push('validated-join');}else m.mistakes++;}else if(!correct)m.mistakes++;return {correct,message:correct?'JOIN result matches the requested records.':'Result differs. Match identity keys, then filter scores; display name and score.',...actual};}catch(e){m.mistakes++;return {correct:false,message:e instanceof Error?e.message:'Restricted SQL error.'};}
}
export function hintMechanism(m:Mechanism,level:number){const hints:Record<MechanismKind,string[]>={
 keys:['Inspect identity sockets.','Use a unique non-null parent key; child foreign keys reference that column.','For sample IDs 7 and 8, child parent_id=7 refers only to row 7.','Connect students.id to marks.student_id.'],
 join:['Reconnect the two table signals.','Join identity keys rather than names or scores; filter after matching.','Different example: SELECT p.name,c.value FROM parents p JOIN children c ON p.id=c.parent_id WHERE c.value >= 10.','SELECT s.name,m.score FROM students s JOIN marks m ON s.id=m.student_id WHERE m.score >= 80'],
 index:['Inspect the ordered keys.','Choose the midpoint of the remaining inclusive range.','For [2,6,10,14,18], midpoint index 2 has 10. A target above 10 excludes indices 0–2.','Use floor((low+high)/2), compare the value, and keep only the possible half.'],
 array:['Inspect zero-based labels.','Visit indices sequentially; stop at the target.','A four-cell array has indices 0,1,2,3. Finding a target in cell 2 requires inspecting 0,1,2.','Begin at index 0 and visit each next index until the target value appears.'],
 binary:['Inspect the remaining sorted range.','Each comparison removes an impossible half.','For sorted [3,7,11], inspect middle index 1 before choosing the appropriate half.','Choose floor((low+high)/2) at every step.'],
 bfs:['Watch the frontier queue.','Visit its oldest discovered vertex first; enqueue unseen alphabetical neighbors.','If A discovers B and C, queue [B,C]; visiting B appends its undiscovered neighbors behind C.','Always visit the displayed queue head.'],
 sorting:['Inspect the adjacent pair.','Swap an inversion: left greater than right.','[5,2] swaps to [2,5]; [2,5] stays.','Choose SWAP only for left > right; KEEP otherwise.'],
 scheduling:['Inspect the current policy and arrived jobs.','FCFS uses arrival order; SJF shortest ready burst; RR rotates q=2; Priority uses lower numbers.','For ready bursts A=4,B=2, non-preemptive SJF selects B first.','Follow the stated policy; RR adds arrivals before requeuing the expired process.'],
 deadlock:['Inspect the resource cycle.','A rollback releases held locks; the survivor can then finish.','If X holds one lock and Y the other, aborting Y frees its lock so X can finish.','Roll back either process, finish the other, then restart the victim with R1 → R2 ordering.'],
 memory:['Inspect holes in address order.','First-fit selects the first hole large enough; split the unused remainder.','Holes [2,6,3] with request 4 select hole 1, leaving [2,2,3].','If no hole fits but total free space suffices, compact using relocation support, then allocate.'],
 };return hints[m.kind][Math.max(0,Math.min(3,level-1))];}
