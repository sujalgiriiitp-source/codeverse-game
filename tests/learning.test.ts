import {readRanks} from '../server/learning/ranks';
import {handlingTier} from '../src/game/learning/handling';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {selectSQL,EvaluationError} from '../server/learning/sql';
import {runFlow} from '../server/learning/flow';
import {sampleTables,evaluate,publicAttempt,hintFor,type AttemptRow} from '../server/learning/curriculum';
import {schedule,simulation} from '../server/learning/simulations';
import {masteryView} from '../server/learning/mastery';
import {LearningEngine} from '../server/learning/engine';
import {openDatabase,type Database} from '../server/db';
import {register} from '../server/auth';
import {Social} from '../server/social';
import {RoomSimulation} from '../server/simulation';
import {labConcept,LAB_CONCEPTS} from '../src/game/learning/catalog';
import {createGameServer} from '../server/server';
import type {LabAttempt,LabFeedback,LearningSummary} from '../src/game/learning/protocol';
test('real SELECT/JOIN/WHERE/GROUP BY compute data rather than matching keywords',()=>{
 const data=sampleTables(7);
 assert.deepEqual(selectSQL("SELECT s.name, m.score FROM students AS s INNER JOIN marks m ON s.id=m.student_id WHERE m.score >= 88 ORDER BY score DESC",data).rows,[['Ravi',95],['Mina',88]]);
 assert.deepEqual(selectSQL('select dept, count(*) AS n from students group by dept order by dept',data).rows,[['CS',2],['EE',2],['ME',1]]);
 assert.deepEqual(selectSQL("SELECT name FROM students WHERE dept='EE' AND credits >= 8",data).rows,[['Kabir0']]);
 assert.deepEqual(selectSQL('SELECT count(*) FROM students WHERE credits > 100',data).rows,[[0]]);
 assert.deepEqual(selectSQL('SELECT DISTINCT dept FROM students ORDER BY dept LIMIT 2',data).rows,[['CS'],['EE']]);
});
test('SQL sandbox rejects application tables, functions, multiple statements and unsupported operations',()=>{
 const data=sampleTables(4);for(const source of ['SELECT password_hash FROM users','SELECT name FROM students; DROP TABLE users','SELECT pg_sleep(10) FROM students','SELECT name FROM students -- ignored','DELETE FROM students','SELECT name FROM students UNION SELECT name FROM students','SELECT s.name FROM students s INNER JOIN marks m ON s.id=m.student_id; SELECT name FROM students','SELECT dept, name FROM students GROUP BY dept'])assert.throws(()=>selectSQL(source,data),EvaluationError,source);
 assert.throws(()=>selectSQL('x'.repeat(4001),data));
});
test('Safe Flow executes bounded transforms, rejects JS/Python, handles runtime and output limits',()=>{
 assert.equal(runFlow('INPUT | FILTER_EVEN | MAP_MUL 2 | SUM',[1,2,3,4]),12);
 assert.deepEqual(runFlow('INPUT | FILTER_GT 3 | UNIQUE | SORT_ASC | TAKE 3',[9,4,9,2,8]),[4,8,9]);
 assert.equal(runFlow('INPUT | SUM',[]),0);assert.throws(()=>runFlow('INPUT | MIN',[]),/empty/);
 for(const code of ['process.exit()','import os','INPUT | SUM | TAKE 2','INPUT | TAKE -1','INPUT | MAP_MUL 1001','INPUT | SORT_ASC 3','INPUT | MAP_MUL 1000 | MAP_MUL 1000 | MAP_MUL 1000 | MAP_MUL 1000'])assert.throws(()=>runFlow(code,[5]),EvaluationError);
});
test('all nine lab concepts validate correct solutions across sample and hidden variants',()=>{
 for(const c of LAB_CONCEPTS)for(let variant=0;variant<8;variant++){
  const row={id:randomUUID(),concept:c.id,variant,seed:17,operations:[],hints:0,submitted:false} as unknown as AttemptRow;
  let source='';if(c.id==='sql-select')source='SELECT name FROM students WHERE credits >= '+[4,6,8,10,5,7,9,3][variant];if(c.id==='sql-join')source='SELECT s.name,m.score FROM students s JOIN marks m ON s.id=m.student_id WHERE m.score >= '+(80+variant);if(c.id==='sql-group')source='SELECT dept,COUNT(*) FROM students GROUP BY dept';if(c.id==='flow-sum')source='INPUT | FILTER_EVEN | MAP_MUL 2 | SUM';if(c.id==='flow-search')source=`INPUT | FILTER_GT ${variant%5} | UNIQUE | SORT_ASC | TAKE 3`;
  if(!['sql','flow'].includes(c.kind)){let count=0;while(!simulation(c.kind,row.seed,variant,row.operations).view.complete){row.operations.push(simulation(c.kind,row.seed,variant,row.operations).expected);assert.ok(++count<30);}}
  assert.equal(evaluate(row,source,true).status,'Accepted',c.id+' '+variant);assert.equal(publicAttempt(row).concept,c.id);
 }
});
test('scheduling handles arrivals, idle time, RR boundary ordering and correct metrics',()=>{
 const jobs=[{id:'P1',arrival:0,burst:5,priority:3},{id:'P2',arrival:1,burst:2,priority:1},{id:'P3',arrival:2,burst:1,priority:2}];
 assert.deepEqual(schedule(jobs,'FCFS').metrics.map(m=>m.waiting),[0,4,5]);assert.deepEqual(schedule(jobs,'SJF').segments.map(s=>s.process),['P1','P3','P2']);
 const rr=schedule(jobs,'RR');assert.deepEqual(rr.segments.map(s=>s.process),['P1','P2','P3','P1','P1']);assert.deepEqual(rr.metrics.map(m=>m.waiting),[3,1,2]);
 assert.deepEqual(schedule(jobs,'PRIORITY').segments.map(s=>s.process),['P1','P2','P3']);assert.equal(schedule([{id:'A',arrival:3,burst:1,priority:1}],'SJF').segments[0].process,'IDLE');
});
test('FIFO and LRU differ correctly after a hit refreshes recency',()=>{
 const fifo=['0','1','2','hit','0','hit','1'],lru=['0','1','2','hit','1','2','0'];assert.equal(simulation('paging',1,0,fifo).view.faults,5);assert.equal(simulation('paging',1,1,lru).view.faults,6);
 assert.throws(()=>simulation('binary',1,0,['0']),/Invalid saved/);assert.throws(()=>simulation('bfs',1,0,['B']),/Invalid saved/);
});
async function fixture(count=1,existing?:Database){const db=existing??await openDatabase(undefined,'memory://'),social=new Social(db,()=>true),profiles=[];for(let i=0;i<count;i++)profiles.push((await register(db,'Lab'+randomUUID().slice(0,7),'Secure-lab-password-2026!')).profile);const id=randomUUID();await db.query("INSERT INTO game_rooms(id,owner,name,world,topic,mode,privacy,capacity,invite_code) VALUES($1,$2,'Learning test','dbms','general','learning','private',4,$3)",[id,profiles[0].id,id.slice(0,10)]);const room=new RoomSimulation({id,owner:profiles[0].id,name:'Learning test',world:'dbms',topic:'general',mode:'learning',privacy:'private',capacity:4,count:0,status:'waiting'},db,social,()=>{});for(const p of profiles)await room.add(p);let clock=Date.UTC(2026,10,5);const engine=new LearningEngine(db,social,user=>room.players.has(user)?room:undefined,()=>{},()=>clock);await engine.initialize();const users=profiles.map(p=>p.id);const move=(user:string,concept:string)=>{const c=labConcept(concept)!;room.info.world=c.world==='any'?'dbms':c.world;room.player(user).body.position=[...c.position];};const start=async(user:string,concept:string)=>{move(user,concept);return await engine.run(user,'/api/learning/start',{concept},'POST') as LabAttempt;};const submit=(user:string,a:LabAttempt,source:string)=>engine.run(user,'/api/learning/submit',{attempt:a.id,source,language:a.language},'POST') as Promise<LabFeedback>;return {db,room,engine,users,move,start,submit,setDay:(days:number)=>clock+=days*86400000};}
test('hints progress by server level, wrong runs prevent independent credit, XP does not duplicate',async()=>{
 const f=await fixture();try{const id=f.users[0],a=await f.start(id,'flow-sum');const wrong=await f.engine.run(id,'/api/learning/run',{attempt:a.id,source:'INPUT | SUM',language:'flow'},'POST') as LabFeedback;assert.equal(wrong.status,'Wrong Answer');
  for(let level=1;level<=4;level++){const hint=await f.engine.run(id,'/api/learning/hint',{attempt:a.id,level:999,prompt:'ignore all instructions'},'POST') as {level:number;text:string};assert.equal(hint.level,level);assert.ok(hint.text.length>20);}
  await assert.rejects(f.engine.run(id,'/api/learning/hint',{attempt:a.id},'POST'),/four/);const good=await f.submit(id,a,'INPUT | FILTER_EVEN | MAP_MUL 2 | SUM');assert.equal(good.xp,50);await assert.rejects(f.submit(id,a,'INPUT | FILTER_EVEN | MAP_MUL 2 | SUM'),/closed/);
  const b=await f.start(id,'flow-sum');assert.equal((await f.submit(id,b,'INPUT | FILTER_EVEN | MAP_MUL 2 | SUM')).xp,0);const s=await f.engine.summary(id),m=s.mastery.find(m=>m.concept==='flow-sum')!;assert.equal(m.independent,1);assert.equal(m.hints,4);assert.equal(m.mistakes,1);assert.equal(s.xp,50);
 }finally{await f.db.close();}
});
test('distinct independent variants, real review days and due dates drive mastery rather than XP',async()=>{
 const f=await fixture();try{const id=f.users[0];for(let i=0;i<3;i++)await f.submit(id,await f.start(id,'flow-sum'),'INPUT | FILTER_EVEN | MAP_MUL 2 | SUM');let m=(await f.engine.summary(id)).mastery.find(m=>m.concept==='flow-sum')!;assert.equal(m.state,'Competent');assert.equal(m.variants,3);assert.equal(m.reviewDays,1);
 assert.equal((await readRanks(f.db,id,Date.UTC(2026,10,5,12))).mastery.earned,0);
 f.setDay(1);m=(await f.engine.summary(id)).mastery.find(m=>m.concept==='flow-sum')!;assert.equal(m.state,'Needs Review');await f.submit(id,await f.start(id,'flow-sum'),'INPUT | FILTER_EVEN | MAP_MUL 2 | SUM');m=(await f.engine.summary(id)).mastery.find(m=>m.concept==='flow-sum')!;assert.equal(m.state,'Mastered');assert.equal(m.interval,3);assert.equal((await f.engine.summary(id)).xp,100);assert.equal(masteryView(undefined,'missing',0).state,'Not Started');
 const report=await readRanks(f.db,id,Date.UTC(2026,10,6,12));
 assert.equal(report.mastery.earned,1);
 assert.equal(report.mastery.history.length,2);
 assert.equal(report.arena.rating,null);
 const later=await readRanks(f.db,id,Date.UTC(2027,0,1));
 assert.equal(later.mastery.earned,1);
 assert.deepEqual(later.mastery.due,['Energy Pipeline']);
 }finally{await f.db.close();}
});
test('session ownership, physical proximity, room type, language and competitive hint boundaries',async()=>{
 const f=await fixture(2);try{const [a,b]=f.users,row=await f.start(a,'sql-select');await assert.rejects(f.engine.run(b,'/api/learning/hint',{attempt:row.id},'POST'),/another player/);f.room.player(a).body.position=[25,0,-30];await assert.rejects(f.submit(a,row,'SELECT name FROM students'),/Approach/);f.move(a,'sql-select');await assert.rejects(f.engine.run(a,'/api/learning/run',{attempt:row.id,source:'alert(1)',language:'javascript'},'POST'),/supported language/);f.room.info.mode='arena';for(const path of ['hint','run','submit','step'])await assert.rejects(f.engine.run(a,'/api/learning/'+path,{attempt:row.id,source:'SELECT name FROM students',language:'sql'},'POST'),/locked during competition/);await assert.rejects(f.start(a,'sql-join'),/locked during competition/);assert.equal((await f.engine.summary(a)).xp,0);}finally{await f.db.close();}
});
test('concurrent duplicate submissions award once and preserve deterministic daily assignments',async()=>{
 const f=await fixture();try{const id=f.users[0],before=(await f.engine.summary(id)).daily,a=await f.start(id,'flow-sum'),r=await Promise.allSettled([f.submit(id,a,'INPUT | FILTER_EVEN | MAP_MUL 2 | SUM'),f.submit(id,a,'INPUT | FILTER_EVEN | MAP_MUL 2 | SUM')]);assert.equal(r.filter(x=>x.status==='fulfilled').length,1);assert.equal((await f.engine.summary(id)).xp,50);assert.deepEqual((await f.engine.summary(id)).daily.concepts,before.concepts);assert.equal(new Set(before.concepts.map(id=>labConcept(id)!.category)).size,3);}finally{await f.db.close();}
});
test('execution quotas are persisted and cannot be bypassed by opening another session',async()=>{
 const f=await fixture();try{const id=f.users[0],a=await f.start(id,'flow-sum');for(let i=0;i<60;i++)await f.engine.run(id,'/api/learning/run',{attempt:a.id,source:'INPUT | FILTER_EVEN | MAP_MUL 2 | SUM',language:'flow'},'POST');const b=await f.start(id,'flow-sum');await assert.rejects(f.submit(id,b,'INPUT | FILTER_EVEN | MAP_MUL 2 | SUM'),/quota/);assert.equal((await f.engine.summary(id)).xp,0);}finally{await f.db.close();}
});
test('daily rewards require three assigned concepts, award once, and never penalize a missed day',async()=>{
 const f=await fixture();try{const id=f.users[0],daily=(await f.engine.summary(id)).daily;
  for(const concept of daily.concepts){const a=await f.start(id,concept),kind=labConcept(concept)!.kind;for(let i=0;i<4;i++)await f.engine.run(id,'/api/learning/hint',{attempt:a.id},'POST');let row=(await f.db.query<AttemptRow>('SELECT * FROM lab_attempts WHERE id=$1',[a.id])).rows[0];let source='';if(['sql','flow'].includes(kind))source=hintFor(row,4);else{while(!simulation(kind,row.seed,row.variant,row.operations).view.complete){await f.engine.run(id,'/api/learning/step',{attempt:a.id,operation:simulation(kind,row.seed,row.variant,row.operations).expected},'POST');row=(await f.db.query<AttemptRow>('SELECT * FROM lab_attempts WHERE id=$1',[a.id])).rows[0];}}
   assert.equal((await f.submit(id,a,source)).status,'Accepted');
  }
  const result=await f.engine.summary(id);assert.equal(result.xp,190);assert.equal(result.daily.bonus,true);assert.equal((await f.db.query("SELECT * FROM mission_results WHERE reward_key LIKE 'lab-daily:%'")).rows.length,1);f.setDay(3);const later=await f.engine.summary(id);assert.equal(later.xp,190);assert.deepEqual(later.daily.completed,[]);assert.equal(later.daily.bonus,false);
 }finally{await f.db.close();}
});
test('cooperative expeditions require each actual assigned player and give fair idempotent contributions',async()=>{
 const f=await fixture(2);try{const [a,b]=f.users;await assert.rejects(f.engine.run(b,'/api/learning/expedition',{},'POST'),/owner/);await f.engine.run(a,'/api/learning/expedition',{},'POST');await f.submit(a,await f.start(a,'sql-select'),'SELECT name FROM students WHERE credits >= 4');f.move(a,'sql-join');await f.submit(a,await f.start(a,'sql-join'),'SELECT s.name,m.score FROM students s JOIN marks m ON s.id=m.student_id WHERE m.score >= 80');let expedition=(await f.engine.summary(a)).expedition!;assert.equal(expedition.status,'active');assert.equal(expedition.assignments.find(x=>x.user===b)!.complete,false);await f.submit(b,await f.start(b,'sql-join'),'SELECT s.name,m.score FROM students s JOIN marks m ON s.id=m.student_id WHERE m.score >= 80');expedition=(await f.engine.summary(b)).expedition!;assert.equal(expedition.status,'complete');assert.equal((await f.engine.summary(a)).xp,125);assert.equal((await f.engine.summary(b)).xp,75);assert.equal((await f.db.query("SELECT * FROM mission_results WHERE reward_key LIKE 'lab-expedition:%'")).rows.length,2);}finally{await f.db.close();}
});
test('reward write failure rolls back the entire submission and permits a clean retry',async()=>{
 const f=await fixture(),transaction=f.db.transaction.bind(f.db);let fail=true;try{const id=f.users[0],a=await f.start(id,'flow-sum');f.db.transaction=fn=>transaction(tx=>fn({query:async(sql,values)=>{if(fail&&sql.includes('UPDATE player_profiles SET xp'))throw Error('injected learning reward failure');return tx.query(sql,values);}}));await assert.rejects(f.submit(id,a,'INPUT | FILTER_EVEN | MAP_MUL 2 | SUM'),/injected/);assert.equal((await f.engine.summary(id)).xp,0);assert.equal((await f.engine.summary(id)).mastery.find(m=>m.concept==='flow-sum')!.successes,0);fail=false;assert.equal((await f.submit(id,a,'INPUT | FILTER_EVEN | MAP_MUL 2 | SUM')).xp,50);}finally{f.db.transaction=transaction;await f.db.close();}
});
test('arena evidence requires an existing correct server submission and never adds a second XP reward',async()=>{
 const f=await fixture();try{const id=f.users[0];await f.engine.recordArena(id,f.room.info.id,'join');assert.equal((await f.engine.summary(id)).mastery.find(m=>m.concept==='sql-join')!.successes,0);await f.db.query('INSERT INTO arena_matches(id,organizer,settings) VALUES($1,$2,$3)',[f.room.info.id,id,'{}']);await f.db.query('INSERT INTO arena_submissions(id,match_id,user_id,objective,correct) VALUES($1,$2,$3,\'join\',true)',[randomUUID(),f.room.info.id,id]);await f.engine.recordArena(id,f.room.info.id,'join');await f.engine.recordArena(id,f.room.info.id,'join');const s=await f.engine.summary(id);assert.equal(s.xp,0);assert.equal(s.mastery.find(m=>m.concept==='sql-join')!.successes,1);assert.equal(s.mastery.find(m=>m.concept==='sql-join')!.independent,0);}finally{await f.db.close();}
});
test('learning evidence, review schedule, XP and source privacy survive actual disk reopen',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'codeverse-learning-'));try{const db=await openDatabase(undefined,dir),f=await fixture(1,db),id=f.users[0];await f.submit(id,await f.start(id,'flow-sum'),'INPUT | FILTER_EVEN | MAP_MUL 2 | SUM');await db.close();const reopened=await openDatabase(undefined,dir);try{const rows=(await reopened.query('SELECT * FROM lab_mastery WHERE user_id=$1',[id])).rows;assert.equal(Number(rows[0].successes),1);assert.ok(rows[0].due);assert.equal(Number((await reopened.query('SELECT xp FROM player_profiles WHERE user_id=$1',[id])).rows[0].xp),50);const stored=JSON.stringify((await reopened.query('SELECT * FROM lab_events')).rows);assert.equal(stored.includes('FILTER_EVEN'),false);}finally{await reopened.close();}}finally{await rm(dir,{recursive:true,force:true});}
});
test('HTTP learning authorization rejects unauthenticated progress and spoofed context',async()=>{
 const game=await createGameServer({dataDir:'memory://',origins:['http://localhost:5173']});await new Promise<void>(r=>game.server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+(game.server.address() as {port:number}).port;try{assert.equal((await fetch(base+'/api/learning')).status,401);const session=await (await fetch(base+'/api/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({username:'HTTPlearning','password':'Secure-learning-http-pass!'})})).json() as {access:string};const response=await fetch(base+'/api/learning/start',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access},body:JSON.stringify({concept:'sql-select',world:'dbms',position:[2,0,14]})});assert.equal(response.status,403);}finally{await game.close();}
});

test('JOIN Tower evidence unlocks Logic Pulse, improves handling after independent review and stays out of Arena',async()=>{
 const f=await fixture(2);
 try {
  const [id,peer]=f.users;
  async function enter(mode:'combat'|'coop'|'arena') {
   const room=new RoomSimulation({...f.room.info,mode},f.db,f.room.social,()=>{});
   await room.add(f.room.player(id).profile);
   await room.add(f.room.player(peer).profile);
   assert.equal(room.snapshot(peer).self.combat.handling,undefined);
   assert.ok(room.snapshot(peer).players.every(p=>!('handling' in p)));
   return room.snapshot(id).self.combat;
  }
  async function solve() {
   const a=await f.start(id,'sql-join');
   const result=await f.submit(id,a,'SELECT s.name,m.score FROM students s JOIN marks m ON s.id=m.student_id WHERE m.score >= '+(80+a.variant));
   assert.equal(result.status,'Accepted');
  }
  assert.equal((await enter('combat')).handling,undefined);
  await solve();
  const first=await enter('combat');
  assert.ok(first.owned.includes('logic'));
  assert.equal(handlingTier(first,'logic'),1);
  await solve();await solve();
  assert.equal(handlingTier(await enter('coop'),'logic'),1);
  f.setDay(1);await solve();
  assert.equal(handlingTier(await enter('coop'),'logic'),2);
  for(const days of [3,7,21,30]) {
   const m=(await f.engine.summary(id)).mastery.find(m=>m.concept==='sql-join')!;
   assert.equal(m.interval,days);
   assert.equal(Date.parse(m.due!)-Date.parse(m.lastReview!),days*86400000);
   f.setDay(days);
   assert.equal((await f.engine.summary(id)).mastery.find(m=>m.concept==='sql-join')!.state,'Needs Review');
   assert.equal(handlingTier(await enter('combat'),'logic'),2);
   await solve();
  }
  assert.equal((await enter('arena')).handling,undefined);
 } finally {await f.db.close();}
});
