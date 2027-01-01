import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {openDatabase,type Database} from '../server/db';
import {profile,register} from '../server/auth';
import {Social} from '../server/social';
import {RoomSimulation} from '../server/simulation';
import {damagePlayer} from '../src/game/combat/engine';
import {allowance,choosePair} from '../server/learning/rescue';
import {rescuePairs,rescueCatalog} from '../server/learning/rescue-catalog';
import {RESCUE_SECONDS,type RescueView} from '../src/game/learning/rescue';
import {guidedRescue,offer} from '../src/game/curriculum/retrieval';
import {restore,type Card} from '../src/game/curriculum/cards';
import {curriculum} from '../src/game/curriculum';

const start=Date.UTC(2027,0,1),day=86_400_000;
test('server packs bind every DBMS landmark to a separate explanation and transfer',()=>{
  assert.equal(rescuePairs.size,10);
  const expected=['PilotRoute','Train ID and seat number','Product(product, productName)','6','3',
    '4, 7, 9','Neither change','No, it may see 8 or wait.','Redo the edit','Customers.active = TRUE'];
  assert.deepEqual([...rescuePairs.values()].map(x=>x.apply.choices[x.apply.answer]),expected);
  for(const pair of rescuePairs.values()){
    assert.notEqual(pair.teach.prompt,pair.apply.prompt);
    assert.ok(!pair.entry.node.items.some(q=>q.prompt===pair.apply.prompt));
  }
  const {teach,apply}=rescuePairs.get('dbms.keys')!;
  assert.throws(()=>rescueCatalog([{'dbms.unknown':{teach,apply}}]),/binding/);
  assert.throws(()=>rescueCatalog([{'dbms.keys':{teach,apply:teach}}]),/distinct/);
  assert.throws(()=>rescueCatalog([{'dbms.keys':{teach,apply:{...apply,answer:-1}}}]),/answer/);
});

test('recent offers constrain both roles, cooldown boundaries, diminishing returns and repeat topics',()=>{
  const ids=['a','b'],history=[{user_id:'a',concept:'dbms.er',created_at:new Date(start)}];
  assert.equal(allowance([],ids,start),20);
  assert.equal(allowance(history,ids,start+119999),0);
  assert.equal(allowance(history,ids.reverse(),start+120000),10);
  assert.equal(allowance([...history,...history],ids,start+120000),5);
  assert.equal(allowance([...history,...history,...history],ids,start+120000),0);
  assert.equal(allowance(history,ids,start+3600000),20);
  assert.equal(choosePair(history,['dbms.er','dbms.acid'],'dbms')?.entry.node.id,'dbms.acid');
  assert.equal(choosePair([...rescuePairs.keys()].map(concept=>({...history[0],concept})),[],'dbms'),undefined);
});

test('transfer updates only due collected cards, persists as guided and never creates a card',()=>{
  const entry=curriculum.get('dbms.er')!,q=entry.node.items[0];
  const card:Card={id:entry.node.id,version:1,at:start,landmark:entry.node.landmark,item:q.id,choice:q.answer};
  const cards=new Map([[card.id,card]]);
  assert.equal(guidedRescue(new Map(),entry,start+day).size,0);
  assert.equal(guidedRescue(cards,entry,start+day-1),cards);
  const next=guidedRescue(cards,entry,start+day);
  assert.equal(offer(entry,next.get(card.id)!).revision.due,start+2*day);
  assert.equal(next.get(card.id)?.review?.outcome,'rescue');
  assert.deepEqual(restore(JSON.stringify({format:1,cards:[...next.values()]}),curriculum).cards,next);
  assert.equal(guidedRescue(next,entry,start+day),next);
});

async function until(predicate:()=>boolean) {
  for(let i=0;i<400&&!predicate();i++)await new Promise(r=>setTimeout(r,5));
  assert.ok(predicate(),'expected authoritative rescue transition');
}

