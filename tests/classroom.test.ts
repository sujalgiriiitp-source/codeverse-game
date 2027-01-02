import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DROP_HEIGHT,dropMap,inviteKey,launchBlock,resolveDrop} from '../src/game/lobby/drop';
import {banners,claimLocal,devicePass,localCount,track} from '../src/game/lobby/pass';
import {landmarks} from '../src/game/curriculum/landmarks';
import {lesson} from '../src/components/lobby/Study';
import {terrainHeight} from '../src/game/universe/surfaces';
import {worldColliders} from '../src/game/universe/worlds';
import {spawnBody,stepBody,intersects} from '../src/game/physics';
import type {PartyInfo} from '../src/network/protocol';

test('squad codes trim paste whitespace and preserve base64url punctuation without accepting partial matches',()=>{
  assert.equal(inviteKey(' ab9_-cDF '),'AB9_-CDF');
  for(const s of ['1234567','123456789','<script>','A BCDEFG','A:B!0000'])assert.equal(inviteKey(s),'');
});

test('host cannot launch before the squad confirms the same goal',()=>{
  const player=(id:string)=>({id,username:id,level:1,xp:0,avatar:'jade' as const,ready:true,online:true});
  const p:PartyInfo={id:'team',leader:'a',privacy:'private',capacity:4,members:[player('a')]};
  assert.match(launchBlock(p,'a'),/Choose/);
  p.plan={landmark:'primary',mode:'learning',world:'dbms',revision:'one'};
  assert.match(launchBlock(p,'a'),/partner/);
  p.members.push(player('b'));
  assert.match(launchBlock(p,'b'),/host/);
  p.members[0].ready=false;
  assert.match(launchBlock(p,'a'),/ready/);
  p.members[0].ready=true;
  p.members[1].online=false;
  assert.match(launchBlock(p,'a'),/reconnect/);
  p.members[1].online=true;
  assert.equal(launchBlock(p,'a'),'');
});

for(const world of ['dbms','dsa','os'] as const)for(const mode of ['learning','combat'] as const){
  test(world+' '+mode+' · all real landmark columns land safely in solo and server geometry',()=>{
    const map=dropMap(world,mode);
    assert.equal(map.places.length,landmarks.filter(p=>p.world===world).length);
    for(const place of map.places){
      const target=resolveDrop({world,mode,landmark:place.id})!;
      assert.equal(target.slots.length,4);
      assert.ok(lesson(place,world).answer);
      for(const [i,[x,y,z]] of target.slots.entries()){
        assert.ok(Math.hypot(x-place.position[0],z-place.position[2])<6.1);
        assert.ok(target.slots.slice(0,i).every(p=>Math.hypot(x-p[0],z-p[2])>=1.6));
        for(const walls of [map.walls,worldColliders(world,['primary','array','linked'],true)]){
          assert.equal(walls.some(w=>intersects(x,z,w)),false,place.id);
          let b=spawnBody([x,y+DROP_HEIGHT,z]);b.grounded=false;b.dropFloor=y;
          for(let frame=0;frame<180&&!b.grounded;frame++)b=stepBody(b,{x:1,z:0,yaw:0,boost:true,jump:true,run:true},1/60,
            walls,(x,z)=>terrainHeight(world,x,z),'free');
          assert.deepEqual(b.position,[x,y,z]);
          assert.equal(b.grounded,true);assert.equal(b.dropFloor,undefined);
        }
      }
    }
  });
}

test('unknown or cross-zone landmarks, exits and arena drops cannot select spawns',()=>{
  for(const landmark of ['array','spawn','exit','__proto__',''])assert.equal(resolveDrop({world:'dbms',mode:'learning',landmark}),undefined);
  assert.equal(resolveDrop({world:'dbms',mode:'arena' as never,landmark:'primary'}),undefined);
});

test('pass counts distinct lessons, never pickup or combat records, and shows each threshold',()=>{
  assert.equal(localCount(['dbms:primary','dbms:primary','topic:stack','loot:shield','combat:kill','topic:unknown'],2),4);
  for(const [i,t] of banners.entries()){
    const a=track({count:t.at-1,claimed:[]});
    assert.equal(a.tier,i);assert.equal(a.remaining,1);assert.equal(a.next?.badge,t.badge);
    assert.equal(track({count:t.at,claimed:[]}).tier,i+1);
  }
  assert.equal(track({count:100,claimed:[]}).remaining,0);
});

test('device claims survive a new read, cannot repeat, and highest claimed banner stays equipped',()=>{
  const values=new Map<string,string>();
  const store={getItem:(k:string)=>values.get(k)??null,setItem:(k:string,v:string)=>{values.set(k,v);}};
  assert.throws(()=>claimLocal(store,0,'First Light'),/lessons/);
  assert.throws(()=>claimLocal(store,30,'fake'),/lessons/);
  claimLocal(store,3,'Circuit Scout');claimLocal(store,3,'First Light');
  assert.throws(()=>claimLocal(store,3,'First Light'),/Already/);
  assert.equal(values.size,2);
  assert.equal(track(devicePass(store,3)).worn?.badge,'Circuit Scout');
  assert.throws(()=>claimLocal({...store,setItem(){throw Error('quota');}},6,'Data Diver'),/quota/);
  assert.equal(devicePass(store,6).claimed.length,2);
});
