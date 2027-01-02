import {missionById,type V3} from '../world';
import {getSite,type WorldId} from '../universe/worlds';
export type LabKind='sql'|'flow'|'binary'|'bfs'|'scheduling'|'paging';
export interface LabConcept {id:string;name:string;category:'Programming'|'DBMS'|'DSA'|'Operating Systems';world:WorldId|'any';position:V3;kind:LabKind;prerequisites:string[];summary:string;reward:string}
export const LAB_CONCEPTS:LabConcept[]=[
 {id:'flow-sum',name:'Energy Pipeline',category:'Programming',world:'any',position:[-3,0,14],kind:'flow',prerequisites:[],summary:'Transform a sequence with a bounded filter/map/reduce pipeline.',reward:'50 XP daily; knowledge beacon'},
 {id:'flow-search',name:'Signal Selection',category:'Programming',world:'any',position:[4,0,14],kind:'flow',prerequisites:['flow-sum'],summary:'Filter, deduplicate and sort data without hardcoded outputs.',reward:'50 XP daily'},
 {id:'sql-select',name:'Citizen Query Terminal',category:'DBMS',world:'dbms',position:[2,0,14],kind:'sql',prerequisites:[],summary:'Inspect real sample rows; select and filter the requested data.',reward:'50 XP daily'},
 {id:'sql-join',name:'JOIN Tower Lab',category:'DBMS',world:'dbms',position:missionById('join').position,kind:'sql',prerequisites:['sql-select'],summary:'Join students to their marks through a real key relationship.',reward:'Logic Pulse equipment + 50 XP daily'},
 {id:'sql-group',name:'Department Aggregator',category:'DBMS',world:'dbms',position:missionById('index').position,kind:'sql',prerequisites:['sql-select'],summary:'Group rows and count members; one result row per department.',reward:'50 XP daily'},
 {id:'binary-search',name:'Binary Search Recovery',category:'DSA',world:'dsa',position:getSite('binary').position,kind:'binary',prerequisites:[],summary:'Choose the midpoint, compare and discard half the sorted range.',reward:'Precision ability + 50 XP daily'},
 {id:'graph-bfs',name:'Graph Core Recovery',category:'DSA',world:'dsa',position:getSite('graph').position,kind:'bfs',prerequisites:[],summary:'Visit actual graph nodes in breadth-first order using a queue.',reward:'50 XP daily'},
 {id:'cpu-scheduling',name:'Scheduling Controller',category:'Operating Systems',world:'os',position:getSite('scheduling').position,kind:'scheduling',prerequisites:[],summary:'Dispatch processes; inspect Gantt, turnaround and waiting times.',reward:'Speed charge + 50 XP daily'},
 {id:'page-replacement',name:'Page Fault Rescue',category:'Operating Systems',world:'os',position:getSite('virtual').position,kind:'paging',prerequisites:[],summary:'Choose the correct FIFO/LRU victim when a page is absent.',reward:'50 XP daily'}
];
export const labConcept=(id:string)=>LAB_CONCEPTS.find(c=>c.id===id);
export const labsIn=(world:WorldId)=>LAB_CONCEPTS.filter(c=>c.world==='any'||c.world===world);

// Visible NEX stations stand beside their exercise anchors. Share the offset
// with cartography while proximity and validation keep the lab anchor.
export function labOffset(world: WorldId, id: string): V3 {
  return [world === 'dbms' && id === 'flow-sum' ? -1.8 : 2.5, 0, 1.8];
}
