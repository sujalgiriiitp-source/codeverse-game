import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import dbms from '../src/game/curriculum/packs/dbms.json' with {type:'json'};
import {checkAnswer,compileCurriculum,CurriculumError} from '../src/game/curriculum/schema';
import {curriculum} from '../src/game/curriculum';
import {landmarks} from '../src/game/curriculum/landmarks';
import {REVIEW_DAYS} from '../src/game/learning/protocol';
import {intersects} from '../src/game/collision';
import {STATIC_COLLIDERS,SPAWN,BOUNDS} from '../src/game/world';

type Raw=typeof dbms;
const bad:[string,(pack:Raw)=>void,RegExp][]=[
 ['schema version',p=>p.schemaVersion=2,/schemaVersion/],
 ['revision',p=>p.version=1.1,/version/],
 ['unknown key',p=>Object.assign(p,{typo:true}),/typo/],
 ['empty subject',p=>p.subject=' ',/subject/],
 ['pack id',p=>p.id='DBMS!',/\.id/],
 ['missing world',p=>p.world='space',/world/],
 ['empty pack',p=>p.concepts=[],/concepts/],
 ['invalid namespace',p=>p.concepts[0].id='os.er',/namespace/],
 ['duplicate concept',p=>p.concepts.push(p.concepts[0]),/duplicate/],
 ['cross-world anchor',p=>p.concepts[0].landmark='binary',/landmark/],
 ['invalid difficulty',p=>p.concepts[0].difficulty='hard',/difficulty/],
 ['missing objective',p=>p.concepts[0].objectives=[],/objectives/],
 ['blank objective',p=>p.concepts[0].objectives=['  '],/objectives/],
 ['duplicate objectives',p=>p.concepts[0].objectives=['Identify keys','identify keys'],/duplicate/],
 ['invalid review hook',p=>p.concepts[0].review='random',/review/],
 ['dangling reference',p=>p.concepts[0].prerequisites=['dbms.missing'],/unknown prerequisite dbms.missing/],
 ['duplicate prerequisite',p=>p.concepts[1].prerequisites=['dbms.er','dbms.er'],/duplicate/],
 ['self dependency',p=>p.concepts[0].prerequisites=['dbms.er'],/cycle dbms.er → dbms.er/],
 ['indirect cycle',p=>p.concepts[0].prerequisites=['dbms.joins'],/cycle dbms.er → dbms.joins → dbms.keys → dbms.er/],
 ['too few variants',p=>p.concepts[0].items.pop(),/items/],
 ['duplicate assessment id',p=>p.concepts[0].items[1].id='cardinality',/duplicate/],
 ['duplicate question',p=>p.concepts[0].items[1].prompt=p.concepts[0].items[0].prompt,/duplicate/],
 ['duplicate choice',p=>p.concepts[0].items[0].choices=['A','a','B'],/duplicate/],
 ['empty choice',p=>p.concepts[0].items[0].choices[0]='',/choices/],
 ['invalid answer',p=>p.concepts[0].items[0].answer=3,/answer/],
 ['non-integer answer',p=>p.concepts[0].items[0].answer=.2,/answer/],
 ['missing explanation',p=>Reflect.deleteProperty(p.concepts[0].items[0],'explanation'),/explanation/],
 ['unhelpful feedback',p=>p.concepts[0].items[0].explanation='Correct!',/explanation/],
 ['unexpected item data',p=>Object.assign(p.concepts[0].items[0],{script:'bad'}),/script/],
 ['unknown object shape',p=>Object.assign(p,{concepts:[null]}),/JSON object/],
];
for(const [name,mutate,pattern] of bad)test('curriculum rejects '+name,()=>{
  const source=structuredClone(dbms);mutate(source);
  assert.throws(()=>compileCurriculum([source],landmarks),err=>
    err instanceof CurriculumError&&err.path.startsWith('packs[0]')&&pattern.test(err.message));
});

test('world registry, duplicates and detached immutable snapshots',()=>{
  assert.throws(()=>compileCurriculum([dbms,dbms],landmarks),/duplicate/);
  assert.throws(()=>compileCurriculum([dbms],[...landmarks,landmarks[0]]),/duplicate landmark/);
  assert.throws(()=>compileCurriculum([dbms],[{...landmarks[0],position:[0,NaN,0]}]),/finite/);
  const p=structuredClone(dbms),catalog=compileCurriculum([p],landmarks);
  p.concepts[0].items[0].choices[0]='changed';
  assert.equal(catalog.ordered[0].node.items[0].choices[0],'One to one');
  assert.ok(Object.isFrozen(catalog.ordered[0].node.items[0].choices));
  assert.ok(Object.isFrozen(catalog.ordered[0].landmark.position));
});

