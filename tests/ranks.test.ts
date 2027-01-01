import {test} from 'node:test';
import assert from 'node:assert/strict';
import {learningRank} from '../server/learning/ranks';
import {LAB_CONCEPTS} from '../src/game/learning/catalog';
const now=Date.UTC(2027,0,5);
const proof={concept:'sql-join',independent:3,variants:[0,1,2],review_days:['2027-01-01','2027-01-03']};

test('a lab is worth at most one rank and due dates never demote a learner',()=>{
  const rank=learningRank([{...proof,due:new Date(now)},proof],now);
  assert.equal(rank.total,LAB_CONCEPTS.length);
  assert.equal(rank.earned,1);
  assert.deepEqual(rank.due,['JOIN Tower Lab']);
  assert.deepEqual(rank.history.map(r=>r.day),['2027-01-03','2027-01-01']);
});

test('local practice, guided transfer and competitive metrics cannot mint a rank',()=>{
  const rank=learningRank([{...proof,concept:'dbms.er'},{...proof,independent:0,xp:90000,kills:100,successes:20}],now);
  assert.equal(rank.earned,0);
  assert.ok(rank.labs.every(l=>!l.earned));
});

test('repeat days, duplicate variants, future dates and malformed evidence fail closed',()=>{
  for(const patch of [
    {variants:[0,1,1]},{variants:[1,null,'3']},{review_days:['2027-01-01','2027-01-01']},
    {review_days:['2027-01-01','2027-01-07']},{review_days:['2027-01-01','2026-02-30']},
    {independent:2},{review_days:null},{variants:null}
  ])assert.equal(learningRank([{...proof,...patch}],now).earned,0);
});

test('history is limited to the ten most recent distinct lab days',()=>{
  const days=Array.from({length:22},(_,i)=>new Date(now-i*86400000).toISOString().slice(0,10));
  const rank=learningRank([{...proof,independent:22,review_days:[...days.reverse(),days[0]]}],now);
  assert.equal(rank.history.length,10);
  assert.equal(rank.history[0].day,'2027-01-05');
  assert.equal(rank.labs.find(l=>l.earned)?.days,22);
});
