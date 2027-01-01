import {REVIEW_DAYS} from '../learning/protocol';

export interface Landmark {
  readonly id:string;
  readonly name:string;
  readonly world:string;
  readonly position:readonly [number,number,number];
}
export interface Assessment {
  readonly id:string;
  readonly prompt:string;
  readonly choices:readonly string[];
  readonly answer:number;
  readonly hint:string;
  readonly explanation:string;
}
export interface Concept {
  readonly id:string;
  readonly title:string;
  readonly landmark:string;
  readonly difficulty:'foundation'|'intermediate'|'advanced';
  readonly prerequisites:readonly string[];
  readonly objectives:readonly string[];
  readonly lesson:string;
  readonly example:string;
  readonly misconception:string;
  readonly review:'independent-v1';
  readonly items:readonly Assessment[];
}
export interface ConceptPack {
  readonly schemaVersion:1;
  readonly version:number;
  readonly id:string;
  readonly subject:string;
  readonly world:string;
  readonly concepts:readonly Concept[];
}
export interface Entry {
  readonly node:Concept;
  readonly pack:ConceptPack;
  readonly landmark:Landmark;
  readonly intervals:typeof REVIEW_DAYS;
}
export class CurriculumError extends Error {
  constructor(readonly path:string,reason:string) {
    super(path+' — '+reason);
    this.name='CurriculumError';
  }
}

function check(ok:unknown,path:string,reason:string):asserts ok {
  if(!ok)throw new CurriculumError(path,reason);
}
function record(input:unknown,path:string,fields:string) {
  check(input&&typeof input==='object'&&!Array.isArray(input)&&Object.getPrototypeOf(input)===Object.prototype,path,'expected a JSON object');
  const keys=fields.split(' ');
  for(const key of Object.keys(input))check(keys.includes(key),path+'.'+key,'unknown field');
  for(const key of keys)check(Object.hasOwn(input,key),path+'.'+key,'required field missing');
  return input as Record<string,unknown>;
}
function string(input:unknown,path:string,max=600) {
  check(typeof input==='string'&&input.length>0&&input.length<=max&&input.trim()===input&&!/[\x00-\x1f]/.test(input),path,'expected trimmed text of 1–'+max+' characters');
  return input;
}
function id(input:unknown,path:string,qualified=false) {
  const value=string(input,path,qualified?97:48);
  const part='[a-z][a-z0-9]*(?:-[a-z0-9]+)*';
  check(new RegExp('^'+part+(qualified?'\\.'+part:'')+'$').test(value)&&value.split('.').every(s=>s.length<=48),
    path,qualified?'expected pack.concept in lowercase kebab-case':'expected lowercase kebab-case id');
  return value;
}
function array<T>(input:unknown,path:string,min:number,max:number,parse:(v:unknown,p:string)=>T):readonly T[] {
  check(Array.isArray(input)&&input.length>=min&&input.length<=max,path,'expected '+min+'–'+max+' entries');
  return Object.freeze(Array.from(input,(v,i)=>parse(v,path+'['+i+']')));
}
function distinct(values:readonly string[],path:string) {
  const seen=new Set<string>();
  values.forEach((value,i)=>{
    const key=value.normalize('NFKC').toLowerCase().replace(/\s+/g,' ');
    check(!seen.has(key),path+'['+i+']','duplicate value '+value);
    seen.add(key);
  });
}
export function item(input:unknown,path:string):Assessment {
  const v=record(input,path,'id prompt choices answer hint explanation');
  const choices=array(v.choices,path+'.choices',3,5,(t,p)=>string(t,p,240));
  distinct(choices,path+'.choices');
  check(typeof v.answer==='number'&&Number.isInteger(v.answer)&&v.answer>=0&&v.answer<choices.length,
    path+'.answer','expected a zero-based choice index in range');
  const explanation=string(v.explanation,path+'.explanation');
  check(explanation.length>=20&&!choices.includes(explanation),path+'.explanation','explain why the answer follows');
  return Object.freeze({id:id(v.id,path+'.id'),prompt:string(v.prompt,path+'.prompt'),choices,answer:v.answer,
    hint:string(v.hint,path+'.hint',240),explanation});
}
function concept(input:unknown,path:string,pack:string):Concept {
  const v=record(input,path,'id title landmark difficulty prerequisites objectives lesson example misconception review items');
  const key=id(v.id,path+'.id',true);
  check(key.startsWith(pack+'.'),path+'.id','expected namespace '+pack+'.');
  check(v.difficulty==='foundation'||v.difficulty==='intermediate'||v.difficulty==='advanced',
    path+'.difficulty','expected foundation, intermediate or advanced');
  check(v.review==='independent-v1',path+'.review','unknown review policy, expected independent-v1');
  const prerequisites=array(v.prerequisites,path+'.prerequisites',0,24,(t,p)=>id(t,p,true));
  distinct(prerequisites,path+'.prerequisites');
  const objectives=array(v.objectives,path+'.objectives',1,6,(t,p)=>string(t,p,240));
  distinct(objectives,path+'.objectives');
  const items=array(v.items,path+'.items',3,32,item);
  distinct(items.map(i=>i.id),path+'.items');
  distinct(items.map(i=>i.prompt),path+'.items');
  return Object.freeze({id:key,title:string(v.title,path+'.title',96),landmark:id(v.landmark,path+'.landmark'),
    difficulty:v.difficulty,prerequisites,objectives,lesson:string(v.lesson,path+'.lesson'),
    example:string(v.example,path+'.example'),misconception:string(v.misconception,path+'.misconception'),
    review:v.review,items});
}
function pack(input:unknown,path:string):ConceptPack {
  const v=record(input,path,'schemaVersion version id subject world concepts');
  check(v.schemaVersion===1,path+'.schemaVersion','unsupported schema, expected 1');
  check(typeof v.version==='number'&&Number.isSafeInteger(v.version)&&v.version>=1,path+'.version','expected a positive content revision');
  const key=id(v.id,path+'.id');
  const concepts=array(v.concepts,path+'.concepts',1,256,(n,p)=>concept(n,p,key));
  distinct(concepts.map(n=>n.id),path+'.concepts');
  return Object.freeze({schemaVersion:1,version:v.version,id:key,subject:string(v.subject,path+'.subject',96),
    world:id(v.world,path+'.world'),concepts});
}

