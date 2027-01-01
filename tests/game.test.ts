import {onlineBridge} from '../src/network/bridge';
import {test,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {stepBody,intersects,type Body,type MoveInput} from '../src/game/physics';
import {CHALLENGES,GATE_COLLIDER,LOOT,SPAWN,availableColliders,type V3} from '../src/game/world';
import {parseSave,useGame,SAVE_KEY} from '../src/game/store';

const memory=new Map<string,string>();
Object.defineProperty(globalThis,'localStorage',{value:{getItem:(k:string)=>memory.get(k)??null,setItem:(k:string,v:string)=>memory.set(k,v)},configurable:true});
const state=()=>useGame.getState();
const body=(p:V3=[0,0,17]):Body=>({position:p,velocityY:0,grounded:true,heading:Math.PI,moving:false,running:false});
const controls=(x=0,z=-1):MoveInput=>({x,z,yaw:0,run:false,jump:false,boost:false});
function advance(b:Body,i:MoveInput,seconds:number,colliders=availableColliders([])){for(let t=0;t<seconds;t+=1/60)b=stepBody(b,i,1/60,colliders);return b;}
beforeEach(()=>{memory.clear();state().start(true);});

test('walking is camera relative; running and boost are faster',()=>{
 const walk=advance(body(),controls(),1),run=advance(body(),{...controls(),run:true},1),boost=advance(body(),{...controls(),boost:true},1);
 assert.ok(walk.position[2]<SPAWN[2]-4);assert.ok(run.position[2]<walk.position[2]-3);assert.ok(boost.position[2]<walk.position[2]-1.5);
 const east=advance(body(),{...controls(),yaw:-Math.PI/2},.5,[]);assert.ok(east.position[0]>2);assert.ok(Math.abs(east.position[2]-17)<.01);
});
test('diagonal movement does not outrun straight movement',()=>{
 const straight=advance(body(),controls(),.5,[]),diag=advance(body(),controls(1,-1),.5,[]);
 assert.ok(Math.abs(Math.hypot(diag.position[0],diag.position[2]-17)-Math.abs(straight.position[2]-17))<.01);
});
test('jump leaves the ground, does not double jump and lands',()=>{
 let b=stepBody(body(),{...controls(0,0),jump:true},.1,[]);assert.ok(b.position[1]>.4);assert.equal(b.grounded,false);
 const vy=b.velocityY;b=stepBody(b,{...controls(0,0),jump:true},.1,[]);assert.ok(b.velocityY<vy);
 b=advance(b,controls(0,0),2,[]);assert.equal(b.position[1],0);assert.equal(b.grounded,true);
});
test('closed gate blocks running and jumping; solved gate permits passage',()=>{
 const closed=advance(body(),{...controls(),run:true},4);assert.ok(closed.position[2]>3.6);assert.ok(!intersects(closed.position[0],closed.position[2],GATE_COLLIDER));
 let hopping=body();for(let i=0;i<240;i++)hopping=stepBody(hopping,{...controls(),run:true,jump:true},1/60,availableColliders([]));assert.ok(hopping.position[2]>3.6);
 const open=advance(body(),{...controls(),run:true},4,availableColliders(['primary']));assert.ok(open.position[2]<-10);
});
test('collisions block buildings and a large frame does not tunnel',()=>{
 const wall=[{id:'wall',x:0,z:15,w:6,d:.2,h:7}];
 const b=advance(body(),{...controls(),run:true,boost:true},3,wall);assert.ok(b.position[2]>=15.45);
 const dt=stepBody(body([0,0,16]),{...controls(),run:true,boost:true},6,wall);assert.ok(dt.position[2]>=15.45);
});
test('city bounds keep the avatar on the map',()=>{const b=advance(body(),controls(1,1),60,[]);assert.ok(b.position[0]<27);assert.ok(b.position[2]<23);assert.equal(b.position[1],0);});
test('loot requires proximity and can only be picked once',()=>{
 const loot=LOOT[0];assert.equal(state().pickup(loot.id),false);state().updatePosition(loot.position);assert.equal(state().pickup(loot.id),true);assert.equal(state().inventory[loot.kind],1);assert.equal(state().pickup(loot.id),false);assert.equal(state().inventory[loot.kind],1);
});
test('interaction chooses nearby loot and persists the inventory',()=>{state().updatePosition(LOOT[1].position);state().interact();assert.equal(state().inventory.shield,1);assert.equal(parseSave(memory.get(SAVE_KEY)!)?.inventory.shield,1);});
test('wrong answers never unlock the Primary Key Gate',()=>{
 state().updatePosition(CHALLENGES[0].position);state().openChallenge('primary');state().chooseAnswer(0);state().submitAnswer();assert.deepEqual(state().solved,[]);assert.equal(state().answerCorrect,false);assert.match(state().feedback,/try another/);
});
test('correct answers unlock the gate exactly once, including on review',()=>{
 state().updatePosition(CHALLENGES[0].position);state().openChallenge('primary');state().chooseAnswer(2);state().submitAnswer();state().submitAnswer();assert.deepEqual(state().solved,['primary']);assert.equal(state().answerCorrect,true);state().closeChallenge();state().openChallenge('primary');state().submitAnswer();assert.equal(state().solved.length,1);
});
test('remote challenges and locked districts cannot be activated',()=>{state().openChallenge('join');assert.equal(state().activeChallenge,null);state().updatePosition(CHALLENGES[2].position);state().openChallenge('join');assert.equal(state().activeChallenge,null);});
test('consumables apply effects; full health and shield retain unused gear',()=>{
 useGame.setState({inventory:{shield:2,health:1,boost:1,hint:1}});state().useItem('health');assert.equal(state().inventory.health,1);state().useItem('shield');assert.equal(state().shield,50);assert.equal(state().inventory.shield,1);state().useItem('shield');assert.equal(state().inventory.shield,1);state().useItem('boost');assert.ok(state().boostUntil>Date.now()+14000);assert.equal(state().inventory.boost,0);
});
test('hint cards are consumed once and only inside an unresolved mission',()=>{
 useGame.setState({inventory:{shield:0,health:0,boost:0,hint:1}});state().useItem('hint');assert.equal(state().inventory.hint,1);state().updatePosition(CHALLENGES[0].position);state().openChallenge('primary');state().useItem('hint');assert.equal(state().hintVisible,true);assert.equal(state().inventory.hint,0);state().useItem('hint');assert.equal(state().inventory.hint,0);
});
test('all three missions and the extraction point are required to finish',()=>{
 state().updatePosition([0,0,-29]);state().finish();assert.equal(state().screen,'playing');
 for(const c of CHALLENGES){state().updatePosition(c.position);state().openChallenge(c.id);state().chooseAnswer(c.answer);state().submitAnswer();state().closeChallenge();}
 state().finish();assert.equal(state().screen,'playing');state().updatePosition([0,0,-29]);state().finish();assert.equal(state().screen,'complete');
});
test('continue restores solved missions and gear; new expedition resets them',()=>{
 state().updatePosition(CHALLENGES[0].position);state().openChallenge('primary');state().chooseAnswer(2);state().submitAnswer();state().closeChallenge();state().updatePosition(LOOT[0].position);state().pickup(LOOT[0].id);state().toLobby();state().start();assert.deepEqual(state().solved,['primary']);assert.equal(state().inventory.hint,1);state().start(true);assert.deepEqual(state().solved,[]);assert.equal(state().inventory.hint,0);
});
test('malformed and unsupported saves fail safely; saved values are bounded',()=>{assert.equal(parseSave('invalid'),null);assert.equal(parseSave('{"version":999}'),null);const result=parseSave(JSON.stringify({version:1,solved:['primary','primary','imaginary'],collected:['not-loot'],inventory:{shield:999,health:-3,boost:'a',hint:2},shield:999}));assert.deepEqual(result?.solved,['primary']);assert.deepEqual(result?.collected,[]);assert.equal(result?.inventory.shield,20);assert.equal(result?.inventory.health,0);assert.equal(result?.shield,50);});

test('personal completion never locks a player out of their new squad assignment',()=>{
 const position=CHALLENGES[0].position;
 state().updatePosition(position);
 state().openChallenge('primary');
 state().chooseAnswer(2);
 state().submitAnswer();
 state().closeChallenge();
 const original={...onlineBridge};
 const sent:unknown[]=[];
 try{
  onlineBridge.isActive=()=>true;
  onlineBridge.needsContribution=id=>id==='primary';
  onlineBridge.learn=(id,answer)=>sent.push([id,answer]);
  state().openChallenge('primary');
  assert.equal(state().answerCorrect,false);
  state().chooseAnswer(2);
  state().submitAnswer();
  assert.deepEqual(sent,[['primary',2]]);
  assert.equal(state().answerCorrect,false);
  assert.deepEqual(state().solved,['primary']);
 }finally{Object.assign(onlineBridge,original);}
});
