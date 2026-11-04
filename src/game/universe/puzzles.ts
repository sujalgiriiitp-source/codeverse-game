import {getSite,type TopicId} from './worlds';
export interface GanttSlot {job:string;start:number;end:number}
export interface PuzzleState {
 id:TopicId;phase:number;values:number[];trace:string[];links:Record<string,string>;selected:string|null;
 cursor:number;low:number;high:number;inspected:boolean;cleared:boolean;done:boolean;feedback:string;mistakes:number;
 memory:Record<string,number>;timeline:GanttSlot[];
}
export interface PuzzleNode {id:string;label:string;detail?:string;active?:boolean;visited?:boolean}
export interface PuzzleView {title:string;prompt:string;nodes:PuzzleNode[];actions:{id:string;label:string}[];edges:[string,string][];stats:string[];stageCount:number}
export const PHASE_COUNTS:Record<TopicId,number>={array:5,linked:3,stack:5,queue:3,binary:1,sorting:6,tree:3,graph:4,process:1,scheduling:4,memory:3,deadlock:3,threads:2,virtual:2,files:4};
const SORT_NAMES=['Bubble','Selection','Insertion','Merge','Quick'];
export function createPuzzle(id:TopicId,phase=0):PuzzleState {
 const p:PuzzleState={id,phase,values:[],trace:[],links:{},selected:null,cursor:0,low:0,high:8,inspected:false,cleared:false,done:false,feedback:'',mistakes:0,memory:{},timeline:[]};
 switch(id){
  case 'array':p.values=phase===4?[12,7,18,24,31,9]:[12,7,24,31,9];break;
  case 'linked':p.links=phase===0?{A:'NULL',B:'NULL',C:'NULL'}:phase===1?{A:'B',B:'C',C:'NULL',X:'NULL'}:{A:'B',B:'X',X:'C',C:'NULL'};break;
  case 'stack':p.values=phase===1||phase===2||phase===3?[1,2,3]:[];break;
  case 'queue':p.trace=phase===0?['A','B']:phase===1?['A','B','C']:[];break;
  case 'binary':p.values=[3,8,13,21,27,34,42,55,89];break;
  case 'sorting':p.values=phase===5?[1,2,4,3,5]:[4,1,3,2];break;
  case 'process':p.selected='new';break;
  case 'scheduling':p.memory={A:5,B:3,C:1};break;
  case 'memory':p.values=phase===0?[3,5,2]:[2,3,7];break;
  case 'deadlock':p.links=phase===0?{A:'R1',B:'R2'}:phase===1?{A:'R1'}:{};break;
  case 'files':p.links=phase===0?{report:'/home/report'}:phase===1?{report:'/home/report',logs:'/logs'}:{report:'/logs/report',logs:'/logs'};p.memory.permissions=phase<2?400:600;break;
  case 'threads':p.memory={counter:0,permits:2};break;
  case 'virtual':p.values=[];break;
 }
 return p;
}
const nodes=(values:(string|number)[],prefix=''):PuzzleNode[]=>values.map((v,i)=>({id:prefix+i,label:String(v)}));
const action=(id:string,label=id)=>({id,label});
const success=(p:PuzzleState,text:string)=>{p.cleared=true;p.feedback=text;};
const error=(p:PuzzleState,text:string)=>{p.mistakes++;p.feedback=`Nex: ${text}`;};
export const BINARY_VALUES=[3,8,13,21,27,34,42,55,89];
export function treeOrder(order:'inorder'|'preorder'|'postorder',v=4):number[]{
 const left=v===4?2:v===2?1:v===6?5:0,right=v===4?6:v===2?3:v===6?7:0;
 const a=left?treeOrder(order,left):[],b=right?treeOrder(order,right):[];
 return order==='inorder'?[...a,v,...b]:order==='preorder'?[v,...a,...b]:[...a,...b,v];
}
export const GRAPH:Record<string,string[]>={A:['B','C'],B:['A','D','E'],C:['A','F'],D:['B'],E:['B','F'],F:['C','E']};
export function graphOrder(method:'bfs'|'dfs',directed=false):string[]{
 const adj=directed?{A:['B','C'],B:['D','E'],C:['F'],D:[],E:['F'],F:[]}:GRAPH;
 const seen=new Set<string>(),out:string[]=[],front=['A'];
 while(front.length){const v=method==='bfs'?front.shift()!:front.pop()!;if(seen.has(v))continue;seen.add(v);out.push(v);const ns=adj[v as keyof typeof adj];front.push(...(method==='dfs'?[...ns].reverse():ns));}return out;
}
export const JOBS=[{id:'A',burst:5,priority:2,arrival:0},{id:'B',burst:3,priority:1,arrival:0},{id:'C',burst:1,priority:3,arrival:0}];
export type SchedulePolicy='fcfs'|'sjf'|'rr'|'priority';
export function schedule(policy:SchedulePolicy):GanttSlot[]{
 const order=[...JOBS].sort((a,b)=>policy==='sjf'?a.burst-b.burst:policy==='priority'?a.priority-b.priority:0).map(j=>({...j}));
 const result:GanttSlot[]=[];let t=0;
 while(order.length){const j=order.shift()!,duration=policy==='rr'?Math.min(2,j.burst):j.burst;result.push({job:j.id,start:t,end:t+duration});t+=duration;j.burst-=duration;if(j.burst)order.push(j);}return result;
}
export function scheduleMetrics(slots:GanttSlot[]){return JOBS.map(j=>{const end=slots.filter(s=>s.job===j.id).at(-1)?.end??0;return {id:j.id,turnaround:end-j.arrival,waiting:end-j.arrival-j.burst};});}
export const PAGE_REFS=[1,2,3,1,4,2,5];
export function pageTrace(policy:'fifo'|'lru',refs=PAGE_REFS,capacity=3){
 const frames:number[]=[],loaded:number[]=[],recent:number[]=[],out:{page:number;victim:number|null;fault:boolean;frames:number[]}[]=[];
 for(const page of refs){const fault=!frames.includes(page);let victim:number|null=null;
  if(fault){if(frames.length===capacity){victim=(policy==='fifo'?loaded:recent)[0];frames.splice(frames.indexOf(victim),1);loaded.splice(loaded.indexOf(victim),1);recent.splice(recent.indexOf(victim),1);}frames.push(page);loaded.push(page);}
  const i=recent.indexOf(page);if(i>=0)recent.splice(i,1);recent.push(page);out.push({page,victim,fault,frames:[...frames]});
 }return out;
}
export interface SortStep {command:string;label:string;before:number[];after:number[];indices:number[];text:string}
export function sortingSteps(kind:number,initial=[4,1,3,2]):SortStep[]{
 const a=[...initial],steps:SortStep[]=[];
 const add=(command:string,label:string,indices:number[],text:string,change:()=>void=()=>{})=>{const before=[...a];change();steps.push({command,label,indices,before,after:[...a],text});};
 if(kind===0){for(let end=a.length-1;end>0;end--)for(let i=0;i<end;i++){const swap=a[i]>a[i+1];add(swap?'swap':'keep',swap?'Swap adjacent blocks':'Keep their order',[i,i+1],swap?'Adjacent inversion: swap to move the larger key right.':'This adjacent pair is already ordered.',()=>{if(swap)[a[i],a[i+1]]=[a[i+1],a[i]];});}}
 if(kind===1){for(let i=0;i<a.length-1;i++){let min=i;for(let j=i+1;j<a.length;j++)if(a[j]<a[min])min=j;const m=min;add(`node:${m}`,`Place minimum ${a[m]}`,[...Array(a.length-i)].map((_,j)=>i+j),'Select the minimum of the unsorted suffix and place it at its front.',()=>{[a[i],a[m]]=[a[m],a[i]];});}}
 if(kind===2){for(let i=1;i<a.length;i++){let j=i;while(j>0&&a[j]<a[j-1]){const k=j;add('swap','Shift the key left',[k-1,k],'Insertion sort moves this key into its sorted prefix.',()=>{[a[k-1],a[k]]=[a[k],a[k-1]];});j--;}add('keep','Seal sorted prefix',Array.from({length:i+1},(_,n)=>n),'The key is now correctly placed in the sorted prefix.');}}
 if(kind===3){const merge=(lo:number,hi:number)=>{if(hi-lo<2)return;const mid=Math.floor((lo+hi)/2);merge(lo,mid);merge(mid,hi);const left=a.slice(lo,mid),right=a.slice(mid,hi);let i=0,j=0,k=lo;
  while(i<left.length||j<right.length){const fromLeft=j===right.length||i<left.length&&left[i]<=right[j],value=fromLeft?left[i++]:right[j++],at=k++;add(fromLeft?'left':'right',`Take ${fromLeft?'left':'right'} run head ${value}`,[at],`Merge sorted runs [${left}] and [${right}]. Choose the smallest remaining head.`,()=>{a[at]=value;});}
 };merge(0,a.length);}
 if(kind===4){const quick=(lo:number,hi:number)=>{if(lo>=hi)return;const pivot=a[hi];let i=lo;
  for(let j=lo;j<hi;j++){const at=j,dest=i,small=a[j]<pivot;add(small?'left':'right',small?'Place below pivot':'Keep above pivot',[at,hi],`Pivot ${pivot}: classify ${a[at]} into the lower or higher partition.`,()=>{if(small)[a[dest],a[at]]=[a[at],a[dest]];});if(small)i++;}
  const at=i;add('pivot','Place pivot',[at,hi],'Place the pivot between its lower and higher partitions.',()=>{[a[at],a[hi]]=[a[hi],a[at]];});quick(lo,at-1);quick(at+1,hi);
 };quick(0,a.length-1);}
 return steps;
}
export function puzzleView(p:PuzzleState):PuzzleView {
 const site=getSite(p.id),v:PuzzleView={title:site.name,prompt:'',nodes:[],actions:[],edges:[],stats:[],stageCount:PHASE_COUNTS[p.id]};
 switch(p.id){
  case 'array':v.nodes=p.values.map((n,i)=>({id:`node:${i}`,label:String(n),detail:`index ${i}`,visited:p.trace.includes(String(i))}));v.prompt=['Access the value stored at index 3. Walk to its block and interact, or select it here.','Traverse every block in index order, beginning at 0.','Search for value 24. Select the matching block.','Insert 18 before index 2. Select that insertion position; watch the suffix shift right.','Delete index 1. Select it; watch later values shift left.'][p.phase];break;
  case 'linked':v.nodes=['A','B','X','C','NULL'].filter(n=>p.phase!==0||n!=='X').map(n=>({id:`node:${n}`,label:n,detail:n==='A'?'HEAD':n==='NULL'?'end':`next: ${p.links[n]}`,active:p.selected===n}));v.edges=Object.entries(p.links).filter(([,b])=>b!=='NULL');v.prompt=['Create head A → B → C → NULL. Select source, then destination for each pointer.','Insert X between B and C. Preserve the suffix: set X.next = C, then B.next = X.','Delete X by setting B.next = C. Unreachable X no longer belongs to the list.'][p.phase];v.actions=[action('verify','Test bridge pointers')];break;
  case 'stack':v.nodes=p.values.map(n=>({id:`node:${n}`,label:`Crate ${n}`,detail:n===p.values.at(-1)?'TOP':'below top'}));v.prompt=['Push crates 1, 2, 3 in that order. Capacity is 3.','Peek at the top crate without removing it.','Safely demonstrate overflow: attempt one more push into this full stack.','Pop every crate in LIFO order. Select the top crate to remove it.','Safely demonstrate underflow: attempt to pop this empty stack.'][p.phase];v.actions=p.phase===0?[1,2,3].map(n=>action(`push:${n}`,`Push ${n}`)):p.phase===1?[action('peek','Peek')]:p.phase===2?[action('push:4','Push 4')]:p.phase===4?[action('pop','Pop empty stack')]:[];break;
  case 'queue':v.nodes=p.trace.map((n,i)=>({id:`node:${n}`,label:`Robot ${n}`,detail:i===0?'FRONT':i===p.trace.length-1?'REAR':'waiting'}));v.prompt=['A and B are waiting. Enqueue C at the rear.','Dispatch every robot in FIFO arrival order. Select the front robot.','The queue is empty. Attempt a dequeue to inspect the boundary condition.'][p.phase];v.actions=p.phase===0?[action('enqueue:C','Enqueue C')]:p.phase===2?[action('dequeue','Dequeue empty queue')]:[];break;
  case 'binary':{const mid=Math.floor((p.low+p.high)/2);v.nodes=p.values.map((n,i)=>({id:`node:${i}`,label:String(n),detail:i<p.low||i>p.high?'eliminated':i===mid?'MIDDLE':`index ${i}`,active:i===mid,visited:i<p.low||i>p.high}));v.prompt=`Find target 42. Range [${p.low}, ${p.high}]. Inspect its middle block, then keep the correct half.`;v.actions=[action('lower','Keep lower half'),action('higher','Keep higher half'),action('found','Collect core at middle')];v.stats=[`Comparisons: ${p.cursor}`,'Sorted input · O(log n)'];break;}
  case 'sorting':{if(p.phase===5){v.nodes=nodes(p.values,'node:');v.prompt='Challenge: sort this nearly sorted small array by growing a sorted prefix. Which algorithm fits that strategy?';v.actions=SORT_NAMES.map(n=>action(n.toLowerCase(),n+' sort'));break;}
   const steps=sortingSteps(p.phase),step=steps[Math.min(p.cursor,steps.length-1)];v.nodes=p.values.map((n,i)=>({id:`node:${i}`,label:String(n),detail:`slot ${i}`,active:step?.indices.includes(i)}));v.prompt=`${SORT_NAMES[p.phase]} sort — ${step?.text??'Sorted.'}`;v.actions=p.phase===1?[]:[action('swap','Swap highlighted pair'),action('keep','Keep / seal prefix'),action('left','Take / place left'),action('right','Take / keep right'),action('pivot','Place pivot')];v.stats=[`Step ${Math.min(p.cursor+1,steps.length)} / ${steps.length}`,`Array: [${p.values.join(', ')}]`];break;}
  case 'tree':{const order=(['inorder','preorder','postorder'] as const)[p.phase];v.nodes=[4,2,6,1,3,5,7].map(n=>({id:`node:${n}`,label:String(n),detail:n===4?'ROOT':n%2?'LEAF':'PARENT',visited:p.trace.includes(String(n))}));v.edges=[['4','2'],['4','6'],['2','1'],['2','3'],['6','5'],['6','7']];v.prompt=`Walk a binary search tree in ${order} order. Select each node in sequence.`;v.stats=[`Visited: ${p.trace.join(' → ')||'none'}`,'BST: left < parent < right'];break;}
  case 'graph':v.nodes=Object.keys(GRAPH).map(n=>({id:`node:${n}`,label:n,visited:p.trace.includes(n)}));v.edges=[['A','B'],['A','C'],['B','D'],['B','E'],['C','F'],['E','F']];v.prompt=p.phase===0?'Explore using BFS from A. Consider neighbors alphabetically.':p.phase===1?'Explore using DFS from A. Follow a branch fully before backtracking.':p.phase===2?'Find the shortest unweighted path from A to F. Choose the algorithm, then walk the path.':'Directed corridor A → B → E → F. Follow arrows; reverse travel is disallowed.';if(p.phase===2&&!p.selected)v.actions=[action('bfs','BFS shortest path'),action('dfs','DFS search')];v.stats=[`Visited: ${p.trace.join(' → ')||'none'}`,p.phase===3?'Directed edges':'Undirected edges'];break;
  case 'process':v.nodes=['new','ready','running','waiting','terminated'].map(n=>({id:`node:${n}`,label:n.toUpperCase(),active:p.selected===n,visited:p.trace.includes(n)}));v.prompt=`P1 is ${p.selected}. Complete admission → dispatch → I/O block → I/O completion → dispatch → exit.`;v.actions=[action('admit','Admit'),action('dispatch','Dispatch'),action('io','Request I/O'),action('complete-io','Complete I/O'),action('exit','Exit')];v.stats=[`Ready queue: ${p.selected==='ready'?'P1':'empty'}`];break;
  case 'scheduling':{const policy=(['fcfs','sjf','rr','priority'] as const)[p.phase];v.nodes=JOBS.map(j=>({id:`node:${j.id}`,label:j.id,detail:`remaining ${p.memory[j.id]} · priority ${j.priority}`,visited:!p.memory[j.id]}));v.prompt=`${policy.toUpperCase()} scheduling${policy==='rr'?' · quantum 2':''}. All arrivals t=0; initial ready queue A → B → C. Select the next job to allocate CPU time.`;v.stats=p.cleared?scheduleMetrics(p.timeline).map(m=>`${m.id}: waiting ${m.waiting}, turnaround ${m.turnaround}`):['Burst A=5, B=3, C=1','Priority: smaller number runs first'];break;}
  case 'memory':v.prompt=['Allocate a 4-unit application in a contiguous free hole. Total free space is not the same as one large free block.','Page size 4. Translate virtual address 9 using page table [2,3,7]. Select the physical address.','Segment base 100, limit 8. Translate offset 6, then reject offset 9.'][p.phase];v.nodes=p.phase===0?p.values.map((size,i)=>({id:`node:${i}`,label:`Hole ${String.fromCharCode(65+i)}`,detail:`${size} free units`})):p.phase===1?nodes(['VA 9 = page 2 + offset 1','page 0 → frame 2','page 1 → frame 3','page 2 → frame 7']):nodes(['base=100','limit=8',`offset ${p.cursor===0?6:9}`]);v.actions=p.phase===1?[13,29,9].map(n=>action(`address:${n}`,`Physical ${n}`)):p.phase===2?[action('address:106','Physical 106'),action('address:109','Physical 109'),action('fault','Protection fault')]:[];v.stats=['Paging: fixed-size pages / frames','Segmentation: variable-size regions'];break;
  case 'deadlock':v.nodes=['A','B','R1','R2'].map(n=>({id:`node:${n}`,label:n,detail:p.links[n]?`holds ${p.links[n]}`:''}));v.edges=Object.entries(p.links);v.prompt=['A holds R1 and waits R2. B holds R2 and waits R1. Break the circular wait by rolling one process back.','B released R2. Grant it to A so A can finish and release both resources.','Prevent recurrence: A then B must acquire R1 before R2. Select each resource in order.'][p.phase];v.actions=p.phase===0?[action('rollback:B','Roll back B'),action('wait','Let both wait')]:p.phase===1?[action('grant:A:R2','Grant R2 to A'),action('grant:B:R1','Grant R1 to B')]:[];v.stats=['Coffman: mutual exclusion · hold and wait','No preemption · circular wait'];break;
  case 'threads':v.nodes=['A','B'].map(n=>({id:`node:${n}`,label:`Thread ${n}`,detail:p.selected===n?'LOCK OWNER':'ready'}));v.prompt=p.phase===0?'Two threads increment one shared counter. Perform A lock → read → write → unlock, then B. A mutex prevents lost updates.':'Counting semaphore starts with 2 permits. Let A enter, B enter, block C, then release A.';v.actions=p.phase===0?['A','B'].flatMap(n=>['lock','read','write','unlock'].map(op=>action(`${op}:${n}`,`${n} ${op}`))):[action('enter:A','A acquire'),action('enter:B','B acquire'),action('enter:C','C acquire'),action('release:A','A release')];v.stats=[`Shared counter: ${p.memory.counter}`,p.phase===0?`Mutex owner: ${p.selected??'none'}`:`Available permits: ${p.memory.permits}`,'Without a lock: A reads 0, B reads 0, both write 1 → one update lost'];break;
  case 'virtual':{const policy=p.phase===0?'fifo':'lru',step=pageTrace(policy)[p.cursor];v.nodes=p.values.map(n=>({id:`node:${n}`,label:`Page ${n}`,detail:'resident'}));v.prompt=`${policy.toUpperCase()} · reference ${PAGE_REFS.join(', ')} · next ${step?.page??'complete'}. On a hit, acknowledge it. On a full-frame fault, select the victim page.`;v.actions=[action('load','Load into free frame'),action('hit','Page hit')];v.stats=[`References processed ${p.cursor} / ${PAGE_REFS.length}`,`Page faults: ${p.memory.faults??0}`];break;}
  case 'files':v.nodes=nodes(p.phase<2?['/','/home',p.links.report,p.links.logs??'(no /logs)']:p.phase===2?[`owner: ${String(p.memory.permissions)[0]}`,`group: ${String(p.memory.permissions)[1]??0}`,`others: ${String(p.memory.permissions)[2]??0}`]:['logical 0 → 7','logical 1 → 12','logical 2 → 3']);v.prompt=['Create directory /logs at the root.','Move /home/report into /logs.','Grant report’s owner read + write (6), leaving group and others with no permissions (0).','Indexed allocation [7,12,3]: retrieve logical block 2.'][p.phase];v.actions=p.phase===0?[action('mkdir:/logs','mkdir /logs'),action('mkdir:logs','mkdir /home/logs')]:p.phase===1?[action('move:/logs/report','move report → /logs/report'),action('delete','delete report')]:p.phase===2?[action('chmod:600','chmod 600'),action('chmod:777','chmod 777')]:[action('block:3','Read data block 3'),action('block:2','Read data block 2')];v.stats=['r = 4 · w = 2 · x = 1','Directories need execute permission for traversal'];break;
 }
 if(p.cleared)v.actions=[action('next',p.phase+1===v.stageCount?'Claim mission reward':'Next exercise')];
 if(p.done){v.prompt=getSite(p.id).recap;v.actions=[];}
 return v;
}
export function applyPuzzleAction(original:PuzzleState,command:string):PuzzleState {
 const p=structuredClone(original);if(p.done)return p;
 if(command==='next'){
  if(!p.cleared)return p;if(p.phase+1===PHASE_COUNTS[p.id])return {...p,done:true,feedback:getSite(p.id).recap};
  const next=createPuzzle(p.id,p.phase+1);next.mistakes=p.mistakes;return next;
 }
 if(p.cleared)return p;p.feedback='';
 const node=command.startsWith('node:')?command.slice(5):null,n=Number(node);
 switch(p.id){
  case 'array':{
   if(node===null)break;const expected=p.phase===0?3:p.phase===1?p.cursor:p.phase===2?p.values.indexOf(24):p.phase===3?2:1;
   if(n!==expected){error(p,p.phase===1?`Traversal visits index ${p.cursor} next.`:`This block is at index ${n}, value ${p.values[n]}. ${getSite('array').hint}`);break;}
   if(p.phase===1){p.trace.push(String(n));if(++p.cursor===p.values.length)success(p,'Traversal inspected every element once: O(n).');}
   else {if(p.phase===3)p.values.splice(2,0,18);if(p.phase===4)p.values.splice(1,1);success(p,p.phase===0?'Index 3 holds 31. Direct indexed access is O(1).':p.phase===2?'Found 24 at index 2. A linear search can inspect O(n) elements.':p.phase===3?'Inserted 18. Later values shifted right: O(n) worst case.':'Deleted index 1. Later values shifted left: O(n) worst case.');}break;
  }
  case 'linked':{
   if(command==='verify'){const target=p.phase===1?{A:'B',B:'X',X:'C',C:'NULL'}:{A:'B',B:'C',C:'NULL'};
    if(Object.entries(target).every(([a,b])=>p.links[a]===b))success(p,'Pointers now form a finite chain from head to NULL. The energy bridge is connected.');else error(p,'This chain is broken or cyclic. Trace head to tail and preserve every required node.');break;}
   if(node===null)break;if(p.selected){if(p.selected===node)error(p,'A self-link creates a cycle instead of a path to NULL.');else p.links[p.selected]=node;p.selected=null;}else if(node!=='NULL')p.selected=node;break;
  }
  case 'stack':{
   if(p.phase===0&&command.startsWith('push:')){const value=Number(command.slice(5));if(value!==p.values.length+1){error(p,'Push the next crate in arrival order, starting with 1.');break;}p.values.push(value);if(p.values.length===3)success(p,'Top is crate 3. Last in will be first out.');}
   else if(p.phase===1&&command==='peek')success(p,`Peek reads ${p.values.at(-1)} without changing the stack.`);
   else if(p.phase===2&&command==='push:4')success(p,'Overflow prevented: capacity is 3. Existing crates remain intact.');
   else if(p.phase===3&&node!==null){if(n!==p.values.at(-1)){error(p,'Only the top crate can be popped. LIFO preserves access order.');break;}p.values.pop();if(!p.values.length)success(p,'Popped 3 → 2 → 1. Elevator power restored.');}
   else if(p.phase===4&&command==='pop')success(p,'Underflow prevented: no element exists to remove.');break;
  }
  case 'queue':if(p.phase===0&&command==='enqueue:C'){p.trace.push('C');success(p,'C joined the rear. A remains at the front.');}else if(p.phase===1&&node!==null){if(node!==p.trace[0])error(p,'FIFO dispatches the earliest arrival at the front.');else {p.trace.shift();if(!p.trace.length)success(p,'Dispatched A → B → C. Transport route unlocked.');}}else if(p.phase===2&&command==='dequeue')success(p,'Empty queue: dequeue has no value. Check emptiness before dispatch.');break;
  case 'binary':{const mid=Math.floor((p.low+p.high)/2),value=p.values[mid];if(node!==null){if(n!==mid)error(p,`Inspect middle index ${mid} of the current range.`);else {p.inspected=true;p.cursor++;p.feedback=`Middle value ${value}; target is 42. Which half can contain it?`;}}
   else if(!p.inspected)error(p,'Inspect the highlighted middle block before choosing a half.');else if(command==='found'&&value===42)success(p,`Core found at index ${mid} after ${p.cursor} comparisons. Each comparison halved the candidate range.`);
   else if(command==='lower'&&42<value){p.high=mid-1;p.inspected=false;}else if(command==='higher'&&42>value){p.low=mid+1;p.inspected=false;}else error(p,`Compare target 42 with ${value}. Discard only the half that cannot contain 42.`);break;}
  case 'sorting':{if(p.phase===5){if(command==='insertion')success(p,'Insertion sort grows a sorted prefix and is effective on small, nearly sorted inputs. Other algorithms also sort, with different tradeoffs.');else error(p,'The requested strategy inserts each key into an already sorted prefix.');break;}
   const steps=sortingSteps(p.phase),step=steps[p.cursor];if(command!==step.command){error(p,step.text);break;}p.values=[...step.after];p.cursor++;p.feedback=`Nex: ${step.text}`;if(p.cursor===steps.length)success(p,`${SORT_NAMES[p.phase]} produced [${p.values}]. ${p.phase===4?'Balanced quicksort is O(n log n); poor pivots can give O(n²).':p.phase===3?'Merge sort is O(n log n) and uses auxiliary storage.':'Compare the actual operations rather than only the final order.'}`);break;}
  case 'tree':{if(node===null)break;const expected=treeOrder((['inorder','preorder','postorder'] as const)[p.phase])[p.cursor];if(n!==expected){error(p,`In ${['inorder','preorder','postorder'][p.phase]}, the next node is ${expected}. ${getSite('tree').hint}`);break;}p.trace.push(node);if(++p.cursor===7)success(p,`Traversal complete: ${p.trace.join(' → ')}.`);break;}
  case 'graph':{
   if(p.phase===2&&!p.selected){if(command==='bfs'){p.selected='bfs';p.feedback='BFS gives the shortest unweighted path. Walk A → C → F.';}else error(p,'BFS explores edge-distance layers, so it finds a shortest unweighted path.');break;}
   if(node===null)break;const expected=p.phase===0?graphOrder('bfs'):p.phase===1?graphOrder('dfs'):p.phase===2?['A','C','F']:['A','B','E','F'];
   if(node!==expected[p.cursor])error(p,p.phase===3?'Follow only arrow direction: A → B → E → F.':`The next ${p.phase===0?'queue':'stack/path'} visit is ${expected[p.cursor]}. ${getSite('graph').hint}`);else {p.trace.push(node);if(++p.cursor===expected.length)success(p,`Route complete: ${p.trace.join(' → ')}. ${p.phase===2?'Two edges is shortest.':''}`);}break;
  }
  case 'process':{const transitions=[['admit','new','ready'],['dispatch','ready','running'],['io','running','waiting'],['complete-io','waiting','ready'],['dispatch','ready','running'],['exit','running','terminated']],step=transitions[p.cursor];if(command!==step[0]||p.selected!==step[1])error(p,`From ${p.selected}, this mission needs ${step[0]}. I/O completion returns a waiting process to ready, not directly to running.`);else {p.selected=step[2];p.trace.push(step[2]);if(++p.cursor===transitions.length)success(p,'P1 terminated after legal process-state transitions. Station control systems restored.');}break;}
  case 'scheduling':{if(node===null)break;const policy=(['fcfs','sjf','rr','priority'] as const)[p.phase],expected=schedule(policy)[p.cursor];if(node!==expected.job)error(p,`${policy.toUpperCase()} selects ${expected.job} next. ${getSite('scheduling').hint}`);else {p.timeline.push({...expected});p.memory[node]-=expected.end-expected.start;if(++p.cursor===schedule(policy).length)success(p,'CPU allocation complete. Inspect the Gantt chart, waiting times and turnaround times below.');}break;}
  case 'memory':if(p.phase===0){if(command==='node:1'){p.values=[3,1,2];success(p,'Allocated 4 of 5 units in hole B. Free holes of 3, 1, 2 remain: external fragmentation.');}else error(p,'The request needs one contiguous hole of at least 4 units. Several small holes cannot be combined without compaction.');}
   else if(p.phase===1){if(command==='address:29')success(p,'VA 9 → page 2, offset 1 → frame 7 → 7 × 4 + 1 = 29.');else error(p,'Divide virtual address by page size 4. Translate page 2 through the page table, then retain offset 1.');}
   else {const expected=p.cursor===0?'address:106':'fault';if(command===expected){if(++p.cursor===2)success(p,'Offset 6 maps to 106; offset 9 exceeds limit 8 and raises a protection fault.');}else error(p,'Valid offsets are 0 through 7. Add the base only after checking the limit.');}break;
  case 'deadlock':if(p.phase===0){if(command==='rollback:B'){delete p.links.B;success(p,'B rolled back and released R2, breaking the wait cycle.');}else error(p,'Both waiting preserves circular wait. Rolling back one process can release resources for the other.');}else if(p.phase===1){if(command==='grant:A:R2'){p.links={};success(p,'A acquired R2, completed, and released both resources. B can retry safely.');}else error(p,'R1 remains held by A. R2 is available because B rolled back.');}else if(node!==null){const expected=['R1','R2','R1','R2'][p.cursor];if(node!==expected)error(p,'Both processes must acquire resources in the same global order: R1 then R2.');else {p.trace.push(node);if(++p.cursor===4)success(p,'A and B follow one resource order. Circular wait is prevented. EMP unlocked.');}}break;
  case 'threads':{const sequence=p.phase===0?['lock:A','read:A','write:A','unlock:A','lock:B','read:B','write:B','unlock:B']:['enter:A','enter:B','enter:C','release:A'];if(command!==sequence[p.cursor]){error(p,'The critical section requires exclusive ownership. Follow lock → read → write → unlock before another thread enters.');break;}
   if(command.startsWith('lock:'))p.selected=command.slice(5);if(command.startsWith('read:'))p.memory.read=p.memory.counter;if(command.startsWith('write:'))p.memory.counter=p.memory.read+1;if(command.startsWith('unlock:'))p.selected=null;
   if(command.startsWith('enter:')){if(p.memory.permits>0)p.memory.permits--;else p.feedback='C blocks: no permits available. It must wait for a release.';}if(command.startsWith('release:'))p.memory.permits++;
   if(++p.cursor===sequence.length)success(p,p.phase===0?'Shared counter is 2: no lost update.':'Two robots entered; C blocked at 0 permits. A released one permit for a waiting thread.');break;}
  case 'virtual':{const step=pageTrace(p.phase===0?'fifo':'lru')[p.cursor],expected=!step.fault?'hit':step.victim===null?'load':`node:${step.victim}`;
   if(command!==expected)error(p,step.fault?step.victim===null?'An unused frame is available. Load without eviction.':`Evict page ${step.victim}. ${getSite('virtual').hint}`:'This page is already resident: acknowledge the hit, do not reload.');else {p.values=[...step.frames];if(step.fault)p.memory.faults=(p.memory.faults??0)+1;if(++p.cursor===PAGE_REFS.length)success(p,`${p.phase===0?'FIFO':'LRU'} completed with ${p.memory.faults} page faults. Hits update LRU recency only.`);}break;}
  case 'files':{const expected=['mkdir:/logs','move:/logs/report','chmod:600','block:3'][p.phase];if(command===expected){if(p.phase===0)p.links.logs='/logs';if(p.phase===1)p.links.report='/logs/report';if(p.phase===2)p.memory.permissions=600;if(p.phase===3)p.memory.readBlock=3;p.trace.push(command);success(p,['Directory /logs created under root.','Moved report while preserving its contents.','Owner permissions 6 = read 4 + write 2; group and others 0.','Logical block 2 maps to physical data block 3 via the index.'][p.phase]);}else error(p,getSite('files').hint);break;}
 }
 return p;
}
