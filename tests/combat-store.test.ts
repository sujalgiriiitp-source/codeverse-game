import {beforeEach,test} from 'node:test';
import assert from 'node:assert/strict';
import {COMBAT_SAVE_KEY,SAVE_KEY,emptyInventory,parseCombatSave,useGame} from '../src/game/store';
import {COMBAT_LOOT,COMBAT_CHALLENGES,CHALLENGES,type MissionId} from '../src/game/world';
import {damagePlayer,stepCombat} from '../src/game/combat/engine';
const memory=new Map<string,string>();
Object.defineProperty(globalThis,'localStorage',{value:{getItem:(k:string)=>memory.get(k)??null,setItem:(k:string,v:string)=>memory.set(k,v)},configurable:true});
const state=()=>useGame.getState();
function solve(id:MissionId){const c=COMBAT_CHALLENGES.find(c=>c.id===id)!;state().updatePosition(c.position);state().openChallenge(id);state().chooseAnswer(c.answer);state().submitAnswer();state().closeChallenge();}
beforeEach(()=>{memory.clear();state().start(true,'combat');});
test('combat pickup needs proximity and equips a real weapon without duplicating it',()=>{
 const l=COMBAT_LOOT.find(l=>l.kind==='plasma')!;assert.equal(state().pickup(l.id),false);state().updatePosition(l.position);assert.equal(state().pickup(l.id),true);assert.ok(state().combat.player.owned.includes('plasma'));assert.equal(state().pickup(l.id),false);assert.equal(state().inventory.plasma,1);state().useItem('plasma');assert.equal(state().inventory.plasma,1);
});
test('combat exploration does not require the Primary Key gate, but learning mode retains it',()=>{
 state().updatePosition(CHALLENGES[2].position);state().openChallenge('join');assert.equal(state().activeChallenge,'join');state().start(true,'learning');state().updatePosition(CHALLENGES[2].position);state().openChallenge('join');assert.equal(state().activeChallenge,null);
});
test('wrong answers teach the concept without granting a power',()=>{
 const c=CHALLENGES[2];state().updatePosition(c.position);state().openChallenge('join');state().chooseAnswer(1);state().submitAnswer();assert.equal(state().combat.player.owned.includes('logic'),false);assert.match(state().feedback,/matching|match/i);assert.equal(state().answerCorrect,false);
});
test('challenge rewards integrate shield, Logic Pulse, earned speed and normalization',()=>{
 solve('primary');assert.equal(state().shield,50);solve('join');assert.ok(state().combat.player.owned.includes('logic'));solve('index');assert.equal(state().inventory.boost,1);state().useItem('boost');assert.ok(state().combat.indexBoostActivated);assert.equal(state().inventory.boost,0);
 solve('normalization');assert.ok(state().combat.player.invulnerableUntil>state().combat.time);const count=state().inventory.boost;solve('index');assert.equal(state().inventory.boost,count);
});
test('ammo, Logic Boost and health packs update resources and consume one item',()=>{
 useGame.setState({inventory:{...emptyInventory(),ammo:1,logicBoost:1,health:1}});state().combat.player.health=50;state().useItem('ammo');assert.equal(state().combat.player.reserve,48);state().useItem('logicBoost');assert.equal(state().combat.player.energy,55);assert.ok(state().combat.player.logicUntil>0);state().useItem('health');assert.equal(state().health,80);assert.equal(state().inventory.health,0);
});
test('Revive Token is retained while alive and consumed only when revival starts',()=>{
 useGame.setState({inventory:{...emptyInventory(),revive:1}});state().selfRevive();assert.equal(state().inventory.revive,1);state().combat.player.invulnerableUntil=0;damagePlayer(state().combat,100);state().publishCombat();state().selfRevive();state().selfRevive();assert.equal(state().inventory.revive,0);
 for(let i=0;i<170;i++)stepCombat(state().combat,1/60,[]);state().publishCombat();assert.equal(state().combat.player.status,'alive');assert.equal(state().health,60);
});
test('separate save schemas preserve Phase 1 progress and restore Phase 2 gear',()=>{
 solve('join');state().toLobby();assert.ok(memory.has(COMBAT_SAVE_KEY));state().start(true,'learning');solve('primary');assert.ok(memory.has(SAVE_KEY));const learning=memory.get(SAVE_KEY);
 state().start(false,'combat');assert.ok(state().solved.includes('join'));assert.ok(state().combat.player.owned.includes('logic'));assert.equal(memory.get(SAVE_KEY),learning);state().start(false,'learning');assert.deepEqual(state().solved,['primary']);
});
test('malformed combat saves reject unknown data and bound energy, ammo and inventory',()=>{
 assert.equal(parseCombatSave('null'),null);assert.equal(parseCombatSave('{"version":1}'),null);
 const s=parseCombatSave(JSON.stringify({version:2,solved:['join','bogus'],collected:['blaster-01','bogus'],owned:['logic','fake'],completed:['assault'],inventory:{ammo:999},energy:Infinity,magazine:999,reserve:-20}));
 assert.deepEqual(s?.solved,['join']);assert.deepEqual(s?.completed,[]);assert.deepEqual(s?.owned,['logic']);assert.equal(s?.energy,0);assert.equal(s?.magazine,12);assert.equal(s?.inventory.ammo,20);
});
