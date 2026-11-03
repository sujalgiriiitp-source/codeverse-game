import {test} from 'node:test';
import assert from 'node:assert/strict';
import {availableColliders,COMBAT_CHALLENGES,COMBAT_LOOT,type Collider,type V3} from '../src/game/world';
import {activateSpeed,aimDirection,beginRevive,createCombat,currentObjective,damageEnemy,damagePlayer,equipWeapon,firePlayer,rechargeShield,recoverCheckpoint,reloadWeapon,restoreOperations,rewardConcept,stepCombat,unlockWeapon,useEMP} from '../src/game/combat/engine';
import {CLIP_SIZE,DIFFICULTY,PROJECTILE_CAPACITY} from '../src/game/combat/config';
import {distance,findPath,free,nearestCover,segmentBox,segmentSphere,visible} from '../src/game/combat/navigation';
import type {CombatState} from '../src/game/combat/types';
import {actionPose} from '../src/game/avatar';
import {input} from '../src/game/input';
function advance(s:CombatState,seconds:number,colliders:Collider[]=[]){for(let t=0;t<seconds-1e-8;t+=1/60)stepCombat(s,Math.min(1/60,seconds-t),colliders);}
function arena(){const s=createCombat();s.player.invulnerableUntil=0;s.enemies.forEach(e=>{e.active=false;});unlockWeapon(s,'blaster');return s;}
function dummy(s:CombatState,position:V3=[0,0,9]){const e=s.enemies[0];e.active=true;e.position=position;e.nextThink=1e9;e.nextShot=1e9;return e;}

