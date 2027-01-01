import type {MissionId} from '../world';

export type Station=Exclude<MissionId,'normalization'>;
export function dispatchStation(id:MissionId,mode:string):Station|null {
  return (mode==='learning'||mode==='practice'||mode==='coop')&&
    (id==='primary'||id==='join'||id==='index')?id:null;
}
export interface Trial {
  choice:string;
  trace:string;
  result:string;
  accepted:boolean;
  destinations:string[];
  reads?:number;
}
export interface Job {
  title:string;
  task:string;
  explanation:string;
  records:{caption:string;columns:string[];rows:string[][]}[];
  trials:Trial[];
  hint:string;
  concept:string;
}

// Different account IDs generate different records. No identifiers are
// displayed, stored in the mission or accepted as seeds in network answers.
export function dispatchSeed(id:string) {
  let h=0;
  for(let i=0;i<id.length;i++)h=(Math.imul(31,h)+id.charCodeAt(i))>>>0;
  return h%64;
}

export function uniqueColumn(rows:readonly (readonly (string|null)[])[],column:number) {
  if(!rows.length)return false;
  const seen=new Set<string>();
  for(const row of rows){
    const value=row[column];
    if(value==null||seen.has(value))return false;
    seen.add(value);
  }
  return true;
}

export function joinRoutes(orders:string[][],routes:string[][]) {
  const output:string[][]=[];
  for(const [order,code] of orders)for(const [route,district] of routes)
    if(route===code)output.push([order,district]);
  return output;
}

export function sameManifest(left:string[][],right:string[][]) {
  const keys=(rows:string[][])=>rows.map(row=>JSON.stringify(row)).sort();
  const expected=keys(left),actual=keys(right);
  return expected.length===actual.length&&expected.every((value,i)=>value===actual[i]);
}

function identity(seed:number):Job {
  const base=101+seed*4,recipient=['Asha','Ira','Dev','Ravi'][seed%4];
  const rows=[
    [recipient,'North',String(base),'V1'],
    ['Kabir','South',String(base+1),null],
    [recipient,'South',String(base+2),'V2']
  ];
  const keys=['name','district','citizen_id','badge'];
  const target=rows[2];
  return {title:'Identify the recipient',concept:'dbms.keys',
    explanation:'Names and districts repeat. A badge may be missing. Enforce uniqueness and NOT NULL on citizen_id so each delivery has one recipient.',
    task:'Parcel 07 belongs to '+recipient+' · ID '+target[2]+'. Find a column that identifies every resident. The dispatch test sends a preview drone to the first match.',
    records:[{caption:'Residents',columns:keys,rows:rows.map(row=>row.map(value=>value??'NULL'))}],
    trials:keys.map((choice,i)=>{
      const matches=rows.filter(r=>r[i]===target[i]),accepted=uniqueColumn(rows,i);
      const first=matches[0];
      const trace=matches.map(m=>'#'+m[2]).join(' + ');
      const result=accepted?'Only the intended recipient matches.':
        matches.length>1?'Misroute to #'+first[2]+'. This key matches '+matches.length+' residents.':
          'One match here, but another resident has no badge. A primary key cannot be NULL.';
      return {choice,trace,result,accepted,destinations:[first[1]!]};
    }),hint:'Check the entire column for missing or repeated values.'};
}

function lookup(seed:number):Job {
  const target=103+seed*4;
  // A small, fully specified cost model. Fixed-size packed data pages and
  // a cold three-level B+ tree with an exact record pointer at the leaf.
  const page=Math.floor((target-1)/8)+1;
  const paths=[
    {choice:'Scan from page 1',pages:Array.from({length:page},(_,i)=>'P'+(i+1))},
    {choice:'B+ tree on citizen_id',pages:['Root','Branch','Leaf','P'+page]},
    {choice:'Read all pages in reverse',pages:Array.from({length:64-page+1},(_,i)=>'P'+(64-i))},
    {choice:'Scan the district index',pages:['District root',...Array.from({length:page},(_,i)=>'P'+(i+1))]}
  ];
  return {title:'Find the archive page',concept:'dbms.indexing',
    explanation:'This tree needs three index reads and one data page. It saves reads for this lookup, but maintaining the tree costs space and extra writes.',
    task:'Find resident #'+target+' within 4 page reads. The archive is cold. IDs 1–512 are packed in order, 8 per page. Compare these four simulated plans.',
    records:[{caption:'Archive map',columns:['Plan','Access'],rows:[
      ['B+ tree','Root → branch → leaf → data'],['District','No ID pointer. Fall back to scan.'],['Budget','4 page reads']]}],
    trials:paths.map(({choice,pages})=>{
      const reads=pages.length,accepted=reads<=4;
      return {choice,accepted,reads,destinations:accepted?['South']:[],
        trace:reads<=4?pages.join(' → '):pages[0]+' → … → P'+page,
        result:reads+' reads · '+(accepted?'within budget. Pickup cleared.':(reads-4)+' over budget. Drone held.')};
    }),hint:'The leaf points to one data page. Count the three index levels too.'};
}

function manifest(seed:number):Job {
  const n=21+seed*4;
  const orders=[[String(n),'R2'],[String(n+1),'R1'],[String(n+2),'R2'],[String(n+3),'R9']];
  const routes=[['R1','North'],['R2','South']];
  const expected=joinRoutes(orders,routes);
  const plans=[
    {choice:'Match every order to its route',rows:expected},
    {choice:'Include unmatched orders',rows:[...expected,[String(n+3),'NULL']]},
    {choice:'Send one order per district',rows:expected.slice(0,2)},
    {choice:'Pair each order with every route',rows:orders.flatMap(([o])=>routes.map(([,d])=>[o,d]))}
  ];
  return {title:'Route the delivery fleet',concept:'dbms.joins',
    explanation:'An inner join returns a row for each matching pair. Both R2 orders survive. A left join from orders would also keep R9 with a missing district.',
    task:'Build the INNER JOIN manifest on route code. Send each routable order exactly once. Leave unmatched orders at the depot.',
    records:[{caption:'Orders',columns:['Parcel','Code'],rows:orders},{caption:'Routes',columns:['Code','District'],rows:routes}],
    trials:plans.map(({choice,rows},i)=>({choice,accepted:sameManifest(expected,rows),
      trace:rows.map(([order,d])=>order+' → '+d).join(' · '),
      destinations:rows.map(r=>r[1]),
      result:['Three parcels dispatched. R9 stays at the depot.','R9 has no destination. Hold it at the depot.',
        'Two parcels use R2. This drops one of them.','Each parcel is duplicated across both routes.'][i]})),
    hint:'Multiple orders can share a route. A missing route produces no match.'};
}

export function dispatchJob(station:Station,user=''):Job {
  const seed=dispatchSeed(user);
  return station==='primary'?identity(seed):station==='index'?lookup(seed):manifest(seed);
}
export function evaluateDispatch(station:Station,answer:unknown,user='') {
  const job=dispatchJob(station,user);
  const trial=typeof answer==='number'&&Number.isInteger(answer)?job.trials[answer]:undefined;
  return {correct:trial?.accepted===true,feedback:trial?.result??'Select a dispatch plan.',
    explanation:job.explanation,evidence:{version:1,concept:job.concept,seed:dispatchSeed(user),action:answer}};
}

// Stable action IDs keep old clients compatible. Rotate their visual positions
// independently so different operators cannot just call out a button number.
export function displayOrder(user:string,station:Station) {
  const start=user?dispatchSeed(user+station)%4:0;
  return [0,1,2,3].map(i=>(i+start)%4);
}
