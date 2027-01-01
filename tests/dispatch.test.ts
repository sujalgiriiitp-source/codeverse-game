import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dispatchJob,dispatchSeed,dispatchStation,displayOrder,evaluateDispatch,joinRoutes,sameManifest,uniqueColumn} from '../src/game/learning/dispatch';
import {missionById} from '../src/game/world';
import pack from '../src/game/curriculum/packs/dbms.json';

test('dispatch replaces only learning, practice and cooperative city plans',()=>{
  for(const mode of ['learning','practice','coop']){
    assert.equal(dispatchStation('primary',mode),'primary');
    assert.equal(dispatchStation('normalization',mode),null);
  }
  for(const mode of ['combat','championship','arena','adventure',''])assert.equal(dispatchStation('primary',mode),null);
});

test('every case offers one feasible plan, with a stable server action and curriculum concept',()=>{
  const users=Array.from({length:64},(_,i)=>String.fromCharCode(64+i));
  assert.equal(new Set(users.map(dispatchSeed)).size,64);
  for(const user of users)for(const station of ['primary','index','join'] as const){
    const job=dispatchJob(station,user);
    assert.ok(pack.concepts.some(c=>c.id===job.concept));
    const order=displayOrder(user,station);
    assert.deepEqual([...order].sort(),[0,1,2,3]);
    const valid=order.filter(i=>evaluateDispatch(station,i,user).correct);
    assert.deepEqual(valid,[missionById(station).answer]);
    assert.deepEqual(dispatchJob(station,user),job);
    assert.ok(job.trials.every(t=>t.trace&&t.result&&t.choice));
  }
});

test('a collision visibly misroutes to the other resident, and optional badges fail globally',()=>{
  const job=dispatchJob('primary');
  const [name,district,id,badge]=job.trials;
  assert.deepEqual(name.destinations,['North']);
  assert.match(name.trace,/#101 \+ #103/);
  assert.match(name.result,/Misroute to #101/);
  assert.match(district.result,/Misroute to #102/);
  assert.match(badge.result,/NULL/);
  assert.deepEqual(id.destinations,['South']);
  assert.equal(id.trace,'#103');
  assert.ok(!uniqueColumn([],0)&&!uniqueColumn([['1'],[]],0));
  assert.ok(!uniqueColumn([['1'],[null]],0)&&!uniqueColumn([['0'],['0']],0));
  assert.ok(uniqueColumn([['1'],['2']],0));
});

test('page costs include the leaf and the data page and scale with the target',()=>{
  for(let seed=0;seed<64;seed++){
    const job=dispatchJob('index',String.fromCharCode(64+seed));
    const page=Math.ceil((103+seed*4)/8);
    assert.deepEqual(job.trials.map(t=>t.reads),[page,4,65-page,page+1]);
    assert.ok(job.trials.every(t=>t.accepted===(t.reads!<=4)));
    assert.equal(job.trials[1].trace,'Root → Branch → Leaf → P'+page);
  }
});

test('join preserves multiplicity, ignores output order and omits missing matches',()=>{
  const rows=joinRoutes([['A','X'],['B','X'],['C','Z']],[['X','South'],['X','South']]);
  assert.deepEqual(rows,[['A','South'],['A','South'],['B','South'],['B','South']]);
  assert.ok(sameManifest(rows,[...rows].reverse()));
  assert.ok(!sameManifest(rows,rows.slice(1)));
  assert.ok(!sameManifest(rows,[...rows.slice(1),rows[2]]));
  assert.deepEqual(dispatchJob('join').trials[0].destinations,['South','North','South']);
});

test('the server rejects non-integer and forged actions, with no client cost or outcome override',()=>{
  for(const station of ['primary','index','join'] as const)
    for(const payload of [null,'2',{},NaN,0.2,-1,4,Infinity,undefined,{correct:true,reads:0,answer:2},[1]]){
      const result=evaluateDispatch(station,payload,'member');
      assert.equal(result.correct,false);
      assert.match(result.feedback,/Select/);
    }
});
