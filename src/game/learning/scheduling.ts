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
