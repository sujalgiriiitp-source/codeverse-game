import {test} from 'node:test';
import assert from 'node:assert/strict';
import {curriculum} from '../src/game/curriculum';
import {collect,missing,openNotebook,restore,type Cards} from '../src/game/curriculum/cards';
import {canVisit,CARD_RADIUS,type Visit} from '../src/game/curriculum/visit';
import type {Entry} from '../src/game/curriculum/schema';

const er=curriculum.get('dbms.er')!,keys=curriculum.get('dbms.keys')!;
const time=Date.UTC(2027,0,1,12);
function visit(e:Entry):Visit {
  return {screen:'playing',mode:'learning',world:'dbms',paused:false,panel:null,activePuzzle:null,
    activeChallenge:null,adventureSession:false,position:[...e.landmark.position],solved:['primary'],universe:{} as Visit['universe']};
}
function earn(e:Entry,cards:Cards=new Map()) {
  const item=e.node.items[1];
  return collect(cards,e,visit(e),false,item.id,item.answer,time).cards;
}
function store() {
  return {value:null as string|null,getItem(){return this.value;},setItem(_key:string,v:string){this.value=v;}};
}
const one=earn(er),both=earn(keys,one);

test('visit requires a live peaceful solo expedition in the matching world',()=>{
  const v=visit(er);
  assert.ok(canVisit(v,false,er));
  assert.ok(!canVisit(v,true,er));
  for(const patch of [{screen:'lobby'},{mode:'combat'},{world:'os'},{paused:true},{panel:'hub'},
    {activeChallenge:'index'},{activePuzzle:'stack'},{adventureSession:true}])
    assert.equal(canVisit({...v,...patch} as Visit,false,er),false);
});

test('proximity checks height, radius, finite coordinates and real obstructions',()=>{
  const v=visit(er);
  assert.equal(canVisit({...v,position:[2,0,14+CARD_RADIUS]},false,er),true);
  for(const position of [[2,0,17.01],[2,1,14],[2,NaN,14],[NaN,0,14],[0,0,17]])
    assert.ok(!canVisit({...v,position} as Visit,false,er));
  const data=curriculum.get('dbms.isolation')!;
  assert.ok(!canVisit({...visit(data),position:[23,0,4]},false,data),'through the city fence');
  assert.ok(!canVisit({...visit(keys),solved:[],position:[0,0,2.5]},false,keys));
  assert.ok(canVisit({...visit(keys),position:[0,0,2.5]},false,keys));
});

test('only a correct, in-place, first collection creates a receipt',()=>{
  const v=visit(er),empty=new Map();
  const wrong=collect(empty,er,v,false,'attribute',1,time);
  assert.equal(wrong.cards,empty);
  assert.equal(wrong.result.correct,false);
  assert.throws(()=>collect(empty,er,{...v,position:[0,0,17]},false,'attribute',2,time),/Return/);
  assert.throws(()=>collect(empty,er,v,true,'attribute',2,time),/Return/);
  assert.throws(()=>collect(empty,er,v,false,'attribute',2,NaN),/clock/);
  assert.throws(()=>collect(empty,er,v,false,'other',2,time),/unknown/);
  assert.throws(()=>earn(er,one),/already/);
  assert.equal(one.size,1);
  assert.equal(both.size,2);
});

test('all ten landmarks allow a peaceful collection in graph order',()=>{
  let cards:Cards=new Map();
  assert.throws(()=>earn(keys,cards),/prerequisite/);
  const end=curriculum.get('dbms.optimization')!;
  assert.deepEqual(missing(end,cards),['dbms.aggregation','dbms.indexing']);
  for(const entry of curriculum.ordered) {
    if(entry.pack.id==='dbms')cards=earn(entry,cards);
  }
  assert.equal(cards.size,10);
  assert.deepEqual(missing(end,cards),[]);
});

test('restore validates course version, item, result and dependencies in any save order',()=>{
  const [first,second]=[...both.values()];
  const read=(...cards:unknown[])=>restore(JSON.stringify({format:1,cards}),curriculum);
  assert.deepEqual(read(second,first).cards,both);
  assert.equal(read(second).cards.size,0);
  for(const patch of [{version:0},{id:'missing'},{landmark:'other'},{item:'alien'},{choice:0},{at:-1},{at:'bad'}])
    assert.equal(read({...first,...patch},second).cards.size,0);
  assert.equal(read(first,second,first,null).discarded,2);
  assert.throws(()=>restore('{"format":2,"cards":[]}',curriculum),/Unreadable/);
});

test('writes survive a new notebook and do not overwrite a changed tab',()=>{
  const port=store(),start=openNotebook(curriculum,()=>port);
  assert.equal(start.save(one).notice,'');
  const next=openNotebook(curriculum,()=>port);
  assert.deepEqual(next.current.cards,one);
  next.save(both);
  assert.match(start.save(one).notice,/temporary/);
  assert.deepEqual(openNotebook(curriculum,()=>port).current.cards,both);
});

test('unknown envelopes, denied reads and quota failures preserve the session',()=>{
  const port=store();
  port.value='{';
  const broken=openNotebook(curriculum,()=>port);
  assert.match(broken.save(one).notice,/temporary/);
  assert.equal(port.value,'{');
  const denied=openNotebook(curriculum,()=>{throw new Error('security');});
  assert.equal(denied.save(one).cards.size,1);
  const full=openNotebook(curriculum,()=>({getItem:()=>null,setItem(){throw new Error('quota');}}));
  assert.match(full.save(one).notice,/temporary/);
  assert.equal(full.current.cards,one);
});
