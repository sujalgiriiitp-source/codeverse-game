import type {LabView} from '../../src/game/learning/protocol';
export interface Job {id:string;arrival:number;burst:number;priority:number}
export function schedule(jobs:Job[],algorithm:string,quantum=2){
 if(!['FCFS','SJF','RR','PRIORITY'].includes(algorithm)||!Number.isInteger(quantum)||quantum<1||quantum>10||jobs.length>8||jobs.some(j=>j.arrival<0||j.burst<1||j.burst>20))throw Error('Invalid bounded scheduling workload.');
 const remaining=new Map(jobs.map(j=>[j.id,j.burst])),segments:{process:string;start:number;end:number}[]=[],completion=new Map<string,number>(),queue:string[]=[],admitted=new Set<string>();let time=0;
 const ordered=[...jobs].sort((a,b)=>a.arrival-b.arrival||a.id.localeCompare(b.id));
 const arrivals=()=>{for(const j of ordered)if(j.arrival<=time&&!admitted.has(j.id)){admitted.add(j.id);queue.push(j.id);}};
 while(completion.size<jobs.length){arrivals();if(!queue.length){const next=ordered.find(j=>!admitted.has(j.id));if(!next)break;segments.push({process:'IDLE',start:time,end:next.arrival});time=next.arrival;continue;}
  if(algorithm==='SJF'||algorithm==='PRIORITY')queue.sort((a,b)=>{const x=jobs.find(j=>j.id===a)!,y=jobs.find(j=>j.id===b)!;return (algorithm==='SJF'?x.burst-y.burst:x.priority-y.priority)||x.arrival-y.arrival||a.localeCompare(b);});
  const id=queue.shift()!,duration=algorithm==='RR'?Math.min(quantum,remaining.get(id)!):remaining.get(id)!;segments.push({process:id,start:time,end:time+duration});time+=duration;remaining.set(id,remaining.get(id)!-duration);arrivals();if(remaining.get(id)===0)completion.set(id,time);else queue.push(id);
 }
 return {segments,metrics:jobs.map(j=>({process:j.id,turnaround:completion.get(j.id)!-j.arrival,waiting:completion.get(j.id)!-j.arrival-j.burst}))};
}
export interface Simulation {view:LabView;expected:string;explanation:string}
export function simulation(kind:string,seed:number,variant:number,operations:string[]):Simulation{
 if(kind==='binary'){
  const values=Array.from({length:7},(_,i)=>3+(seed%5)+i*4),target=values[(seed+variant)%7];let low=0,high=6,found=false;
  for(const op of operations){const mid=Math.floor((low+high)/2);if(op!==String(mid)||found)throw Error('Invalid saved binary trace.');if(values[mid]===target)found=true;else if(values[mid]<target)low=mid+1;else high=mid-1;}
  return {expected:String(Math.floor((low+high)/2)),explanation:'A sorted range permits discarding the half that cannot contain the target. Each decision uses floor((low + high) / 2).',view:{title:'Binary Search Recovery',prompt:`Find ${target}. Current inclusive range: [${low}, ${high}]. Choose the midpoint index.`,trace:operations,nodes:values.map((v,i)=>({id:String(i),label:String(v),detail:'index '+i,active:!found&&i>=low&&i<=high,visited:i<low||i>high})),complete:found}};
 }
 if(kind==='bfs'){
  const edges:[string,string][]=seed%2?[['A','B'],['A','D'],['B','C'],['D','E'],['C','E']]:[['A','B'],['A','C'],['B','D'],['C','E'],['D','E']],queue=['A'],visited:string[]=[];
  for(const op of operations){if(op!==queue.shift())throw Error('Invalid saved BFS trace.');visited.push(op);const neighbors=edges.flatMap(([a,b])=>a===op?[b]:b===op?[a]:[]).sort();for(const n of neighbors)if(!visited.includes(n)&&!queue.includes(n))queue.push(n);}
  return {expected:queue[0],explanation:'BFS removes from the front of a FIFO queue and discovers unvisited neighbors in alphabetical order. It explores increasing unweighted distance.',view:{title:'Graph Core Recovery',prompt:'Start at A. Visit the next FIFO frontier node; neighbors are alphabetical. Queue: '+queue.join(' → '),trace:visited,edges,nodes:['A','B','C','D','E'].map(id=>({id,label:id,visited:visited.includes(id),active:queue.includes(id)})),complete:visited.length===5}};
 }
 if(kind==='scheduling'){
  const jobs:Job[]=[{id:'P1',arrival:0,burst:3+seed%3,priority:3},{id:'P2',arrival:variant%2,burst:2,priority:1},{id:'P3',arrival:2,burst:1+seed%2,priority:2}],algorithm=['FCFS','SJF','RR','PRIORITY'][variant%4],result=schedule(jobs,algorithm),actual=result.segments.filter(s=>s.process!=='IDLE');
  if(operations.some((op,i)=>op!==actual[i]?.process))throw Error('Invalid saved dispatch trace.');const complete=operations.length===actual.length,time=actual[operations.length]?.start??actual.at(-1)!.end;
  return {expected:actual[operations.length]?.process,explanation:'Completion minus arrival is turnaround; turnaround minus CPU burst is waiting for these CPU-only jobs. SJF and priority here are non-preemptive; lower priority numbers win. RR arrivals join before the expired process is requeued.',view:{title:'Scheduling Controller',prompt:`${algorithm}${algorithm==='RR'?' q=2':''} at t=${time}. Select the next process. `+jobs.map(j=>`${j.id}: arrival ${j.arrival}, burst ${j.burst}, priority ${j.priority}`).join('; '),trace:operations,complete,nodes:jobs.map(j=>({id:j.id,label:j.id,detail:`burst ${j.burst} / priority ${j.priority}`,active:j.arrival<=time})),gantt:complete?result.segments:result.segments.filter(s=>s.end<=time),metrics:complete?result.metrics:undefined}};
 }
 if(kind==='paging'){
  const refs=seed%2?[1,2,3,1,4,2,5]:[2,1,3,2,4,1,5],policy=variant%2?'LRU':'FIFO',frames:number[]=[-1,-1,-1],loaded=[-1,-1,-1],used=[-1,-1,-1];let faults=0;
  const expectedAt=(i:number)=>{const page=refs[i],hit=frames.indexOf(page);if(hit>=0)return 'hit';const empty=frames.indexOf(-1);return String(empty>=0?empty:(policy==='FIFO'?loaded:used).indexOf(Math.min(...(policy==='FIFO'?loaded:used))));};
  for(let i=0;i<operations.length;i++){const expected=expectedAt(i);if(operations[i]!==expected)throw Error('Invalid saved paging trace.');if(expected==='hit')used[frames.indexOf(refs[i])]=i;else{const slot=Number(expected);frames[slot]=refs[i];loaded[slot]=i;used[slot]=i;faults++;}}
  const complete=operations.length===refs.length;
  return {expected:complete?'':expectedAt(operations.length),explanation:'A hit updates LRU recency but not FIFO arrival order. A fault fills the lowest empty frame or evicts the oldest-loaded / least-recently-used page according to policy.',view:{title:'Page Fault Rescue',prompt:`${policy}: reference ${complete?'complete':refs[operations.length]}. References: ${refs.join(', ')}. Choose HIT if present; otherwise the lowest empty frame or correct victim.`,trace:operations,complete,frames,faults,nodes:[...frames.map((page,i)=>({id:String(i),label:page<0?'EMPTY':String(page),detail:'frame '+i})),{id:'hit',label:'HIT',detail:'already resident'}]}};
 }
 throw Error('Unknown interactive simulation.');
}
