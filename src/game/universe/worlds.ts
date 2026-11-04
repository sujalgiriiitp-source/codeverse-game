import {availableColliders,lootForMode,type Collider,type Loot,type V3} from '../world';
export type WorldId='dbms'|'dsa'|'os';
export type TopicId='array'|'linked'|'stack'|'queue'|'binary'|'sorting'|'tree'|'graph'|'process'|'scheduling'|'memory'|'deadlock'|'threads'|'virtual'|'files';
export type Ability='shield'|'logic'|'precision'|'navigation'|'emp';
export interface Site {id:TopicId;world:'dsa'|'os';name:string;position:V3;color:string;topics:string;reward:string;recap:string;hint:string}
export const WORLDS:Record<WorldId,{name:string;subtitle:string;color:string;difficulty:string;rewards:string;enemyNames:string[]}>={
 dbms:{name:'DBMS City',subtitle:'Keys · Joins · Indexes · Normalization',color:'#d7ff7f',difficulty:'Beginner',rewards:'Shield · Logic Pulse · Speed',enemyNames:['Data Sentinel']},
 dsa:{name:'DSA Forest',subtitle:'Arrays · Lists · Stacks · Search · Trees · Graphs',color:'#6effc6',difficulty:'Beginner → Intermediate',rewards:'Precision targeting · Navigation · +2400 XP',enemyNames:['Algorithm Drone','Logic Guardian','Data Corruption Bot']},
 os:{name:'OS Space Station',subtitle:'Processes · CPU · Memory · Deadlocks · Files',color:'#b7a3ff',difficulty:'Intermediate',rewards:'EMP · Speed · +2100 XP',enemyNames:['Rogue Process','Memory Leak','Deadlock Sentinel']},
};
const site=(id:TopicId,world:'dsa'|'os',name:string,x:number,z:number,topics:string,reward:string,recap:string,hint:string,elevation=0):Site=>({id,world,name,position:[x,elevation,z],color:WORLDS[world].color,topics,reward,recap,hint});
export const SITES:Site[]=[
 site('array','dsa','Array Valley',-13,12,'Indexing, traversal, search, insertion, deletion','24 ammunition + 300 XP','Arrays use zero-based indices. Access by index is O(1); traversal and shifting elements for insertion or deletion take O(n).','Count from zero. Inserting shifts the suffix right; deleting shifts it left.'),
 site('linked','dsa','Linked List Bridge',12,12,'Head, tail, next pointers, insertion, deletion','Bridge activated · 300 XP','A singly linked list follows next pointers from head to a tail ending in NULL. Insert or unlink a node by changing pointers; finding its predecessor may take O(n).','Connect head A to B to C to NULL. Preserve the rest of the chain when inserting X.'),
 site('stack','dsa','Stack Tower',-15,-1,'Push, pop, peek, overflow, underflow','Shield ability · 300 XP','A stack is LIFO: push adds to the top, peek reads it, and pop removes it. A bounded stack can overflow; popping an empty stack underflows.','Only the top crate can be removed. Peek does not consume it.'),
 site('queue','dsa','Queue Station',13,-1,'Enqueue, dequeue, front, rear','Med kit · 300 XP','A queue is FIFO. Enqueue adds at the rear, dequeue removes the front, preserving arrival order.','Robot A arrived first. Dispatch the front robot before later arrivals.'),
 site('binary','dsa','Binary Search Forest',-14,-14,'Sorted sequences, midpoints, O(log n)','Precision targeting · 300 XP','Binary search requires sorted input. Comparing the middle element eliminates half the remaining range, giving O(log n) comparisons.','Inspect mid = floor((low + high) / 2); retain only the half that can contain target 42.'),
 site('sorting','dsa','Sorting Arena',13,-14,'Bubble, selection, insertion, merge, quicksort','Logic Pulse · 300 XP','Bubble swaps adjacent inversions; selection places the minimum; insertion grows a sorted prefix; merge combines sorted runs; quicksort partitions around a pivot.','Highlighted blocks show the legal next comparison or partition. Run all five algorithms; use insertion sort for the nearly sorted final case.'),
 site('tree','dsa','Tree Temple',-14,-27,'Root, parent, child, leaf, BST, traversals','Shield battery · 300 XP','In a BST, left keys are smaller and right keys larger. Inorder is left-root-right, preorder root-left-right, postorder left-right-root.','The root is 4, children 2 and 6, and leaves 1, 3, 5, 7. Follow the named traversal.'),
 site('graph','dsa','Graph Maze',0,-17.5,'Vertices, edges, directed graphs, BFS, DFS, shortest path','Navigation assistance · 300 XP','BFS explores by layers and finds shortest paths in unweighted graphs. DFS follows one branch deeply. Directed edges may only be followed in their arrow direction.','Neighbors are considered alphabetically. Use BFS for the fewest edges; DFS follows its stack into one branch.',-3),
 site('process','os','Process Control Room',-13,12,'New, ready, running, waiting, terminated','Med kit · 300 XP','Admission makes a process ready; the dispatcher runs it. I/O blocks it until completion returns it to ready. Exit terminates the process.','A waiting process cannot be dispatched until I/O completes and returns it to ready.'),
 site('scheduling','os','CPU Scheduling Arena',12,12,'FCFS, non-preemptive SJF, RR q=2, priority','Speed charge · 300 XP','Turnaround = completion − arrival; waiting = turnaround − CPU burst for these CPU-only jobs. Round Robin rotates unfinished jobs after a quantum. Lower priority numbers mean higher priority here.','All jobs arrive at t=0. FCFS uses arrival order, SJF the shortest burst, RR uses quantum 2, priority uses smallest priority number.'),
 site('memory','os','Memory Management Lab',-14,-3,'Contiguous allocation, fragmentation, paging, segmentation','Shield battery · 300 XP','External fragmentation leaves separate free holes. Paging translates page + offset via a page table. Segmentation checks offset against limit before adding the base.','Choose a hole at least as large as the request; physical address = frame × page size + offset. Segment offsets must be below limit.'),
 site('deadlock','os','Deadlock Chamber',13,-3,'Mutual exclusion, hold-and-wait, no preemption, circular wait','EMP unlocked · 300 XP','Deadlock requires all four Coffman conditions. Ordered resource acquisition breaks circular wait; rolling back a process can release its resources.','A holds R1 and waits for R2; B holds R2 and waits for R1. Roll back one process, then acquire resources in the same order.'),
 site('threads','os','Thread Synchronization Lab',-14,-18,'Race conditions, critical sections, mutex, semaphore','Revive Token · 300 XP','A read-modify-write without synchronization can lose an update. A mutex permits one owner in a critical section; counting semaphores track available permits.','Complete lock → read → write → unlock for A, then B. Do not let a second thread enter while the lock is owned.'),
 site('virtual','os','Virtual Memory Portal',13,-18,'Page hits, page faults, FIFO, LRU','24 ammunition · 300 XP','On a page fault a missing page is loaded. FIFO evicts the oldest loaded page; LRU evicts the least recently used page. Hits refresh LRU recency, not FIFO order.','Three frames, reference string 1,2,3,1,4,2,5. On a fault, choose the victim dictated by the current policy.'),
 site('files','os','File System Vault',0,-28,'Directories, files, allocation, permissions, operations','Navigation assistance · 300 XP','Directories organize names. Indexed allocation maps a file’s logical blocks to data blocks. Permissions govern read, write and execute; directory execute permits traversal.','Create /logs, move report into it, grant its owner read/write, then map logical block 2 with the index table.'),
];
export const sitesFor=(world:WorldId)=>SITES.filter(s=>s.world===world);
export const getSite=(id:TopicId)=>SITES.find(s=>s.id===id)!;
// Map geometry is bounded like DBMS City, keeping movement/navigation reusable.
export const FOREST_OBSTACLES:Collider[]=[
 ...[-24,24].flatMap(x=>[17,6,-7,-21,-30].map((z,i)=>({id:`tree-${x}-${i}`,x,z,w:1.3,d:1.3,h:6}))),
 ...[-5,5].flatMap(x=>[8,-6,-20].map((z,i)=>({id:`temple-${x}-${i}`,x,z,w:1.5,d:2,h:3.2}))),
];
export const STATION_OBSTACLES:Collider[]=[
 ...[-24,24].flatMap(x=>[12,-2,-18,-28].map((z,i)=>({id:`server-${x}-${i}`,x,z,w:1.7,d:3,h:4}))),
 ...[-4,4].flatMap(x=>[5,-10].map((z,i)=>({id:`reactor-${x}-${i}`,x,z,w:1.7,d:2,h:3}))),
];
export const LINK_BARRIER:Collider={id:'linked-bridge-lock',x:12,z:7,w:7,d:.5,h:3};
export const ARRAY_BARRIER:Collider={id:'array-cache-lock',x:-13,z:7,w:7,d:.5,h:3};
export function worldColliders(world:WorldId,solved:string[]=[],combat=false):Collider[]{
 if(world==='dbms')return availableColliders(combat?['primary']:solved as Parameters<typeof availableColliders>[0]);
 return world==='dsa'?[...FOREST_OBSTACLES,...(!solved.includes('linked')?[LINK_BARRIER]:[]),...(!solved.includes('array')?[ARRAY_BARRIER]:[])]:STATION_OBSTACLES;
}
export function worldLoot(world:WorldId,mode:'learning'|'combat'):Loot[]{
 if(world==='dbms')return lootForMode(mode);
 return [
  {id:`${world}-blaster`,kind:'blaster',position:[0,0,15.5]},
  {id:`${world}-revive`,kind:'revive',position:[2,0,15.5]},
  {id:`${world}-ammo`,kind:'ammo',position:[-2,0,15.5]},
  {id:`${world}-health`,kind:'health',position:[-12,0,14]},
  {id:`${world}-shield`,kind:'shield',position:[12,0,14]},
  {id:`${world}-plasma`,kind:'plasma',position:[-22,0,-5]},
  {id:`${world}-boost`,kind:'boost',position:[22,0,-20]},
  {id:`${world}-hint`,kind:'hint',position:[-11,0,-25]},
  {id:`${world}-logic`,kind:'logicBoost',position:[10,0,-25]},
  ...(world==='dsa'?[{id:'dsa-chamber-cache',kind:'hint' as const,position:[-1,-3,-19] as V3}]:[]),
 ].filter(l=>mode==='combat'||!['blaster','plasma','ammo','revive','logicBoost'].includes(l.kind)) as Loot[];
}
/** Ground interaction positions shared by rendering, proximity and acceptance tests. */
export function puzzleNodePosition(site:Site,index:number,count:number):V3 {
 const columns=Math.min(count,5),row=Math.floor(index/5),col=index%5;
 return [site.position[0]+(col-(columns-1)/2)*1.45,site.position[1],site.position[2]-2.6-row*1.8];
}