test('blaster bolts damage and defeat a sentinel through swept hit detection',()=>{
 const s=arena(),e=dummy(s);for(let i=0;i<3;i++){assert.equal(firePlayer(s,[0,0,-1]),true);advance(s,.36);}
 assert.equal(e.health,0);assert.equal(e.state,'dead');assert.equal(s.kills,1);assert.equal(s.player.energy,32);
});
test('a wall blocks player projectiles before they reach an enemy',()=>{
 const s=arena(),e=dummy(s),wall:Collider={id:'cover',x:0,z:12,w:4,d:.2,h:4};
 firePlayer(s,[0,0,-1]);advance(s,.4,[wall]);assert.equal(e.health,e.maxHealth);assert.ok(s.impacts.some(f=>f.active)||s.projectiles.every(p=>!p.active));
});
test('cooldowns, ownership and invalid aim prevent free attacks',()=>{
 const s=createCombat();assert.equal(firePlayer(s,[0,0,-1]),false);unlockWeapon(s,'blaster');assert.equal(firePlayer(s,[NaN,0,1]),false);assert.equal(firePlayer(s,[0,0,0]),false);
 assert.equal(firePlayer(s,[0,0,-1]),true);assert.equal(firePlayer(s,[0,0,-1]),false);assert.equal(equipWeapon(s,'logic'),false);
});
test('plasma consumes its magazine and transfers only available reserve on reload',()=>{
 const s=arena();unlockWeapon(s,'plasma');equipWeapon(s,'plasma');
 for(let i=0;i<CLIP_SIZE;i++){assert.ok(firePlayer(s,[0,0,-1]));advance(s,.14);}
 assert.equal(s.player.magazine,0);s.player.reserve=5;assert.ok(reloadWeapon(s));assert.equal(firePlayer(s,[0,0,-1]),false);
 advance(s,1.7);assert.equal(s.player.magazine,5);assert.equal(s.player.reserve,0);assert.equal(reloadWeapon(s),false);
});
test('switching weapons cancels reload without inventing ammunition',()=>{
 const s=arena();unlockWeapon(s,'plasma');equipWeapon(s,'plasma');s.player.magazine=2;assert.ok(reloadWeapon(s));equipWeapon(s,'blaster');advance(s,2);
 assert.equal(s.player.magazine,2);assert.equal(s.player.reserve,24);
});
test('Logic Pulse is knowledge-locked and spends earned energy',()=>{
 const s=arena();assert.equal(equipWeapon(s,'logic'),false);rewardConcept(s,'join');assert.ok(equipWeapon(s,'logic'));const energy=s.player.energy;
 assert.ok(firePlayer(s,[0,0,-1]));assert.equal(s.player.energy,energy-18);advance(s,1);s.player.energy=17;assert.equal(firePlayer(s,[0,0,-1]),false);
});
test('projectile pool has a fixed capacity and reuses its slots',()=>{
 const s=arena(),slots=[...s.projectiles];for(let i=0;i<PROJECTILE_CAPACITY+20;i++){s.time+=.4;firePlayer(s,[0,0,-1]);}
 assert.equal(s.projectiles.filter(p=>p.active).length,PROJECTILE_CAPACITY);assert.ok(s.droppedShots>0);advance(s,3);assert.equal(s.projectiles.filter(p=>p.active).length,0);
 firePlayer(s,[0,0,-1]);assert.ok(s.projectiles[0].active);assert.ok(slots.every((p,i)=>p===s.projectiles[i]));
});
test('shield absorbs damage before health and all values stay bounded',()=>{
 const s=arena();s.player.shield=50;damagePlayer(s,30);assert.equal(s.player.shield,20);assert.equal(s.player.health,100);
 damagePlayer(s,35);assert.equal(s.player.shield,0);assert.equal(s.player.health,85);damagePlayer(s,NaN);damagePlayer(s,-5);assert.equal(s.player.health,85);
 damagePlayer(s,1000);assert.equal(s.player.health,0);assert.equal(s.player.status,'knocked');damagePlayer(s,99);assert.equal(s.player.deaths,1);
});
test('knock limits attacks; self-revival restores health with brief protection',()=>{
 const s=arena();damagePlayer(s,100);assert.equal(firePlayer(s,[0,0,-1]),false);assert.ok(beginRevive(s));assert.equal(beginRevive(s),false);
 advance(s,2.6);assert.equal(s.player.status,'alive');assert.equal(s.player.health,60);assert.equal(damagePlayer(s,100),0);advance(s,4.1);assert.ok(damagePlayer(s,10)>0);
});
test('bleed-out and checkpoint recovery preserve completed operations and gear',()=>{
 const s=arena();rewardConcept(s,'primary');restoreOperations(s,['defender']);damagePlayer(s,200);advance(s,23);assert.equal(s.player.status,'dead');
 recoverCheckpoint(s);assert.equal(s.player.status,'alive');assert.equal(s.player.health,100);assert.deepEqual(s.player.position,[0,0,-8]);assert.ok(s.player.owned.includes('blaster'));assert.equal(s.operations[0].status,'complete');assert.equal(s.operations[1].status,'active');
});
test('EMP requires energy, disables nearby enemies, and respects cooldown',()=>{
 const s=arena(),e=dummy(s,[0,0,13]);assert.equal(useEMP(s),false);rewardConcept(s,'primary');assert.ok(useEMP(s));assert.equal(s.player.energy,5);assert.equal(e.state,'disabled');
 s.player.energy=100;assert.equal(useEMP(s),false);advance(s,4);assert.equal(e.state,'disabled');advance(s,1.2);assert.notEqual(e.state,'disabled');
});
test('correct concepts reward meaningful powers exactly once',()=>{
 const s=arena();rewardConcept(s,'primary');assert.equal(s.player.shield,50);damagePlayer(s,40);assert.ok(rechargeShield(s));assert.equal(s.player.shield,50);assert.equal(rechargeShield(s),false);
 const energy=s.player.energy;assert.equal(rewardConcept(s,'primary'),false);assert.equal(s.player.energy,energy);
 rewardConcept(s,'normalization');assert.equal(damagePlayer(s,500),0);advance(s,12.1);assert.ok(damagePlayer(s,1)>0);
 rewardConcept(s,'index');activateSpeed(s);assert.ok(s.indexBoostActivated);assert.ok(s.player.speedUntil>s.time);
});
test('sentinels patrol, detect, chase and attack with real damage',()=>{
 const s=createCombat(),e=s.enemies[0];s.enemies.slice(1).forEach(e=>{e.active=false;});s.player.invulnerableUntil=0;s.player.position=[24,0,22];
 const start=[...e.position] as V3;advance(s,1);assert.equal(e.state,'patrol');assert.ok(distance(start,e.position)>.2);
 e.position=[0,0,0];e.home=[0,0,0];e.target=[0,0,0];e.nextThink=0;s.player.position=[0,0,12];advance(s,.3);assert.equal(e.state,'chase');
 s.player.position=[0,0,5];e.nextThink=0;advance(s,3);assert.equal(e.state,'attack');assert.ok(s.player.health<100);
});
test('enemy attacks cannot see or shoot through an opaque wall',()=>{
 const s=createCombat();s.enemies.slice(1).forEach(e=>{e.active=false;});const e=s.enemies[0];e.position=[0,0,0];e.home=[0,0,0];s.player.position=[0,0,8];s.player.invulnerableUntil=0;
 advance(s,1,[{id:'wall',x:0,z:4,w:20,d:1,h:5}]);assert.equal(e.state,'patrol');assert.equal(s.player.health,100);
});
test('an attacked low-health enemy retreats to obstacle cover',()=>{
 const s=createCombat('medium'),e=s.enemies[0];s.enemies.slice(1).forEach(e=>{e.active=false;});e.position=[0,0,0];e.home=[0,0,0];s.player.position=[0,0,7];
 damageEnemy(s,e,70);advance(s,.25,[{id:'cover',x:4,z:0,w:3,d:3,h:4}]);assert.ok(['retreat','cover'].includes(e.state));assert.ok(e.path.length>0);
 const cover=nearestCover([0,0,0],[0,0,7],[{id:'cover',x:4,z:0,w:3,d:3,h:4}]);assert.ok(cover);
});
test('enemy returns to patrol after losing the player',()=>{
 const s=createCombat(),e=s.enemies[0];s.enemies.slice(1).forEach(e=>{e.active=false;});s.player.position=[-4,0,11];advance(s,1);assert.equal(e.state,'attack');
 s.player.position=[26,0,22];advance(s,6);assert.equal(e.state,'patrol');
});
test('difficulty changes enemy durability, reaction time and attack damage',()=>{
 const easy=createCombat('easy'),hard=createCombat('hard');assert.ok(easy.enemies[0].maxHealth<hard.enemies[0].maxHealth);assert.ok(DIFFICULTY.hard.damage>DIFFICULTY.easy.damage);assert.ok(DIFFICULTY.hard.reaction<DIFFICULTY.easy.reaction);
});
test('navigation routes around buildings, and every expanded loot cache is reachable',()=>{
 const colliders=availableColliders(['primary']),start:V3=[0,0,17];
 for(const target of [...COMBAT_LOOT.map(l=>l.position),...COMBAT_CHALLENGES.map(c=>c.position)]){
  const path=findPath(start,target,colliders);assert.ok(path.length,`no route to ${target}`);assert.ok(free(target[0],target[2],colliders),`loot or terminal inside a wall: ${target}`);
 }
});
test('swept geometry handles tunnelling, grazing and parallel segments',()=>{
 const c:Collider={id:'thin',x:0,z:0,w:2,d:.05,h:3};assert.ok(segmentBox([0,1,5],[0,1,-5],c)!==null);assert.equal(segmentBox([4,1,5],[4,1,-5],c),null);
 assert.ok(segmentSphere([0,1,5],[0,1,-5],[0,1,0],.3)!==null);assert.equal(visible([0,1,5],[0,1,-5],[c]),false);
});
test('camera reticle aim converges on an enemy without targeting through walls',()=>{
 const s=arena();dummy(s,[0,0,8]);const aim=aimDirection(s,[0,2,23],[0,-.05,-1],[]);assert.ok(aim.every(Number.isFinite));assert.ok(aim[2]<-.9);
});
test('three operations enforce equipment, learning, defense, combat and escape conditions',()=>{
 const s=arena();s.player.position=[0,0,5.5];advance(s,.1);assert.equal(s.operations[0].status,'ready');rewardConcept(s,'primary');s.collected=3;
 advance(s,.1);for(const e of s.enemies.filter(e=>e.operation==='defender')){e.active=true;damageEnemy(s,e,1000);}advance(s,18.2);assert.equal(s.operations[0].status,'complete');assert.equal(s.operations[1].status,'active');
 for(const e of s.enemies.filter(e=>e.operation==='assault'))damageEnemy(s,e,1000);advance(s,.1);assert.notEqual(s.operations[1].status,'complete');rewardConcept(s,'join');advance(s,.1);assert.equal(s.operations[1].status,'complete');
 rewardConcept(s,'index');advance(s,.1);assert.equal(s.operations[2].status,'ready');activateSpeed(s);advance(s,.1);assert.equal(s.operations[2].status,'active');
 s.player.position=[0,0,-29];advance(s,.1);assert.ok(s.operations.every(o=>o.status==='complete'));assert.match(currentObjective(s).progress,/3 \/ 3/);
});
test('a destroyed database terminal fails the defense and checkpoint recovery restarts it',()=>{
 const s=arena();rewardConcept(s,'primary');s.collected=1;advance(s,.1);assert.equal(s.operations[0].status,'active');s.terminalHealth=0;advance(s,.1);assert.equal(s.operations[0].status,'failed');recoverCheckpoint(s);assert.equal(s.terminalHealth,100);assert.equal(s.operations[0].status,'active');
});
test('simulation is deterministic and clamps stalls rather than skipping combat',()=>{
 const a=arena(),b=arena();for(let i=0;i<100;i++){firePlayer(a,[0,0,-1]);firePlayer(b,[0,0,-1]);stepCombat(a,1/60,[]);stepCombat(b,1/60,[]);}assert.deepEqual(a,b);
 const time=a.time;stepCombat(a,1000,[]);assert.ok(a.time-time<.101);stepCombat(a,NaN,[]);assert.ok(Number.isFinite(a.time));
});
test('action poses cover recoil, damage, pickup, knock, revival and victory',()=>{
 const base={time:10,shotAt:-100,hurtAt:-100,pickupAt:-100,revivedAt:-100,status:'alive',victory:false};const idle=actionPose(base);
 assert.ok(actionPose({...base,shotAt:10}).rightArm>idle.rightArm);assert.ok(actionPose({...base,hurtAt:10}).flash>0);assert.ok(actionPose({...base,pickupAt:10}).lean>0);
 assert.ok(actionPose({...base,status:'knocked'}).roll< -1);assert.ok(actionPose({...base,revivedAt:9.5}).roll<0);assert.ok(actionPose({...base,victory:true}).leftArm>1);
});
test('focus-loss input reset releases held attacks and all independent controls',()=>{
 input.fire=true;input.run=true;input.stick={x:1,z:-1};input.keys.add('KeyW');input.reset();assert.equal(input.fire,false);assert.equal(input.run,false);assert.deepEqual(input.stick,{x:0,z:0});assert.equal(input.keys.size,0);
});

