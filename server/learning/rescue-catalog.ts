import {curriculum} from '../../src/game/curriculum';
import {item,type Assessment,type Entry} from '../../src/game/curriculum/schema';
import dbms from './dbms-rescue.json' with {type:'json'};

export interface Pair {entry:Entry;teach:Assessment;apply:Assessment}
// Server-only transfer items keep the answers out of the browser bundle.
export function rescueCatalog(packs:readonly Record<string,unknown>[]) {
  const entries=new Map<string,Pair>();
  for(const pack of packs)for(const [id,raw] of Object.entries(pack)) {
    const entry=curriculum.get(id);
    if(!entry||entries.has(id)||!raw||typeof raw!=='object'||Object.keys(raw).length!==2)
      throw Error('Invalid or duplicate rescue binding '+id);
    const {teach,apply}=raw as Record<string,unknown>;
    const pair={entry,teach:item(teach,id+'.teach'),apply:item(apply,id+'.apply')};
    const items=[...entry.node.items,pair.teach,pair.apply];
    if(new Set(items.map(q=>q.id)).size!==items.length||
       new Set(items.map(q=>q.prompt.toLowerCase())).size!==items.length||
       pair.teach.choices[pair.teach.answer]===pair.apply.choices[pair.apply.answer])
      throw Error('Each rescue needs distinct teaching and transfer items for '+id);
    entries.set(id,pair);
  }
  return entries;
}
export const rescuePairs=rescueCatalog([dbms]);