test('a DSA fixture plugs in before its dependency and cross-pack cycles fail',()=>{
  const question={id:'first',prompt:'Push A then B. Which pops first?',choices:['A','B','Neither'],answer:1,
    hint:'Follow the last insertion.',explanation:'The most recently pushed element B is at the top.'};
  const dsa={id:'dsa',subject:'Algorithms',world:'dsa',version:1,schemaVersion:1,concepts:[{
    id:'dsa.undo',title:'Undo stack',difficulty:'foundation',landmark:'stack',prerequisites:['dbms.recovery'],
    objectives:['Trace a stack of inverse actions.'],review:'independent-v1',lesson:'A stack pops the newest item first.',
    example:'Push A then B to undo B before A.',misconception:'FIFO describes a queue.',
    items:[question,{...question,id:'second',prompt:'Push B then A. Which pops first?',answer:0,
      explanation:'A was pushed last and is therefore removed first.'},
    {...question,id:'empty',prompt:'Push A, push B and pop twice. What remains?',answer:2,
      hint:'Count the pushes and pops.',explanation:'Both inserted values have been popped. The stack is empty.'}]}]};
  const c=compileCurriculum([dsa,dbms],landmarks);
  assert.equal(c.ordered.length,11);
  const e=c.get('dsa.undo')!;
  assert.equal(e.landmark.name,'Stack Tower');
  assert.ok(c.ordered.indexOf(e)>c.ordered.indexOf(c.get('dbms.recovery')!));
  assert.ok(checkAnswer(e.node,'first',1).correct);
  const broken=structuredClone(dbms);broken.concepts[0].prerequisites=['dsa.undo'];
  assert.throws(()=>compileCurriculum([dsa,broken],landmarks),/cycle.*dsa.undo/);
});

test('ten distinct city landmarks are reachable on foot after opening the gate',()=>{
  const visited=new Set<string>(),queue=[[SPAWN[0],SPAWN[2]]];
  for(let i=0;i<queue.length;i++){
    const [x,z]=queue[i],point=x+','+z;
    if(visited.has(point)||x<BOUNDS.minX||x>BOUNDS.maxX||z<BOUNDS.minZ||z>BOUNDS.maxZ||
       STATIC_COLLIDERS.some(c=>intersects(x,z,c)))continue;
    visited.add(point);queue.push([x+.5,z],[x-.5,z],[x,z+.5],[x,z-.5]);
  }
  const entries=curriculum.ordered.filter(e=>e.pack.id==='dbms');
  assert.equal(new Set(entries.map(e=>e.landmark.id)).size,10);
  for(const {landmark:{position:[x,y,z]}} of entries){assert.equal(y,0);assert.ok(visited.has(x+','+z));}
});

// The reviewed answer key is independent of option order and covers every item.
const expected:Record<string,string[]>={
 er:['One to many','A certification link between them','Zero'],
 keys:['student and course','(9, NULL)','Every booking references an existing citizen'],
 normalization:['Parcel(parcel_id, depot_id) and Depot(depot_id, address)','course determines course_title','B → C'],
 joins:['6','4','In ON alongside the ID match'],
 aggregation:['4, 3, 2','HAVING COUNT(*) >= 5','One row with 0 and NULL'],
 indexing:['Follow leaf links until the upper bound is passed','city = Agra and student_id between 10 and 20','An additional index entry must be maintained'],
 acid:['Atomicity','Durability','Consistency'],
 isolation:['A dirty read','Non-repeatable read','2'],
 recovery:['Log records describing the changes on that page','Redo','Undo it'],
 optimization:['Filter Orders by that condition before joining','The model favors the plan costing 90','It avoids many scattered table fetches'],
};
test('DBMS review key accepts exactly one solution per item and rejects unknown attempts',()=>{
  const entries=curriculum.ordered.filter(e=>e.pack.id==='dbms');
  assert.equal(entries.length,10);
  for(const {node,intervals} of entries) {
    assert.deepEqual(intervals,REVIEW_DAYS);
    assert.deepEqual(node.items.map(i=>i.choices[i.answer]),expected[node.id.split('.')[1]]);
    for(const item of node.items) {
      const results=item.choices.map((_,i)=>checkAnswer(node,item.id,i));
      assert.equal(results.filter(r=>r.correct).length,1);
      for(const r of results)assert.equal(r.explanation,item.explanation);
      assert.throws(()=>checkAnswer(node,item.id,-1),/choice/);
    }
    assert.throws(()=>checkAnswer(node,'missing',0),/unknown question/);
  }
});

test('execute SQL examples against a disposable in-memory database',()=>{
  const db=new DatabaseSync(':memory:');
  try {
    db.exec(`CREATE TABLE a(k); INSERT INTO a VALUES(1),(1),(2);
      CREATE TABLE b(k); INSERT INTO b VALUES(1),(1),(1),(3);
      CREATE TABLE students(id); INSERT INTO students VALUES(1),(2),(3);
      CREATE TABLE marks(id,score); INSERT INTO marks VALUES(1,70),(1,80),(3,90);
      CREATE TABLE t(city); INSERT INTO t VALUES('Agra'),(NULL),('Agra'),('Pune');`);
    assert.equal(String(db.prepare('SELECT count(*) n FROM a JOIN b USING(k)').get()!.n),expected.joins[0]);
    assert.equal(String(db.prepare('SELECT count(*) n FROM students LEFT JOIN marks USING(id)').get()!.n),expected.joins[1]);
    assert.deepEqual(db.prepare('SELECT s.id,m.score FROM students s LEFT JOIN marks m ON s.id=m.id AND m.score>80 ORDER BY s.id').all().map(r=>r.score),[null,null,90]);
    assert.equal(Object.values(db.prepare('SELECT COUNT(*), COUNT(city), COUNT(DISTINCT city) FROM t').get()!).join(', '),expected.aggregation[0]);
    assert.deepEqual(Object.values(db.prepare('SELECT COUNT(*), SUM(score) FROM marks WHERE 0').get()!),[0,null]);
    assert.deepEqual(db.prepare('SELECT city FROM t GROUP BY city HAVING COUNT(*)>=5').all(),[]);
  }finally{db.close();}
});