test('authoritative rescue lifecycle with persistent PostgreSQL evidence',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'codeverse-rescue-'));
 let db=await openDatabase(undefined,dir),now=start;
 try{
  const people=await Promise.all(['Teacher','Learner','Observer'].map(async name=>
    (await register(db,'Rescue'+name,'A-rescue-study-password!')).profile));
  const [a,b,c]=people.map(p=>p.id);
  async function setup(database:Database=db) {
    now+=day+1;
    const room=new RoomSimulation({id:randomUUID(),name:'Recovery team',owner:a,world:'dbms',topic:'sql',mode:'coop',
      privacy:'public',capacity:3,count:3,status:'waiting'},database,new Social(database,()=>true),()=>{});
    const views=new Map<string,RescueView|null>();
    room.teachBack.now=()=>now;
    room.teachBack.send=(id,view)=>views.set(id,view);
    for(const person of people)await room.add(person);
    room.encounter.enemies.length=0;
    const actor=room.player(a),patient=room.player(b);
    const knock=()=>{patient.combat.player.invulnerableUntil=0;damagePlayer(patient.combat,1000);};
    const tick=(n=55)=>{for(let i=0;i<n;i++)room.tick();};
    const revive=()=>room.action(a,'revive',{target:b});
    async function begin(){
      knock();await revive();await until(()=>views.get(a)?.phase==='teach');
      const view=views.get(a)!;
      const pair=rescuePairs.get(view.concept)!;
      const answer=(who:string,stage:'teach'|'apply',choice=pair[stage].answer)=>
        room.action(who,'rescueAnswer',{id:view.id,stage,choice,bonus:999,correct:true});
      return {view,pair,answer};
    }
    return {room,views,actor,patient,knock,tick,revive,begin};
  }
  await t.test('two distinct roles, no observer disclosure or client rewards, normal timer before bonus',async()=>{
    const {room,begin,patient,views,tick}=await setup();
    await room.action(b,'rescueTopics',{ids:['dbms.joins']});
    await assert.rejects(room.action(b,'rescueTopics',{ids:['dbms.unknown']}),/registered/);
    const {view,answer,pair}=await begin();
    assert.equal(view.concept,'dbms.joins');
    assert.equal(views.has(c),false);
    assert.equal(views.get(b)?.prompt,undefined);
    assert.equal('answer' in view,false);
    await assert.rejects(answer(b,'teach'),/own rescue/);
    await assert.rejects(answer(c,'teach'),/own rescue/);
    await assert.rejects(answer(a,'teach',-1),/listed/);
    await answer(a,'teach');
    assert.equal(views.get(b)?.rule,pair.teach.choices[pair.teach.answer]);
    assert.equal(views.get(b)?.prompt,pair.apply.prompt);
    await assert.rejects(answer(a,'teach'),/own rescue/);
    await answer(b,'apply');
    assert.equal(patient.combat.player.status,'knocked');
    tick();
    await until(()=>views.get(b)?.phase==='done');
    assert.equal(patient.combat.player.health,80);
    assert.equal(views.get(b)?.bonus,20);
    await assert.rejects(answer(b,'apply'),/ended/);
    assert.equal((await profile(db,b)).xp,0);
  });
  await t.test('restart retains the cooldown and guided evidence with a one-day review, zero independent credit',async()=>{
    await db.close();db=await openDatabase(undefined,dir);
    const row=(await db.query('SELECT * FROM lab_mastery WHERE user_id=$1 AND concept=$2',[b,'dbms.joins'])).rows[0];
    assert.equal(row.independent,0);
    assert.equal(row.interval_days,1);
    assert.equal(new Date(row.due as Date).getTime(),now+day);
    const before=now;
    const {knock,revive,tick,patient,views}=await setup();
    now=before+1000;
    knock();await revive();tick();
    await until(()=>views.has(a));
    assert.equal(views.get(a),null);
    assert.equal(patient.combat.player.health,60);
    now=before;
  });
  for(const step of ['teach','apply'] as const)await t.test('wrong '+step+' explains the answer and keeps 60 HP',async()=>{
    const {begin,views,patient,tick}=await setup();
    const {pair,answer}=await begin();
    tick();
    if(step==='apply')await answer(a,'teach');
    await answer(step==='teach'?a:b,step,(pair[step].answer+1)%3);
    await until(()=>views.get(b)?.phase==='done');
    assert.equal(views.get(b)?.bonus,0);
    assert.ok(views.get(b)?.feedback?.includes(pair[step].explanation));
    assert.equal(views.get(b)?.reviewed,step==='apply');
    assert.equal(patient.combat.player.health,60);
  });
  await t.test('timeout preserves normal recovery and rejects late transfer',async()=>{
    const {begin,views,patient,tick}=await setup();
    const {answer}=await begin();await answer(a,'teach');
    tick(RESCUE_SECONDS*20+2);
    assert.equal(views.get(a),null);
    await assert.rejects(answer(b,'apply'),/ended/);
    assert.equal(patient.combat.player.health,60);
  });
  for(const reason of ['teacher disconnect','learner disconnect','distance','checkpoint','second knock'])await t.test(reason+' cancels bonus and stale messages',async()=>{
    const {room,begin,views,tick,actor,patient,knock}=await setup();
    const {answer}=await begin();await answer(a,'teach');
    if(reason==='teacher disconnect')actor.disconnectedAt=now;
    if(reason==='learner disconnect')patient.disconnectedAt=now;
    if(reason==='distance')actor.body.position=[0,0,12];
    if(reason==='checkpoint')await room.action(b,'recover',{});
    if(reason==='second knock'){tick();knock();}
    tick();
    assert.equal(views.get(b),null);
    assert.equal(patient.combat.player.reviving,false);
    if(reason==='learner disconnect'){
      await assert.rejects(answer(b,'apply'),/Reconnect/);
      patient.disconnectedAt=null;
    }
    await assert.rejects(answer(b,'apply'),/ended/);
  });
  await t.test('database failure during scoring never grants a bonus or rolls back standard recovery',async()=>{
    let fail=false;
    const database:Database={...db,transaction:fn=>fail?Promise.reject(Error('unavailable')):db.transaction(fn)};
    const {begin,views,tick,patient}=await setup(database);
    const {answer}=await begin();tick();fail=true;
    await answer(a,'teach');await answer(b,'apply');
    await until(()=>views.get(b)?.phase==='done');
    assert.equal(patient.combat.player.health,60);
    assert.equal(views.get(b)?.reviewed,false);
    assert.match(views.get(b)?.feedback??'',/unavailable/);
  });
 }finally{await db.close();await rm(dir,{recursive:true,force:true});}
});