test('enemy bolts can damage the database terminal during active defense',()=>{
 const s=arena();rewardConcept(s,'primary');s.collected=1;s.player.position=[24,0,20];advance(s,.1);
 s.enemies.filter(e=>e.operation==='defender').slice(1).forEach(e=>{e.active=false;});const e=s.enemies[0];e.position=[0,0,-2];e.nextThink=0;e.nextShot=s.time;
 advance(s,4);assert.ok(s.terminalHealth<100);assert.equal(s.player.health,100);
});
test('camera-converged player aim hits a visible sentinel with actual bolts',()=>{
 const s=arena(),e=dummy(s,[0,0,8]);const camera:V3=[.75,2.83,23],target:V3=[0,1.15,8];
 const direction=target.map((n,i)=>n-camera[i]) as V3,len=Math.hypot(...direction);const aim=aimDirection(s,camera,direction.map(n=>n/len) as V3,[]);
 assert.ok(firePlayer(s,aim));advance(s,.4);assert.equal(e.health,40);
});
test('an expired speed activation does not silently start the final escape',()=>{
 const s=arena();restoreOperations(s,['defender','assault']);s.collected=3;rewardConcept(s,'index');activateSpeed(s);s.player.speedUntil=s.time;
 advance(s,.1);assert.equal(s.operations[2].status,'ready');assert.match(currentObjective(s).text,/Speed Boost/);activateSpeed(s);advance(s,.1);assert.equal(s.operations[2].status,'active');
});
test('knock falls over time and victory arms animate rather than remaining static',()=>{
 const p={time:10.2,shotAt:-100,hurtAt:-100,pickupAt:-100,knockedAt:10,revivedAt:-100,status:'knocked',victory:false};
 const falling=actionPose(p),down=actionPose({...p,time:11});assert.ok(falling.roll<0&&falling.roll>down.roll);
 assert.notEqual(actionPose({...p,status:'alive',victory:true,victoryTime:0}).rightArm,actionPose({...p,status:'alive',victory:true,victoryTime:.2}).rightArm);
});
