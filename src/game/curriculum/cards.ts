import {restoreRevision,type Revision} from './retrieval';
import {checkAnswer,type Entry,type compileCurriculum} from './schema';
import {canVisit,type Visit} from './visit';

export interface Card {
  readonly id:string;
  readonly version:number;
  readonly landmark:string;
  readonly at:number;
  readonly item:string;
  readonly choice:number;
  readonly review?:Revision;
}
export type Cards=ReadonlyMap<string,Card>;
type Catalog=ReturnType<typeof compileCurriculum>;
type StoragePort=Pick<Storage,'getItem'|'setItem'>;
const KEY='codeverse-concept-cards-v1';
export function missing(entry:Entry,cards:Cards) {
  return entry.node.prerequisites.filter(id=>!cards.has(id));
}

export function collect(cards:Cards,entry:Entry,visit:Visit,online:boolean,item:string,choice:number,now:number) {
  const {node,pack}=entry;
  if(cards.has(node.id))throw new Error('Card already collected.');
  if(missing(entry,cards).length)throw new Error('Collect the prerequisite cards first.');
  if(!canVisit(visit,online,entry))throw new Error('Return to '+entry.landmark.name+' in solo Learning World.');
  if(!validTime(now))throw new Error('Check the device clock.');
  const result=checkAnswer(node,item,choice);
  if(!result.correct)return {result,cards};
  const card:Card={id:node.id,version:pack.version,landmark:node.landmark,at:now,item,choice};
  return {result,cards:new Map(cards).set(node.id,card)};
}

function validTime(t:unknown):t is number {
  return typeof t==='number'&&Number.isSafeInteger(t)&&t>0&&t<=8.64e15-86_400_000;
}

// Rebuild only the prerequisite-closed subset whose recorded answers and
// physical bindings still match this catalog. Never trust a saved unlock flag.
export function restore(raw:string|null,catalog:Catalog) {
  const cards=new Map<string,Card>();
  if(raw===null)return {cards,discarded:0,repaired:0};
  const data=JSON.parse(raw);
  if(data?.format!==1||!Array.isArray(data.cards)||data.cards.length>16384)throw new Error('Unreadable notebook.');
  let repaired=0;
  const byId=new Map<string,Card>();
  for(const c of data.cards) {
    if(typeof c?.id!=='string'||byId.has(c.id))continue;
    byId.set(c.id,c);
  }
  for(const e of catalog.ordered) {
    const c=byId.get(e.node.id);
    if(!c||c.version!==e.pack.version||c.landmark!==e.node.landmark||!validTime(c.at)||
      missing(e,cards).length||!e.node.items.some(i=>i.id===c.item&&i.answer===c.choice))continue;
    const {id,version,landmark,at,item,choice}=c;
    const card={id,version,landmark,at,item,choice};
    const review=restoreRevision(e,card,c.review);
    if(c.review!==undefined&&!review)repaired++;
    cards.set(id,review?{...card,review}:card);
  }
  return {cards,discarded:data.cards.length-cards.size,repaired};
}

export function openNotebook(catalog:Catalog,storage:()=>StoragePort) {
  let raw:string|null=null,cards:Cards=new Map(),notice='',writable=true;
  const localOnly='Cards are temporary in this tab. Check storage or reload the latest save.';
  try {
    raw=storage().getItem(KEY);
    const restored=restore(raw,catalog);
    cards=restored.cards;
    if(restored.repaired)notice='Invalid review dates were reset to one day after collection.';
    if(restored.discarded)notice='Some saved cards no longer match this course. Revisit their landmarks.';
  } catch {
    writable=false;
    notice=localOnly;
  }
  function save(next:Cards) {
    cards=next;
    if(writable)try {
      const port=storage();
      if(port.getItem(KEY)!==raw)throw new Error('Save changed in another tab.');
      const value=JSON.stringify({format:1,cards:[...cards.values()]});
      port.setItem(KEY,value);
      raw=value;
    } catch {
      writable=false;
      notice=localOnly;
    }
    return {cards,notice};
  }
  return {get current(){return {cards,notice};},save};
}
