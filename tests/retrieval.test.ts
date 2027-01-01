import {test} from 'node:test';
import assert from 'node:assert/strict';
import {curriculum} from '../src/game/curriculum';
import {type Card,type Cards,restore} from '../src/game/curriculum/cards';
import {offer,reviewQueue,reviewAction} from '../src/game/curriculum/retrieval';
import {scheduleReview} from '../src/game/learning/review';
import {reviewAfter} from '../server/learning/mastery';

const day=86_400_000,start=Date.UTC(2027,2,13,23,59,59);
const entry=curriculum.get('dbms.er')!;
function receipt(id:string,at=start):Card {
  const {pack,node}=curriculum.get(id)!;
  return {id,at,item:node.items[1].id,choice:node.items[1].answer,landmark:node.landmark,version:pack.version};
}
const card=receipt(entry.node.id),first=offer(entry,card);
const collected:Cards=new Map([[card.id,card]]);
function reload(cards:Cards) {
  return restore(JSON.stringify({format:1,cards:[...cards.values()]}),curriculum);
}

test('Feature 07 receipts schedule a different item after exactly 24 hours without a reset on reload',()=>{
  const saved=reload(collected);
  assert.equal(saved.repaired,0);
  assert.equal(saved.discarded,0);
  const [x]=reviewQueue(curriculum,saved.cards);
  assert.equal(x.revision.due,start+day);
  assert.notEqual(x.question.id,card.item);
  assert.throws(()=>reviewAction(collected,x,x.question.answer,start+day-1),/not due/);
  assert.throws(()=>reviewAction(collected,x,'hint',start+1),/not due/);
  assert.ok(reviewAction(collected,x,x.question.answer,start+day).feedback?.correct);
});

test('one recall per due boundary rotates variants and caps intervals at 30 days',()=>{
  let cards=collected,at=start;
  const items=new Set<string>();
  for(const days of [1,3,7,21,30,30,30]) {
    const [x]=reviewQueue(curriculum,cards);
    assert.equal(x.revision.due,at+days*day);
    assert.notEqual(x.question.id,x.revision.item);
    items.add(x.question.id);
    at=x.revision.due;
    const result=reviewAction(cards,x,x.question.answer,at);
    assert.equal(result.feedback?.review.outcome,'independent');
    assert.equal(result.feedback?.explanation,x.question.explanation);
    cards=reload(result.cards).cards;
    assert.throws(()=>reviewAction(cards,x,x.question.answer,at+31*day),/already changed/);
  }
  assert.equal(items.size,3);
});

test('a saved hint survives leaving, stale UI and reload and resets a correct answer to one day',()=>{
  const advanced=reviewAction(collected,first,first.question.answer,start+day);
  const [x]=reviewQueue(curriculum,advanced.cards);
  const hinted=reviewAction(advanced.cards,x,'hint',x.revision.due);
  assert.equal(hinted.feedback,null);
  const {cards}=reload(hinted.cards);
  assert.equal(reviewQueue(curriculum,cards)[0].revision.pendingHint,true);
  const guided=reviewAction(cards,x,x.question.answer,x.revision.due);
  assert.equal(guided.feedback?.review.outcome,'guided');
  assert.equal(guided.feedback?.interval,1);
  const [y]=reviewQueue(curriculum,reload(guided.cards).cards);
  assert.equal(y.revision.pendingHint,false);
  assert.equal(reviewAction(guided.cards,y,y.question.answer,y.revision.due).feedback?.interval,3);
});

test('late misses use actual submission time, explain the solution and keep the card',()=>{
  const now=start+150*day;
  const result=reviewAction(collected,first,(first.question.answer+1)%3,now);
  assert.equal(result.feedback?.review.outcome,'missed');
  assert.equal(result.feedback?.solution,first.question.choices[first.question.answer]);
  assert.equal(result.feedback?.review.due,now+day);
  assert.equal(reload(result.cards).cards.size,1);
  assert.equal(collected.get(card.id)?.review,undefined);
  assert.equal(result.cards.get(card.id)?.at,start);
});

test('queue is oldest first with stable ties across a reload',()=>{
  const cards=[receipt('dbms.keys'),receipt('dbms.er'),receipt('dbms.acid',start+15)];
  const map=new Map(cards.reverse().map(c=>[c.id,c]));
  for(const data of [map,reload(map).cards]) {
    const q=reviewQueue(curriculum,data);
    assert.deepEqual(q.map(x=>x.entry.node.id),['dbms.er','dbms.keys','dbms.acid']);
    assert.equal(q.filter(x=>x.revision.due<=start+day).length,2);
  }
  assert.deepEqual(reviewQueue(curriculum,new Map()),[]);
});

test('unknown, out-of-version, invalid and stale review submissions fail closed',()=>{
  assert.throws(()=>reviewAction(new Map(),first,'hint',start+day),/Collect/);
  for(const change of [{version:2},{landmark:'bad'},{id:'other'},{item:'retired'}])
    assert.throws(()=>offer(entry,{...card,...change}),/changed|visit/);
  assert.throws(()=>reviewAction(collected,first,99,start+day),/choice/);
  assert.throws(()=>reviewAction(collected,first,0,NaN),/clock/);
  assert.throws(()=>reviewAction(collected,{...first,question:entry.node.items[0]},0,start+day),/changed/);
});

test('damaged schedules cannot hide cards or fabricate a long interval',()=>{
  const {feedback}=reviewAction(collected,first,first.question.answer,start+day);
  for(const change of [{step:99},{step:-1},{step:.5},{at:start},{item:'absent'},{outcome:'missed'},
                       {due:start+999*day},{pendingHint:'false'},{outcome:'other'}]) {
    const saved=restore(JSON.stringify({format:1,cards:[{...card,review:{...feedback!.review,...change}}]}),curriculum);
    assert.equal(saved.repaired,1);
    assert.deepEqual(saved.cards,collected);
  }
});

test('every DBMS concept supplies a different follow-up variant',()=>{
  for(const e of curriculum.ordered.filter(e=>e.pack.id==='dbms')) {
    const c=receipt(e.node.id);
    const x=offer(e,c);
    const result=reviewAction(new Map([[c.id,c]]),x,x.question.answer,start+day);
    assert.equal(result.feedback?.interval,3);
    assert.notEqual(x.question.id,c.item);
  }
});

test('shared interval calculation preserves account review evidence and rejects invalid dates',()=>{
  const row={variants:[1],review_days:['2027-03-13']};
  assert.equal(reviewAfter(row,2,true,start).interval,1);
  assert.equal(reviewAfter(row,2,true,start+day).interval,3);
  assert.equal(reviewAfter(row,2,false,start+day).interval,1);
  assert.deepEqual(row.variants,[1]);
  assert.equal(reviewAfter(row,2,true,start+day,[3,8]).interval,8);
  assert.equal(scheduleReview(start,900).interval,30);
  assert.throws(()=>scheduleReview(start,0,[]),/Invalid/);
  assert.throws(()=>scheduleReview(8.64e15,1),/Invalid/);
});