/** Compile the entire catalog atomically. References can point to a later pack.
 * Prerequisites are ordered before dependants. No input object is retained. */
export function compileCurriculum(source:unknown,anchors:readonly Landmark[]) {
  const packs=array(source,'packs',1,64,pack);
  distinct(packs.map(p=>p.id),'packs');
  const locations=new Map<string,Landmark>();
  const worlds=new Set<string>();
  for(const [i,a] of anchors.entries()) {
    const path='landmarks['+i+']';
    check(a&&typeof a==='object',path,'missing landmark');
    const key=id(a.world,path+'.world')+'.'+id(a.id,path+'.id');
    check(!locations.has(key),path,'duplicate landmark '+key);
    check(Array.isArray(a.position)&&a.position.length===3&&Array.from(a.position).every(Number.isFinite),path+'.position','expected three finite coordinates');
    locations.set(key,Object.freeze({id:a.id,name:string(a.name,path+'.name',96),world:a.world,
      position:Object.freeze([...a.position] as [number,number,number])}));
    worlds.add(a.world);
  }
  const entries=new Map<string,Entry>(),paths=new Map<string,string>();
  packs.forEach((p,i)=>{
    check(worlds.has(p.world),'packs['+i+'].world','unregistered world '+p.world);
    p.concepts.forEach((node,j)=>{
      const path='packs['+i+'].concepts['+j+'] ('+node.id+')';
      const landmark=locations.get(p.world+'.'+node.landmark);
      check(landmark,path+'.landmark','unknown landmark '+node.landmark+' in '+p.world);
      entries.set(node.id,Object.freeze({node,landmark,pack:p,intervals:REVIEW_DAYS}));
      paths.set(node.id,path);
    });
  });
  // Iterative DFS avoids stack overflow on a long cross-subject dependency chain.
  const sorted:Entry[]=[],done=new Set<string>(),active=new Set<string>();
  for(const root of entries.values()){
    if(done.has(root.node.id))continue;
    const stack=[{entry:root,next:0}];
    active.add(root.node.id);
    while(stack.length){
      const frame=stack[stack.length-1],node=frame.entry.node;
      if(frame.next===node.prerequisites.length){
        active.delete(node.id);done.add(node.id);sorted.push(frame.entry);stack.pop();
        continue;
      }
      const path=paths.get(node.id)+'.prerequisites['+frame.next+']';
      const ref=node.prerequisites[frame.next++],target=entries.get(ref);
      check(target,path,'unknown prerequisite '+ref);
      if(active.has(ref))throw new CurriculumError(path,'cycle '+[...active,ref].join(' → '));
      if(!done.has(ref)){active.add(ref);stack.push({entry:target,next:0});}
    }
  }
  return Object.freeze({packs,ordered:Object.freeze(sorted),get:(key:string)=>entries.get(key)});
}

export function checkAnswer(node:Concept,itemId:string,choice:number) {
  const question=node.items.find(q=>q.id===itemId);
  check(question,node.id+'.items','unknown question '+itemId);
  check(Number.isInteger(choice)&&choice>=0&&choice<question.choices.length,node.id+'.choice','invalid choice');
  return {correct:choice===question.answer,solution:question.choices[question.answer],explanation:question.explanation};
}
