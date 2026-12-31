import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createGameServer} from '../server/server';
import {openDatabase,type Database} from '../server/db';
import {register} from '../server/auth';
import {Social} from '../server/social';
import {ArenaSimulation} from '../server/arena/simulation';
import {judgeArena,arenaChallenges} from '../server/arena/challenges';
import {ARENA_WALLS,ARENA_SPAWNS,ARENA_TERMINALS} from '../src/game/arena/map';
import type {ArenaSettings} from '../src/game/arena/protocol';
import {intersects} from '../src/game/physics';
import {unlockWeapon,damagePlayer} from '../src/game/combat/engine';
import type {V3} from '../src/game/world';
const settings:ArenaSettings={partySize:1,duration:'quick',topic:'all',difficulty:'beginner',startsAt:0,autoStart:false};
async function arena(count=2,size=1,timing={countdown:.05,landing:.05,duration:600},database?:Database){
 const db=database??await openDatabase(undefined,'memory://'),social=new Social(db,()=>true),events:{type:string;payload:unknown}[]=[],id=randomUUID();
 const sessions=[];for(let n=0;n<count;n++)sessions.push(await register(db,'Arena'+n,'Long-arena-test-password!'));
 await db.query("INSERT INTO game_rooms(id,owner,name,world,topic,mode,privacy,capacity,invite_code) VALUES($1,$2,'Arena test','dbms','all','arena','private',$3,$4)",[id,sessions[0].profile.id,count,id.slice(0,10)]);
 const config={...settings,partySize:size as 1|2|3|4};await db.query('INSERT INTO arena_matches(id,organizer,settings) VALUES($1,$2,$3)',[id,sessions[0].profile.id,JSON.stringify(config)]);
 const room=new ArenaSimulation({id,owner:sessions[0].profile.id,name:'Arena test',world:'dbms',topic:'all',mode:'arena',privacy:'private',capacity:count,count:0,status:'waiting'},db,social,(type,payload)=>events.push({type,payload}),config,timing);
 for(let n=0;n<count;n+=size)room.assign(sessions.slice(n,n+size).map(s=>s.profile.id),'team-'+n);
 for(const s of sessions){const p=await room.add(s.profile);p.ready=true;}return {db,social,room,sessions,events,ids:sessions.map(s=>s.profile.id)};
}
function advance(room:ArenaSimulation,seconds:number){for(let i=0;i<Math.ceil(seconds/.05);i++)room.tick();}
function position(room:ArenaSimulation,id:string,p:V3){const player=room.player(id);player.body.position=[...p];player.combat.player.position=[...p];player.combat.player.invulnerableUntil=0;}
async function start(room:ArenaSimulation){room.start(room.info.owner);advance(room,.15);assert.equal(room.phase,'active');}
test('arena landmarks, entrances and spawn points fit the existing movement bounds',()=>{
 assert.equal(ARENA_TERMINALS.length,12);assert.equal(new Set(ARENA_TERMINALS.map(t=>t.topic)).size,3);
 for(const s of ARENA_SPAWNS)assert.equal(ARENA_WALLS.some(w=>intersects(s[0],s[2],w)),false);
 assert.equal(ARENA_WALLS.some(w=>intersects(-18,10,w)),false,'SQL building has a traversable entrance');
});
test('bounded coding validators cover all challenge types without arbitrary execution',()=>{
 const correct:Record<string,string>={key:'students.id',join:'SELECT s.name, m.score FROM students s INNER JOIN marks m ON s.id = m.student_id',index:'CREATE INDEX i ON marks(score)',array:'2',sort:'SORT ASC 4 1 3 2',bfs:'A B C D E',stack:'A',search:'3 5 4',rr:'P1 P2 P1 P1',paging:'317',deadlock:'ORDER R1 R2',mutex:'LOCK A; ADD A; UNLOCK A; LOCK B; ADD B; UNLOCK B'};
 for(const [id,source] of Object.entries(correct)){assert.equal(judgeArena(id,source).correct,true,id);assert.equal(judgeArena(id,'wrong').correct,false,id);}
 assert.equal(judgeArena('mutex','LOCK A; ADD B; UNLOCK A; LOCK B; ADD B; UNLOCK B').correct,false);
 assert.equal(judgeArena('sort','process.exit()').correct,false);assert.equal(judgeArena('key','x'.repeat(2001)).correct,false);
 assert.ok(arenaChallenges('all','intermediate').length<arenaChallenges().length);
});
test('ready checks, exact opposing teams, countdown, landing and cancelled unauthorized actions',async()=>{
 const {db,room,ids}=await arena(4,2);try{
  room.player(ids[3]).ready=false;assert.throws(()=>room.start(ids[0]),/ready/);room.player(ids[3]).ready=true;
  assert.throws(()=>room.start(ids[1]),/organizer/);room.settings.startsAt=Date.now()+60000;assert.throws(()=>room.start(ids[0]),/scheduled/);room.settings.startsAt=0;
  room.start(ids[0]);assert.equal(room.phase,'countdown');assert.throws(()=>room.start(ids[0]),/already/);advance(room,.15);assert.equal(room.phase,'active');
  await assert.rejects(room.action(ids[0],'recover',{}),/Unsupported/);await assert.rejects(room.action(ids[0],'damage',{damage:999}),/Unsupported/);
 }finally{await db.close();}
});
test('competitive gear is fresh; globally claimed loot cannot duplicate or overwrite personal inventory',async()=>{
 const {db,room,ids}=await arena();try{
  await db.query('UPDATE player_inventory SET state=$2 WHERE user_id=$1',[ids[0],JSON.stringify({owned:['logic'],inventory:{shield:99}})]);
  await start(room);position(room,ids[0],[-20,0,18]);position(room,ids[1],[-20,0,18]);
  await room.action(ids[0],'pickup',{id:'arena-blaster-0'});await assert.rejects(room.action(ids[1],'pickup',{id:'arena-blaster-0'}),/available/);
  assert.deepEqual(room.player(ids[0]).combat.player.owned,['blaster']);await room.persist(ids[0]);
  assert.deepEqual((await db.query('SELECT state FROM player_inventory WHERE user_id=$1',[ids[0]])).rows[0].state,{owned:['logic'],inventory:{shield:99}});
 }finally{await db.close();}
});
test('real projectiles validate cover, cooldown, shield absorption and Solo victory',async()=>{
 const {db,room,ids}=await arena();try{
  await start(room);position(room,ids[0],[0,0,0]);position(room,ids[1],[0,0,-4]);const a=room.player(ids[0]),b=room.player(ids[1]);unlockWeapon(a.combat,'blaster');b.combat.player.shield=30;
  await room.action(ids[0],'fire',{direction:[0,0,-1]});await room.action(ids[0],'fire',{direction:[0,0,-1]});assert.equal(room.encounter.projectiles.filter(p=>p.active).length,1);
  advance(room,.2);assert.equal(b.combat.player.shield,10);assert.equal(b.combat.player.health,100);
  for(let n=0;n<7&&room.phase!=='complete';n++){advance(room,.35);await room.action(ids[0],'fire',{direction:[0,0,-1]});advance(room,.2);}
  assert.equal(room.phase,'complete');assert.equal(room.winner,room.assignments.get(ids[0]));assert.equal(b.combat.player.status,'dead');assert.equal(room.scores.get(ids[0])!.kills,1);assert.equal(room.scores.get(ids[1])!.placement,2);
  await room.checkCompletion();await room.checkCompletion();assert.equal((await db.query('SELECT status,winner FROM arena_matches WHERE id=$1',[room.info.id])).rows[0].status,'complete');
 }finally{await db.close();}
});
test('cover stops a projectile; friendly fire does not damage a squad member',async()=>{
 const {db,room,ids}=await arena(4,2);try{
  await start(room);position(room,ids[0],[-7,0,16]);position(room,ids[2],[-7,0,8]);position(room,ids[1],[-7,0,14]);unlockWeapon(room.player(ids[0]).combat,'blaster');
  await room.action(ids[0],'fire',{direction:[0,0,-1]});advance(room,.5);
  assert.equal(room.player(ids[1]).combat.player.health,100);assert.equal(room.player(ids[2]).combat.player.health,100);
 }finally{await db.close();}
});
test('team knock and range-validated revive; walking away cancels before completion; squad wipe eliminates',async()=>{
 const {db,room,ids}=await arena(4,2);try{
  await start(room);position(room,ids[0],[0,0,0]);position(room,ids[1],[1,0,0]);position(room,ids[2],[0,0,-4]);position(room,ids[3],[1,0,-4]);
  damagePlayer(room.player(ids[1]).combat,1000);advance(room,.05);assert.equal(room.player(ids[1]).combat.player.status,'knocked');
  await assert.rejects(room.action(ids[2],'revive',{target:ids[1]}),/teammate/);
  await room.action(ids[0],'revive',{target:ids[1]});advance(room,2.4);position(room,ids[0],[12,0,0]);advance(room,.2);assert.equal(room.player(ids[1]).combat.player.status,'knocked');assert.equal(room.player(ids[1]).combat.player.reviving,false);
  position(room,ids[0],[0,0,0]);await room.action(ids[0],'revive',{target:ids[1]});advance(room,2.6);assert.equal(room.player(ids[1]).combat.player.status,'alive');assert.equal(room.player(ids[1]).combat.player.health,60);
  room.player(ids[1]).combat.player.invulnerableUntil=0;damagePlayer(room.player(ids[0]).combat,1000);damagePlayer(room.player(ids[1]).combat,1000);advance(room,.05);
  assert.equal(room.phase,'complete');assert.equal(room.winner,room.assignments.get(ids[2]));assert.equal(room.scores.get(ids[0])!.placement,2);
 }finally{await db.close();}
});
test('first correct contested objective wins one advantage; each genuine contribution rewards XP once',async()=>{
 const {db,room,ids}=await arena();try{
  await start(room);position(room,ids[0],[-18,0,7]);position(room,ids[1],[-17,0,7]);
  await assert.rejects(room.action(ids[0],'arenaAnswer',{objective:'key',source:'name'}),/does not match/);
  await Promise.all(ids.map(id=>room.action(id,'arenaAnswer',{objective:'key',source:'students.id'})));
  assert.equal(Object.keys(room.claims).length,1);assert.equal((await db.query('SELECT * FROM arena_objectives')).rows.length,1);
  assert.equal([...room.players.values()].filter(p=>p.combat.shieldUnlocked).length,1);
  await assert.rejects(room.action(ids[0],'arenaAnswer',{objective:'key',source:'students.id'}),/already/);
  assert.equal(Number((await db.query('SELECT xp FROM player_profiles WHERE user_id=$1',[ids[0]])).rows[0].xp),75);
  assert.equal(room.phase,'active','Solving never eliminates the opponent');
 }finally{await db.close();}
});
test('Knowledge Storm damages outside its authoritative radius and times out as a draw without XP-based wins',async()=>{
 const {db,room,ids}=await arena(2,1,{countdown:.05,landing:.05,duration:6});try{
  await start(room);position(room,ids[0],[25,0,20]);position(room,ids[1],[0,0,-5]);advance(room,3);assert.ok(room.player(ids[0]).combat.player.health<100);assert.ok(room.storm().radius<30);
  position(room,ids[0],[0,0,-5]);room.scores.get(ids[0])!.correct=99;advance(room,35);assert.equal(room.phase,'complete');assert.equal(room.winner,null);assert.match(room.reason,/draw/);
 }finally{await db.close();}
});
test('spectator and interest management reserve full teammate state and hide distant opponents',async()=>{
 const {db,room,ids}=await arena(4,2);try{
  await start(room);const snapshot=room.snapshot(ids[0]);assert.ok(snapshot.players.some(p=>p.id===ids[1]));assert.ok(!snapshot.players.some(p=>p.id===ids[2]));assert.equal(snapshot.enemies.length,0);
  await assert.rejects(room.action(ids[0],'arenaSpectate',{target:ids[2]}),/eliminated/);room.depart(ids[0],false);
  await room.action(ids[0],'arenaSpectate',{target:ids[2]});assert.equal(room.snapshot(ids[0]).arena!.spectating,ids[2]);
 }finally{await db.close();}
});
test('objective claim, submission and XP rollback together on a failed reward write',async()=>{
 const {db,room,ids}=await arena();const transaction=db.transaction.bind(db);let fail=true;
 try{await start(room);position(room,ids[0],[-18,0,7]);
  db.transaction=fn=>transaction(tx=>fn({query:async(text,values)=>{if(fail&&text.includes('UPDATE player_profiles SET xp'))throw Error('injected reward failure');return tx.query(text,values);}}));
  await assert.rejects(room.action(ids[0],'arenaAnswer',{objective:'key',source:'students.id'}),/injected/);
  assert.deepEqual(room.claims,{});assert.equal(room.scores.get(ids[0])!.correct,0);assert.equal((await db.query('SELECT * FROM arena_submissions')).rows.length,0);assert.equal((await db.query('SELECT * FROM arena_objectives')).rows.length,0);
  fail=false;await room.action(ids[0],'arenaAnswer',{objective:'key',source:'students.id'});assert.equal(room.scores.get(ids[0])!.xp,75);
 }finally{db.transaction=transaction;await db.close();}
});
test('all four party configurations require complete opposing teams and preserve squad placement',async()=>{
 for(const size of [1,2,3,4]){const {db,room,ids}=await arena(size*2,size);try{await start(room);for(const id of ids.slice(0,size))room.depart(id,false);assert.equal(room.phase,'complete');assert.equal(room.winner,room.assignments.get(ids[size]));for(const id of ids.slice(size))assert.equal(room.scores.get(id)!.placement,1);}finally{await db.close();}}
});
test('competitive history and XP survive disk reopen; restart cancels unfinished matches without an invented placement',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'codeverse-arena-persist-'));let db:Database|undefined;
 try{db=await openDatabase(undefined,directory);const {room,ids}=await arena(2,1,{countdown:.05,landing:.05,duration:600},db);await start(room);position(room,ids[0],[-18,0,7]);await room.action(ids[0],'arenaAnswer',{objective:'key',source:'students.id'});room.depart(ids[1],false);await room.checkCompletion();
  const unfinished=randomUUID();await db.query("INSERT INTO game_rooms(id,owner,name,world,topic,mode,privacy,capacity,invite_code) VALUES($1,$2,'Interrupted','dbms','all','arena','private',2,$3)",[unfinished,ids[0],unfinished.slice(0,10)]);await db.query("INSERT INTO arena_matches(id,organizer,settings,status) VALUES($1,$2,$3,'active')",[unfinished,ids[0],JSON.stringify(settings)]);await db.close();db=undefined;
  const server=await createGameServer({dataDir:directory,origins:['http://localhost:5173']});try{assert.equal(Number((await server.db.query('SELECT xp FROM player_profiles WHERE user_id=$1',[ids[0]])).rows[0].xp),75);assert.equal((await server.db.query('SELECT status FROM arena_matches WHERE id=$1',[room.info.id])).rows[0].status,'complete');const cancelled=(await server.db.query('SELECT status,winner FROM arena_matches WHERE id=$1',[unfinished])).rows[0];assert.equal(cancelled.status,'cancelled');assert.equal(cancelled.winner,null);}finally{await server.close();}
 }finally{if(db)await db.close();await rm(directory,{recursive:true,force:true});}
});
test('database namespace configuration rejects unsafe or ambiguous targets before connecting',async()=>{
 await assert.rejects(openDatabase(undefined,'memory://',{schema:'public',seedAccountSchema:'public'}),/distinct/);
 await assert.rejects(openDatabase(undefined,'memory://',{schema:'bad-schema'}),/Invalid database schema/);
 await assert.rejects(openDatabase(undefined,'memory://',{schema:'codeverse_phase5'}),/external PostgreSQL/);
});

test('arena cover supports a server-validated mantle and suppresses firing until landing',async()=>{
 const {db,room,ids}=await arena();
 try {
  await start(room);
  const id=ids[0], player=room.player(id);
  unlockWeapon(player.combat,'blaster');
  position(room,id,[-7,0,13.5]);
  for(let tick=0;tick<24;tick++) {
   room.input(id,[1,2,3].map(offset=>({
    seq:player.ack+offset,
    input:{x:0,z:0,yaw:0,run:false,jump:tick===0&&offset===1},
   })));
   room.tick();
   if(tick===0) {
    assert.equal(player.body.traversal?.kind,'mantle');
    await assert.rejects(room.action(id,'fire',{direction:[0,0,-1]}),/Finish climbing/);
   }
  }
  assert.equal(player.body.position[1],1.5);
  assert.ok(player.body.grounded&&!player.body.traversal);
  await room.action(id,'fire',{direction:[0,0,-1]});
  assert.equal(room.encounter.projectiles.filter(bolt=>bolt.active).length,1);
 } finally {await db.close();}
});
