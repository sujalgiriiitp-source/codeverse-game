import {BUILDINGS,COMBAT_CHALLENGES} from '../world';
import {SITES} from '../universe/worlds';
import {labConcept} from '../learning/catalog';
import type {Landmark} from './schema';

// Use the front of each building, never its obstructed centre.
function entrance(id:string,name:string):Landmark {
  const building=BUILDINGS.find(b=>b.id===id);
  if(!building)throw new Error('Missing DBMS building '+id);
  return {id,name,world:'dbms',position:[building.x,0,building.z+building.d/2+1.5]};
}
export const landmarks:readonly Landmark[]=[
  ...COMBAT_CHALLENGES.map(c=>({world:'dbms',id:c.id,name:c.title,position:c.position})),
  ...SITES.map(s=>({world:s.world,id:s.id,name:s.name,position:s.position})),
  {world:'dbms',id:'sql-select',name:'Citizen Query Terminal',position:labConcept('sql-select')!.position},
  entrance('archive-east','East Archives'),
  entrance('archive-west','Depot entrance'),
  entrance('cafe','City Café'),
  entrance('data-center','Data Center'),
  entrance('garden-lab','Garden Lab'),
];
