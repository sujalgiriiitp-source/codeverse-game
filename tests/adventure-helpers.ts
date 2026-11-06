import assert from 'node:assert/strict';
import {mechanismView,operateMechanism,submitJoin,type Mechanism} from '../src/game/adventure/mechanisms';
import {schedule} from '../src/game/learning/scheduling';
/** Test solutions implement the named algorithms, rather than inspecting a hidden expected-operation field. */
export function operations(m:Mechanism):string[]{const {kind,seed}=m;
 if(kind==='keys')return ['key:id','connect:student_id'];
 if(kind==='array')return Array.from({length:(seed*3+2)%7+1},(_,i)=>String(i));
 if(kind==='binary'||kind==='index'){const n=kind==='index'?15:7,target=(seed*3+2)%n,result:string[]=[];let low=0,high=n-1;while(low<=high){const mid=Math.floor((low+high)/2);result.push(String(mid));if(mid===target)break;if(mid<target)low=mid+1;else high=mid-1;}return result;}
 if(kind==='bfs'){const edges=mechanismView(m).edges!,queue=['A'],visited:string[]=[];while(queue.length){const v=queue.shift()!;visited.push(v);for(const n of edges.flatMap(([a,b])=>a===v?[b]:b===v?[a]:[]).sort())if(!queue.includes(n)&&!visited.includes(n))queue.push(n);}return visited;}
 if(kind==='sorting'){const a=[6+seed%4,2,8+seed%3,1,4+seed%2],ops:string[]=[];for(let end=a.length-1;end>0;end--)for(let j=0;j<end;j++){const swap=a[j]>a[j+1];ops.push(swap?'swap':'keep');if(swap)[a[j],a[j+1]]=[a[j+1],a[j]];}return ops;}
 if(kind==='scheduling'){return schedule([{id:'P1',arrival:0,burst:3+seed%3,priority:3},{id:'P2',arrival:1,burst:2,priority:1},{id:'P3',arrival:2,burst:1+seed%2,priority:2}],['FCFS','SJF','RR','PRIORITY'][seed%4]).segments.filter(g=>g.process!=='IDLE').map(g=>g.process);}
 if(kind==='deadlock')return ['rollback:A','finish:B','restart:A'];
 if(kind==='memory')return ['0','1','compact','0'];
 return [];
}
export function solve(m:Mechanism){if(m.kind==='join')assert.equal(submitJoin(m,'SELECT s.name,m.score FROM students s JOIN marks m ON s.id=m.student_id WHERE m.score >= 80').correct,true);else for(const op of operations(m))assert.equal(operateMechanism(m,op).correct,true,`${m.kind}: ${op}`);assert.equal(m.done,true,m.kind);}
