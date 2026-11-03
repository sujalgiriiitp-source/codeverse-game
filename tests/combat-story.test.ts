import {test} from 'node:test';
import assert from 'node:assert/strict';
import {availableColliders,COMBAT_CHALLENGES,COMBAT_LOOT,type V3} from '../src/game/world';
import {stepBody,type Body} from '../src/game/physics';
import {activateSpeed,beginRevive,createCombat,firePlayer,rewardConcept,stepCombat,unlockWeapon,useEMP} from '../src/game/combat/engine';
import {distance,findPath,visible} from '../src/game/combat/navigation';

test('complete all three combat missions using movement, real projectiles and learned powers',()=>{
 const c=createCombat('easy'),walls=availableColliders(['primary']);
 let body:Body={position:[...c.player.position],velocityY:0,grounded:true,heading:Math.PI,moving:false,running:false};
 let tokens=1,startedRevive=false,shots=0;
 function frame(target?:V3){
  if(c.player.status==='dead')assert.fail('story bot died');
  if(c.player.status==='knocked'&&!startedRevive){assert.ok(tokens,'no recovery token left');tokens--;assert.ok(beginRevive(c));startedRevive=true;}
  if(c.player.status==='alive'){
   startedRevive=false;
   const enemies=c.enemies.filter(e=>e.active&&e.state!=='dead'&&visible([body.position[0],1.35,body.position[2]],[e.position[0],1.15,e.position[2]],walls)).sort((a,b)=>distance(a.position,body.position)-distance(b.position,body.position));
   const e=enemies[0];if(e&&distance(body.position,e.position)<30){if(firePlayer(c,[e.position[0]-body.position[0],-.2,e.position[2]-body.position[2]]))shots++;}
   if(c.player.shield<15&&c.player.energy>=40)useEMP(c);
   const dx=target?target[0]-body.position[0]:0,dz=target?target[2]-body.position[2]:0,length=Math.hypot(dx,dz);
   body=stepBody(body,{x:length>.3?dx/length:0,z:length>.3?dz/length:0,yaw:0,run:true,jump:false,boost:c.player.speedUntil>c.time},1/60,walls);
   c.player.position=[...body.position];
  }
  stepCombat(c,1/60,walls);
 }
 function go(target:V3){
  const path=findPath(body.position,target,walls);assert.ok(path.length,`route missing for ${target}`);
  for(const point of path){let i=0;while(distance(body.position,point)>.6&&i++<1800)frame(point);assert.ok(distance(body.position,point)<.8,`stuck at ${body.position} en route to ${point}`);}
 }
 const blaster=COMBAT_LOOT.find(l=>l.kind==='blaster')!;go(blaster.position);assert.ok(distance(body.position,blaster.position)<2.8);unlockWeapon(c,'blaster');c.collected++;
 for(const id of ['shield-01','revive-01']){const loot=COMBAT_LOOT.find(l=>l.id===id)!;go(loot.position);assert.ok(distance(body.position,loot.position)<2.8);c.collected++;if(loot.kind==='shield')c.player.shield=50;}
 go(COMBAT_CHALLENGES[0].position);rewardConcept(c,'primary');
 for(let i=0;i<60*80&&c.operations[0].status!=='complete';i++)frame();
 assert.equal(c.operations[0].status,'complete',`defense failed: ${JSON.stringify(c.operations[0])}, terminal ${c.terminalHealth}`);
 go(COMBAT_CHALLENGES.find(x=>x.id==='join')!.position);rewardConcept(c,'join');
 for(let i=0;i<60*80&&c.operations[1].status!=='complete';i++)frame();
 assert.equal(c.operations[1].status,'complete');assert.ok(c.player.owned.includes('logic'));
 go(COMBAT_CHALLENGES.find(x=>x.id==='index')!.position);rewardConcept(c,'index');activateSpeed(c);frame();assert.equal(c.operations[2].status,'active');
 go([0,0,-29]);for(let i=0;i<5;i++)frame();
 assert.ok(c.operations.every(o=>o.status==='complete'));assert.ok(c.kills>=6);assert.ok(shots>=18);assert.ok(c.player.health>0);
 console.log(`CPU story evidence: ${shots} fired bolts, ${c.kills} defeated sentinels, ${c.player.deaths} knock(s), ${c.time.toFixed(1)} simulation seconds. This is not rendered browser QA.`);
});
