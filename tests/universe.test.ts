import {beforeEach,test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {applyPuzzleAction,createPuzzle,graphOrder,pageTrace,puzzleView,schedule,scheduleMetrics,sortingSteps,treeOrder,type PuzzleState} from '../src/game/universe/puzzles';
import {getSite,puzzleNodePosition,SITES,sitesFor,worldColliders,worldLoot,type TopicId,type WorldId} from '../src/game/universe/worlds';
import {badges,completedTopics,newUniverse,parseUniverse,recordLearning,UNIVERSE_SAVE_KEY,universeXP} from '../src/game/universe/progress';
import {emptyInventory,migrateLegacyProgress,parseCombatSave,useGame} from '../src/game/store';
import {CHALLENGES,SPAWN,type V3} from '../src/game/world';
import {aimDirection,createCombat,damagePlayer,firePlayer,rechargeShield,stepCombat,unlockWeapon,useEMP} from '../src/game/combat/engine';
import {findPath,free,visible} from '../src/game/combat/navigation';
import {terrainHeight,towerLiftHeight} from '../src/game/universe/surfaces';
import {stepBody,type Body} from '../src/game/physics';
import {GameHUD,Lobby} from '../src/components/Interface';
const state=()=>useGame.getState(),memory=new Map<string,string>();
Object.defineProperty(globalThis,'localStorage',{value:{getItem:(k:string)=>memory.get(k)??null,setItem:(k:string,v:string)=>memory.set(k,v)},configurable:true});
beforeEach(()=>{memory.clear();useGame.setState({world:'dbms',screen:'lobby',universe:newUniverse(),inventory:emptyInventory(),activePuzzle:null});});
function commands(id:TopicId):string[]{switch(id){
 case 'array':return ['node:3','next',...[0,1,2,3,4].map(n=>`node:${n}`),'next','node:2','next','node:2','next','node:1','next'];
 case 'linked':return ['node:A','node:B','node:B','node:C','verify','next','node:X','node:C','node:B','node:X','verify','next','node:B','node:C','verify','next'];
 case 'stack':return ['push:1','push:2','push:3','next','peek','next','push:4','next','node:3','node:2','node:1','next','pop','next'];
 case 'queue':return ['enqueue:C','next','node:A','node:B','node:C','next','dequeue','next'];
 case 'binary':return ['node:4','higher','node:6','found','next'];
 case 'sorting':return [...Array.from({length:5},(_,i)=>[...sortingSteps(i).map(s=>s.command),'next']).flat(),'insertion','next'];
 case 'tree':return [1,2,3,4,5,6,7,'next',4,2,1,3,6,5,7,'next',1,3,2,5,7,6,4,'next'].map(n=>n==='next'?'next':`node:${n}`);
 case 'graph':return ['A','B','C','D','E','F','next','A','B','D','E','F','C','next','bfs','A','C','F','next','A','B','E','F','next'].map(n=>['next','bfs'].includes(n)?n:`node:${n}`);
 case 'process':return ['admit','dispatch','io','complete-io','dispatch','exit','next'];
 case 'scheduling':return ['A','B','C','next','C','B','A','next','A','B','C','A','B','A','next','B','A','C','next'].map(n=>n==='next'?n:`node:${n}`);
 case 'memory':return ['node:1','next','address:29','next','address:106','fault','next'];
 case 'deadlock':return ['rollback:B','next','grant:A:R2','next','node:R1','node:R2','node:R1','node:R2','next'];
 case 'threads':return ['lock:A','read:A','write:A','unlock:A','lock:B','read:B','write:B','unlock:B','next','enter:A','enter:B','enter:C','release:A','next'];
 case 'virtual':return ['load','load','load','hit','node:1','hit','node:2','next','load','load','load','hit','node:2','node:3','node:1','next'];
 case 'files':return ['mkdir:/logs','next','move:/logs/report','next','chmod:600','next','block:3','next'];
}}
function run(id:TopicId,all=commands(id)){let p=createPuzzle(id);for(const a of all)p=applyPuzzleAction(p,a);return p;}
function solveInWorld(id:TopicId){state().updatePosition([...getSite(id).position]);state().openPuzzle(id);for(const a of commands(id))state().puzzleAction(a);state().closePuzzle();}
for(const site of SITES)test(`${site.world}: ${site.name} completes through interactive operations`,()=>{const p=run(site.id);assert.equal(p.done,true,`${site.id}: ${p.feedback}`);assert.equal(p.mistakes,0);assert.ok(puzzleView(p).prompt.length>40);});
test('array insertion and deletion shift real elements and preserve zero indexing',()=>{
 let p=createPuzzle('array',3);p=applyPuzzleAction(p,'node:1');assert.equal(p.cleared,false);assert.match(p.feedback,/index/);p=applyPuzzleAction(p,'node:2');assert.deepEqual(p.values,[12,7,18,24,31,9]);
 p=applyPuzzleAction(p,'next');p=applyPuzzleAction(p,'node:1');assert.deepEqual(p.values,[12,18,24,31,9]);
});
test('cyclic linked-list pointers cannot activate a bridge; unlink keeps suffix reachable',()=>{
 let p=createPuzzle('linked');for(const a of ['node:A','node:B','node:B','node:A','verify'])p=applyPuzzleAction(p,a);assert.equal(p.cleared,false);assert.match(p.feedback,/cyclic/);
 p=createPuzzle('linked',2);for(const a of ['node:B','node:C','verify'])p=applyPuzzleAction(p,a);assert.equal(p.cleared,true);assert.equal(p.links.A,'B');assert.equal(p.links.B,'C');assert.equal(p.links.C,'NULL');
});
test('stack and queue reject wrong ends without mutating stored order',()=>{
 let p=createPuzzle('stack',3);p=applyPuzzleAction(p,'node:1');assert.deepEqual(p.values,[1,2,3]);assert.equal(p.cleared,false);
 p=createPuzzle('queue',1);p=applyPuzzleAction(p,'node:C');assert.deepEqual(p.trace,['A','B','C']);assert.equal(p.cleared,false);
});
test('binary search cannot discard the target or claim it without inspecting the midpoint',()=>{
 let p=createPuzzle('binary');p=applyPuzzleAction(p,'found');assert.equal(p.cleared,false);p=applyPuzzleAction(p,'node:4');p=applyPuzzleAction(p,'lower');assert.deepEqual([p.low,p.high],[0,8]);p=applyPuzzleAction(p,'higher');assert.deepEqual([p.low,p.high],[5,8]);
});
test('all five sorting traces perform only declared operations and sort varied data',()=>{
 const cases=[[],[1],[5,4,3,2,1],[2,2,1,3,1],[-4,9,0,-1],[1,2,3,4]];
 for(let seed=0;seed<20;seed++)cases.push(Array.from({length:7},(_,i)=>(seed*7+i*11)%13-6));
 for(let kind=0;kind<5;kind++)for(const input of cases){const steps=sortingSteps(kind,input);assert.deepEqual(steps.at(-1)?.after??input,[...input].sort((a,b)=>a-b));for(let i=1;i<steps.length;i++)assert.deepEqual(steps[i].before,steps[i-1].after);}
});
test('BST traversals and graph BFS/DFS have different accurate exploration orders',()=>{
 assert.deepEqual(treeOrder('inorder'),[1,2,3,4,5,6,7]);assert.deepEqual(treeOrder('preorder'),[4,2,1,3,6,5,7]);assert.deepEqual(treeOrder('postorder'),[1,3,2,5,7,6,4]);
 assert.deepEqual(graphOrder('bfs'),['A','B','C','D','E','F']);assert.deepEqual(graphOrder('dfs'),['A','B','D','E','F','C']);
});
test('schedulers produce independently calculated timelines and waiting/turnaround metrics',()=>{
 assert.deepEqual(schedule('fcfs'),[{job:'A',start:0,end:5},{job:'B',start:5,end:8},{job:'C',start:8,end:9}]);
 assert.deepEqual(schedule('rr').map(s=>`${s.job}:${s.start}-${s.end}`),['A:0-2','B:2-4','C:4-5','A:5-7','B:7-8','A:8-9']);
 assert.deepEqual(scheduleMetrics(schedule('sjf')),[{id:'A',turnaround:9,waiting:4},{id:'B',turnaround:4,waiting:1},{id:'C',turnaround:1,waiting:0}]);
 assert.deepEqual(schedule('priority').map(s=>s.job),['B','A','C']);
});
test('page hits affect LRU but not FIFO victim ordering',()=>{
 const fifo=pageTrace('fifo'),lru=pageTrace('lru');assert.equal(fifo.filter(x=>x.fault).length,5);assert.equal(lru.filter(x=>x.fault).length,6);assert.equal(fifo[4].victim,1);assert.equal(lru[4].victim,2);assert.equal(lru[5].victim,3);
});
test('process I/O, invalid address translation and mutex conflicts teach without progressing',()=>{
 let p=createPuzzle('process');p=applyPuzzleAction(p,'dispatch');assert.equal(p.selected,'new');assert.equal(p.cursor,0);
 p=createPuzzle('memory',2);p=applyPuzzleAction(p,'address:109');assert.equal(p.cursor,0);assert.match(p.feedback,/limit/);
 p=createPuzzle('threads');p=applyPuzzleAction(p,'lock:A');p=applyPuzzleAction(p,'lock:B');assert.equal(p.selected,'A');assert.equal(p.memory.counter,0);assert.equal(p.cursor,1);
});
test('only one selected world launches, and new maps do not trigger DBMS operations',()=>{
 state().selectWorld('dsa');state().start(false,'combat');assert.equal(state().combat.arena,'dsa');assert.equal(state().screen,'playing');state().selectWorld('os');assert.equal(state().world,'dsa');
 const c=state().combat;c.solved=['primary','join','index'];c.collected=10;unlockWeapon(c,'blaster');for(let i=0;i<120;i++)stepCombat(c,1/60,worldColliders('dsa'));assert.equal(c.operations[0].status,'ready');assert.ok(c.enemies.every(e=>e.active));
});
test('weapons and consumed inventory cross DBMS, DSA and OS without duplication',()=>{
 state().start(true,'combat');const item=worldLoot('dbms','combat').find(l=>l.kind==='plasma')!;state().updatePosition(item.position);state().pickup(item.id);
 useGame.setState({inventory:{...state().inventory,health:2}});state().toLobby();state().selectWorld('dsa');state().start(false,'combat');assert.ok(state().combat.player.owned.includes('plasma'));assert.equal(state().inventory.health,2);
 state().combat.player.health=50;state().useItem('health');assert.equal(state().inventory.health,1);state().toLobby();state().selectWorld('os');state().start(false,'combat');assert.equal(state().inventory.health,1);assert.ok(state().combat.player.owned.includes('plasma'));
 state().toLobby();state().selectWorld('dbms');state().start(false,'combat');assert.equal(state().inventory.health,1);assert.ok(state().collected.includes(item.id));
});
test('learning rewards are one-time, power real abilities, and survive world travel',()=>{
 state().selectWorld('dsa');state().start(false,'combat');solveInWorld('stack');assert.equal(state().shield,50);state().combat.player.shield=0;state().combat.player.energy=100;assert.ok(rechargeShield(state().combat));assert.equal(universeXP(state().universe),300);
 solveInWorld('stack');assert.equal(universeXP(state().universe),300);solveInWorld('binary');assert.equal(state().combat.precision,true);solveInWorld('sorting');assert.ok(state().combat.player.owned.includes('logic'));
 state().toLobby();state().selectWorld('os');state().start(false,'combat');assert.equal(state().combat.precision,true);assert.equal(useEMP(state().combat),false);solveInWorld('deadlock');state().combat.player.energy=100;assert.equal(useEMP(state().combat),true);
});
test('remote puzzle manipulation, wrong answers and premature extraction grant no XP',()=>{
 state().selectWorld('dsa');state().start(false,'learning');state().openPuzzle('tree');assert.equal(state().activePuzzle,null);state().puzzleAction('node:3','array');assert.equal(universeXP(state().universe),0);
 state().updatePosition([0,0,-30]);state().finish();assert.equal(state().screen,'playing');
});
test('physical blocks use the same reducer as workbenches',()=>{
 state().selectWorld('dsa');state().start(false,'learning');const site=getSite('array'),p=createPuzzle('array'),view=puzzleView(p),pos=puzzleNodePosition(site,3,view.nodes.length);state().updatePosition(pos);state().interact();assert.equal(state().universe.puzzles.array?.cleared,true);assert.equal(state().activePuzzle,null);
});
test('saved actions reconstruct puzzle state, history, XP and earned abilities',()=>{
 state().selectWorld('os');state().start(false,'combat');solveInWorld('deadlock');state().save();const restored=parseUniverse(memory.get(UNIVERSE_SAVE_KEY)!);assert.equal(restored.puzzles.deadlock?.done,true);assert.ok(restored.abilities.includes('emp'));assert.equal(universeXP(restored),300);assert.equal(restored.gear?.energy,state().combat.player.energy);
 const mid=createPuzzle('sorting',0),next=applyPuzzleAction(mid,sortingSteps(0)[0].command);let u=newUniverse();u.actions.sorting=[sortingSteps(0)[0].command];u.puzzles.sorting=next;assert.deepEqual(parseUniverse(JSON.stringify(u)).puzzles.sorting?.values,next.values);
});
test('malformed persistence cannot fabricate completed topics or unearned abilities',()=>{
 for(const raw of [null,'bad','null','{"version":99}',JSON.stringify({version:3,puzzles:{stack:{done:true}},abilities:['emp'],history:[{id:'topic:stack',world:'dsa',concept:'forged',recap:'forged'}]})]){const u=parseUniverse(raw);assert.deepEqual(completedTopics(u),[]);assert.deepEqual(u.abilities,[]);assert.equal(universeXP(u),0);}
});
test('all topics, XP, badges and both extraction conditions can be completed',()=>{
 for(const w of ['dsa','os'] as WorldId[]){state().selectWorld(w);state().start(false,'learning');for(const site of sitesFor(w))solveInWorld(site.id);state().updatePosition([0,0,-30]);state().finish();assert.equal(state().screen,'complete');state().toLobby();}
 assert.equal(completedTopics(state().universe).length,15);assert.equal(universeXP(state().universe),4500);assert.deepEqual(badges(state().universe),['First Connection','Algorithm Pathfinder','Station Architect','Universe Explorer']);
});
test('new-world enemies patrol, detect, attack, get hit, knock and recover through shared engine',()=>{
 for(const world of ['dsa','os'] as const){const c=createCombat('easy',world),walls=worldColliders(world);unlockWeapon(c,'blaster');c.player.invulnerableUntil=0;const e=c.enemies[0];e.position=[0,0,7];e.home=[0,0,7];c.player.position=[0,0,13];const hp=e.health;
 firePlayer(c,[0,-.03,-1]);for(let i=0;i<240;i++)stepCombat(c,1/60,walls);assert.ok(e.health<hp);assert.ok(c.player.health<100);assert.ok(e.position[2]!==7||e.state==='attack');damagePlayer(c,500);assert.equal(c.player.status,'knocked');
 }
});
test('all map terminals, loot and extraction are physically reachable without learning locks',()=>{
 for(const world of ['dsa','os'] as const){const walls=worldColliders(world);for(const target of [...sitesFor(world).map(s=>s.position),...worldLoot(world,'combat').map(l=>l.position),[0,0,-30] as V3]){
  assert.ok(free(target[0],target[2],walls),`${world}: target embedded in collider ${target}`);const path=findPath(SPAWN,target,walls);assert.ok(path.length,`${world}: unreachable ${target}`);
  let b:Body={position:[...SPAWN],velocityY:0,grounded:true,heading:0,moving:false,running:false};for(const waypoint of path){for(let k=0;k<600&&Math.hypot(b.position[0]-waypoint[0],b.position[2]-waypoint[2])>.35;k++){const dx=waypoint[0]-b.position[0],dz=waypoint[2]-b.position[2];b=stepBody(b,{x:dx,z:dz,yaw:0,run:true,jump:false,boost:false},1/60,walls);}}
  assert.ok(Math.hypot(b.position[0]-target[0],b.position[2]-target[2])<.5,`${world}: actual body couldn't follow path to ${target}`);
 }}
});
test('new-world geometry blocks energy bolts and precision does not shoot through walls',()=>{
 const c=createCombat('easy','os'),e=c.enemies[0],wall={id:'cover',x:0,z:8,w:8,d:1,h:5};e.position=[0,0,5];c.player.position=[0,0,12];c.precision=true;unlockWeapon(c,'blaster');const hp=e.health;const direction=aimDirection(c,[0,1.5,13],[0,0,-1],[wall]);firePlayer(c,direction);for(let i=0;i<100;i++)stepCombat(c,1/60,[wall]);assert.equal(e.health,hp);assert.equal(visible([0,1,12],[0,1,5],[wall]),false);
});
test('lobby and HUD expose functional world choices and independent mobile controls',()=>{
 const lobby=renderToStaticMarkup(createElement(Lobby));for(const title of ['DBMS City','DSA Forest','OS Space Station','START GAME'])assert.ok(lobby.includes(title));assert.doesNotMatch(lobby,/02 · COMING LATER/);
 state().selectWorld('dsa');state().start(false,'combat');const hud=renderToStaticMarkup(createElement(GameHUD));for(const name of ['Hold to attack','Hold to run','Jump','Interact with nearest object','Use EMP ability','Open inventory'])assert.ok(hud.includes(name));

});
test('Phase 1 gate and Phase 2 saved concepts remain separate from universe topics',()=>{
 state().start(true,'combat');state().updatePosition(CHALLENGES[0].position);state().openChallenge('primary');state().chooseAnswer(2);state().submitAnswer();state().closeChallenge();state().toLobby();state().selectWorld('dsa');state().start(false,'combat');assert.deepEqual(state().solved,[]);state().toLobby();state().selectWorld('dbms');state().start(false,'combat');assert.deepEqual(state().solved,['primary']);assert.ok(state().universe.abilities.includes('shield'));assert.equal(universeXP(state().universe),250);
});
test('learning ledger prevents repeated rewards independently of session reload',()=>{let u=newUniverse();u=recordLearning(u,'dbms:primary','dbms','Primary Key','Unique non-null identity',250);u=recordLearning(u,'dbms:primary','dbms','Primary Key','Repeated',250);assert.equal(universeXP(u),250);});

test('legacy Phase 2 saves migrate once into shared gear, XP and abilities',()=>{
 const saved=parseCombatSave(JSON.stringify({version:2,solved:['primary','join'],collected:['plasma-01'],owned:['plasma','logic'],completed:['defender'],inventory:{ammo:2},energy:70,magazine:8,reserve:30,shield:25}))!;
 let u=migrateLegacyProgress(newUniverse(),saved);assert.deepEqual(u.gear?.owned,['plasma','logic']);assert.equal(u.gear?.inventory.ammo,2);assert.equal(universeXP(u),1100);assert.ok(u.abilities.includes('shield'));assert.ok(u.abilities.includes('logic'));
 u=migrateLegacyProgress(u,saved);assert.equal(universeXP(u),1100);assert.equal(parseUniverse(JSON.stringify(u)).gear?.reserve,30);
});
test('walkable chamber ramps descend and return to surface with the existing player body',()=>{
 let b:Body={position:[0,0,-9],velocityY:0,grounded:true,heading:0,moving:false,running:false};const surface=(x:number,z:number)=>terrainHeight('dsa',x,z);
 let lowest=0;for(let i=0;i<330;i++){b=stepBody(b,{x:0,z:-1,yaw:0,run:false,jump:false,boost:false},1/60,[],surface);lowest=Math.min(lowest,b.position[1]);}
 assert.equal(lowest,-3);assert.equal(b.position[1],0);assert.ok(b.position[2]<-29);assert.equal(terrainHeight('os',0,-19),0);
});
test('stack elevator carries a grounded body and jumping can leave the platform',()=>{
 let b:Body={position:[-11,towerLiftHeight(0),0],velocityY:0,grounded:true,heading:0,moving:false,running:false};
 for(let i=1;i<=120;i++)b=stepBody(b,{x:0,z:0,yaw:0,run:false,jump:false,boost:false},1/60,[],()=>towerLiftHeight(i/60));
 assert.ok(Math.abs(b.position[1]-towerLiftHeight(2))<.001);b=stepBody(b,{x:0,z:0,yaw:0,run:false,jump:true,boost:false},1/60,[],()=>towerLiftHeight(2));assert.equal(b.grounded,false);assert.ok(b.position[1]>towerLiftHeight(2));
});
test('checkpoint recovery and saved defeated enemies work in both expanded worlds',()=>{
 for(const w of ['dsa','os'] as const){useGame.setState({screen:'lobby'});state().selectWorld(w);state().start(false,'combat');const e=state().combat.enemies[0];e.state='dead';e.health=0;state().combat.player.invulnerableUntil=0;damagePlayer(state().combat,500);state().recover();assert.equal(state().combat.player.status,'alive');assert.equal(state().combat.enemies[0].state,'dead');state().toLobby();state().start(false,'combat');assert.equal(state().combat.enemies[0].state,'dead');}
});
test('puzzle state is immutable, failed actions do not corrupt a resumed exercise',()=>{
 const p=createPuzzle('array');const before=JSON.stringify(p);const wrong=applyPuzzleAction(p,'node:2');assert.equal(JSON.stringify(p),before);assert.equal(wrong.cleared,false);
 state().selectWorld('dsa');state().start(false,'learning');state().updatePosition(getSite('array').position);state().openPuzzle('array');state().puzzleAction('node:2');state().puzzleAction('node:3');state().puzzleAction('next');state().puzzleAction('node:0');state().closePuzzle();const u=parseUniverse(memory.get(UNIVERSE_SAVE_KEY)!);assert.equal(u.puzzles.array?.phase,1);assert.equal(u.puzzles.array?.cursor,1);assert.equal(u.puzzles.array?.done,false);
});
test('a player body completes the forest learning route, including its underground graph chamber',()=>{
 state().selectWorld('dsa');state().start(false,'learning');let b:Body={position:[...SPAWN],velocityY:0,grounded:true,heading:0,moving:false,running:false};let walked=0;
 for(const site of sitesFor('dsa')){
  const walls=worldColliders('dsa',completedTopics(state().universe)),path=findPath(b.position,site.position,walls);assert.ok(path.length);
  for(const waypoint of path){for(let i=0;i<700&&Math.hypot(b.position[0]-waypoint[0],b.position[2]-waypoint[2])>.3;i++){
   b=stepBody(b,{x:waypoint[0]-b.position[0],z:waypoint[2]-b.position[2],yaw:0,run:true,jump:false,boost:false},1/60,walls,(x,z)=>terrainHeight('dsa',x,z));walked++;}}
  state().updatePosition([...b.position]);state().openPuzzle(site.id);assert.equal(state().activePuzzle,site.id);for(const a of commands(site.id))state().puzzleAction(a);assert.ok(state().universe.puzzles[site.id]?.done);state().closePuzzle();
 }
 assert.ok(walked>1000);assert.equal(state().universe.puzzles.graph?.done,true);assert.ok(b.position[1]<-2.5);assert.equal(completedTopics(state().universe).length,8);
});
