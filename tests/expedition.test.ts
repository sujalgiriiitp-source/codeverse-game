import {beforeEach,test} from 'node:test';
import assert from 'node:assert/strict';
import {useGame,canRecharge} from '../src/game/store';
import {newUniverse,universeXP} from '../src/game/universe/progress';
import {getSite} from '../src/game/universe/worlds';
import {missionById,SPAWN} from '../src/game/world';
import {restoreOperations,stepCombat} from '../src/game/combat/engine';
import {waypoint,bearing} from '../src/game/waypoint';
import {mouseActions} from '../src/game/input';

const memory=new Map<string,string>();
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:(key:string)=>memory.get(key)??null,
  setItem:(key:string,item:string)=>memory.set(key,item)
}});
const game=useGame.getState;
beforeEach(()=>{
  memory.clear();
  useGame.setState({screen:'lobby',world:'dbms',universe:newUniverse()});
  game().start(true,'combat');
});

test('mouse button chords release fire and aim independently',()=>{
  assert.deepEqual(mouseActions(3,true),{fire:true,aim:true,dragging:true});
  assert.deepEqual(mouseActions(2,true),{fire:false,aim:true,dragging:true});
  assert.deepEqual(mouseActions(1,true),{fire:true,aim:false,dragging:false});
  assert.deepEqual(mouseActions(0,true),{fire:false,aim:false,dragging:false});
  assert.deepEqual(mouseActions(1,false),{fire:false,aim:false,dragging:true});
});

test('continue is local to the selected world and DBMS mode',()=>{
  game().toLobby();
  game().selectWorld('dsa');
  assert.equal(game().hasSave,false);
  game().start(false,'learning');
  game().toLobby();
  game().selectWorld('os');
  game().setMode('combat');
  assert.equal(game().hasSave,false);
  game().selectWorld('dsa');
  assert.equal(game().hasSave,true);
  game().selectWorld('dbms');
  assert.equal(game().hasSave,true);
  game().setMode('learning');
  assert.equal(game().hasSave,false);
});

test('starting a learning expedition does not erase an equipped combat weapon',()=>{
  assert.ok(game().pickup('blaster-01'));
  game().toLobby();
  game().start(true,'learning');
  game().toLobby();
  game().start(false,'combat');
  assert.ok(game().combat.player.owned.includes('blaster'));
});

test('compass rotates relative to the camera and follows the current task',()=>{
  assert.equal(bearing(SPAWN,[0,0,0],0),0);
  assert.equal(bearing(SPAWN,[1,0,17],-Math.PI/2),0);
  assert.deepEqual(waypoint(game()),[-.8,0,16.5]);
  game().pickup('blaster-01');
  assert.deepEqual(waypoint(game()),missionById('primary').position);
  game().toLobby();
  game().selectWorld('os');
  game().start(true,'learning');
  game().updatePosition([12,0,11]);
  assert.deepEqual(waypoint(game()),getSite('scheduling').position);
});

test('a spent boost never locks the final escape after checkpoint restoration',()=>{
  const c=game().combat;
  restoreOperations(c,['defender','assault']);
  c.collected=3;
  c.solved=['primary','join','index'];
  useGame.setState({solved:[...c.solved],collected:['boost-01','boost-02','boost-03']});
  c.player.owned=['blaster'];
  assert.equal(canRecharge(game()),false);
  game().updatePosition(missionById('index').position);
  assert.equal(canRecharge(game()),true);
  game().publishCombat();
  const xp=universeXP(game().universe);
  game().interact();
  assert.equal(canRecharge(game()),false);
  assert.equal(game().inventory.boost,0);
  assert.equal(universeXP(game().universe),xp);
  stepCombat(c,.05,[]);
  assert.equal(c.operations[2].status,'active');
  assert.deepEqual(waypoint(game()),[0,0,-29]);
});
