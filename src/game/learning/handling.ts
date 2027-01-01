import type {CombatPlayer,WeaponId} from '../combat/types';
import packs from './handling-packs.json' with {type:'json'};

interface Link {
  concept:string;
  landmark:string;
  name:string;
  ledger:string;
  tool:string;
}
export interface HandlingPack {
  version:number;
  subject:string;
  zone:string;
  links:readonly Link[];
}
type Binding=Link & {subject:string;zone:string;tool:WeaponId};
type Progress=Pick<CombatPlayer,'handling'>;

// Two bits per tool in the owner's existing snapshot. No learning history
// is sent to peers. Old snapshots and every competitive loadout start at 0.
const shift:Record<WeaponId,number>={blaster:0,plasma:2,logic:4};
export function handlingTier(player:Progress,tool:WeaponId) {
  const value=((player.handling??0)>>>shift[tool])&3;
  return value===3?0:value;
}

/** Compile data-only links at load time. A pack can reuse any tool. Rewards
 * never stack, open equipment slots or submit evidence back to the gradebook. */
export function compileHandlingPacks(source:readonly HandlingPack[]) {
  const concepts=new Map<string,Binding>(), landmarks=new Map<string,Binding>();
  const ledger=new Map<string,Binding>(), tools=new Map<WeaponId,Binding[]>();
  const id=(value:string)=>typeof value==='string'&&/^[a-z][a-z0-9-]*$/.test(value);
  for(const pack of source) {
    if(pack?.version!==1 || typeof pack.subject!=='string' || !pack.subject.trim() || !id(pack.zone) ||
      !Array.isArray(pack.links) || !pack.links.length) throw new Error('Invalid handling pack');
    for(const link of pack.links) {
      if(typeof link?.name!=='string' || !link.name.trim() || !id(link.concept) || !id(link.landmark) ||
        typeof link.ledger!=='string' || !/^[a-z][a-z0-9-]*:[a-z][a-z0-9-]*$/.test(link.ledger) ||
        typeof link.tool!=='string' || !Object.hasOwn(shift,link.tool))
        throw new Error('Invalid handling link in '+pack.zone);
      if(concepts.has(link.concept)||landmarks.has(link.landmark)||ledger.has(link.ledger))
        throw new Error('Duplicate handling link in '+pack.zone);
      const binding:Binding={...link,tool:link.tool as WeaponId,subject:pack.subject,zone:pack.zone};
      concepts.set(link.concept,binding);
      landmarks.set(link.landmark,binding);
      ledger.set(link.ledger,binding);
      const list=tools.get(binding.tool)??[];
      list.push(binding);
      tools.set(binding.tool,list);
    }
  }
  function award(player:Progress,binding:Binding|undefined,tier:1|2) {
    if(!binding||tier<=handlingTier(player,binding.tool))return;
    const bits=shift[binding.tool];
    player.handling=((player.handling??0)&~(3<<bits))|(tier<<bits);
  }
  return {
    concept:(key:string)=>concepts.get(key),
    goal(tool:WeaponId,zone:string) {
      const list=tools.get(tool);
      return list?.find(item=>item.zone===zone)??list?.[0];
    },
    restoreSolo(player:Progress,entries:readonly string[]) {
      for(const key of entries)award(player,ledger.get(key),1);
    },
    complete(player:Progress,topic:string) {
      award(player,topic.startsWith('lab:')?concepts.get(topic.slice(4)):landmarks.get(topic),1);
    },
    master(player:Progress,concept:string) { award(player,concepts.get(concept),2); },
  };
}
export const handlingRewards=compileHandlingPacks(packs);
