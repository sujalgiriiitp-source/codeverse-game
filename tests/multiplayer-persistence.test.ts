import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {openDatabase,type Database,type SQL} from '../server/db';
import {authenticate,profile,register} from '../server/auth';
import {Social} from '../server/social';
import {createGameServer} from '../server/server';
import {RoomSimulation} from '../server/simulation';
import {randomUUID} from 'node:crypto';
import type {RoomInfo} from '../src/network/protocol';
import {missionById} from '../src/game/world';

test('disk-backed PostgreSQL state survives restart: account, session, XP, inventory and lessons',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'codeverse-durable-'));let db=await openDatabase(undefined,dir);
 try{const auth=await register(db,'DurableExplorer','A-durable-learning-password!'),id=auth.profile.id,social=new Social(db,()=>false);
  await social.reward(id,'topic:array',300,{recap:'Zero-based indexed access.'});await db.query('UPDATE player_inventory SET state=$1 WHERE user_id=$2',[JSON.stringify({inventory:{ammo:2},owned:['blaster'],energy:40}),id]);await db.query('INSERT INTO learning_progress(user_id,topic,state,completed) VALUES($1,$2,$3,true)',[id,'array',JSON.stringify({id:'array',done:true})]);
  await db.close();db=await openDatabase(undefined,dir);assert.equal((await profile(db,id)).xp,300);assert.equal((await authenticate(db,auth.access)).userId,id);assert.equal(((await db.query('SELECT state FROM player_inventory WHERE user_id=$1',[id])).rows[0].state as any).inventory.ammo,2);assert.equal((await db.query('SELECT completed FROM learning_progress WHERE user_id=$1',[id])).rows[0].completed,true);
 }finally{await db.close();await rm(dir,{recursive:true,force:true});}
});
test('concurrent duplicate rewards award XP once; failed database transactions roll back',async()=>{
 const db=await openDatabase(undefined,'memory://');try{const auth=await register(db,'AtomicExplorer','A-transaction-learning-password!'),social=new Social(db,()=>false),id=auth.profile.id;const results=await Promise.all(Array.from({length:6},()=>social.reward(id,'team:one-round',600,{contribution:'SQL JOIN'})));assert.equal(results.filter(Boolean).length,1);assert.equal((await profile(db,id)).xp,600);
  await assert.rejects(db.transaction(async tx=>{await tx.query('UPDATE player_profiles SET xp=9999 WHERE user_id=$1',[id]);throw Error('Test rollback');}));assert.equal((await profile(db,id)).xp,600);
 }finally{await db.close();}
});
test('cooperative completion is atomic across teammates and retries after a database failure',async()=>{
 const db=await openDatabase(undefined,'memory://');try{const a=await register(db,'AtomicSquadA','An-atomic-squad-password!'),b=await register(db,'AtomicSquadB','An-atomic-squad-password!'),id=randomUUID();let fail=true;
  const transactional:Database={...db,transaction:<T>(fn:(sql:SQL)=>Promise<T>)=>db.transaction(tx=>fn({query:async<T extends Record<string,unknown>>(text:string,values?:unknown[])=>{if(fail&&text.startsWith('UPDATE player_profiles')&&values?.[1]===b.profile.id)throw Error('Injected write failure');return tx.query<T>(text,values);}}))};
  const social=new Social(transactional,()=>true),info:RoomInfo={id,name:'Atomic squad',owner:a.profile.id,world:'dbms',topic:'join',mode:'coop',privacy:'public',capacity:2,count:2,status:'active'};
  await db.query('INSERT INTO game_rooms(id,owner,name,world,topic,mode,privacy,capacity,invite_code,status) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',[id,a.profile.id,info.name,'dbms','join','coop','public',2,'ATOMIC123','active']);
  const events:string[]=[],room=new RoomSimulation(info,transactional,social,type=>events.push(type));room.mission={status:'active',kills:3,recap:'',tasks:[{id:'primary',title:'Key',assignedTo:a.profile.id,complete:true},{id:'join',title:'JOIN',assignedTo:b.profile.id,complete:true}]};room.encounter.kills=3;
  await assert.rejects(room.checkCompletion(),/Injected write failure/);assert.equal(room.mission.status,'active');assert.equal((await profile(db,a.profile.id)).xp,0);assert.equal((await profile(db,b.profile.id)).xp,0);assert.equal((await db.query('SELECT status FROM game_rooms WHERE id=$1',[id])).rows[0].status,'active');assert.equal(events.includes('missionComplete'),false);
  fail=false;await Promise.all([room.checkCompletion(),room.checkCompletion()]);await room.checkCompletion();assert.equal(room.mission.status,'complete');assert.equal((await profile(db,a.profile.id)).xp,600);assert.equal((await profile(db,b.profile.id)).xp,600);assert.equal(events.filter(e=>e==='missionComplete').length,1);
 }finally{await db.close();}
});
test('production refuses embedded development storage and wildcard origins',async()=>{
 await assert.rejects(createGameServer({dataDir:'memory://',production:true,origins:['https://example.test']}),/DATABASE_URL/);
 await assert.rejects(createGameServer({dataDir:'memory://',origins:['*']}),/explicit allowed/);
});
test('a failed lesson reward rolls back progress and stays retryable without poisoning runtime state',async()=>{
 const db=await openDatabase(undefined,'memory://');try{const auth=await register(db,'RetryableLesson','A-retryable-lesson-password!');let fail=true;
  const transactional:Database={...db,transaction:<T>(fn:(sql:SQL)=>Promise<T>)=>db.transaction(tx=>fn({query:async<T extends Record<string,unknown>>(text:string,values?:unknown[])=>{if(fail&&text.startsWith('INSERT INTO mission_results'))throw Error('Injected lesson reward failure');return tx.query<T>(text,values);}}))};
  const room=new RoomSimulation({id:randomUUID(),name:'Retryable lesson',owner:auth.profile.id,world:'dbms',topic:'primary',mode:'learning',privacy:'public',capacity:1,count:1,status:'waiting'},transactional,new Social(transactional,()=>true),()=>{}),player=await room.add(auth.profile);player.body.position=[...missionById('primary').position];
  await assert.rejects(room.learnDBMS(auth.profile.id,'primary',missionById('primary').answer),/Injected lesson/);assert.equal(player.solved.includes('primary'),false);assert.equal(player.combat.solved.includes('primary'),false);assert.equal((await db.query('SELECT 1 FROM learning_progress WHERE user_id=$1',[auth.profile.id])).rows.length,0);assert.equal((await profile(db,auth.profile.id)).xp,0);
  fail=false;await room.learnDBMS(auth.profile.id,'primary',missionById('primary').answer);await room.learnDBMS(auth.profile.id,'primary',missionById('primary').answer);assert.equal((await profile(db,auth.profile.id)).xp,250);assert.equal(player.solved.filter(topic=>topic==='primary').length,1);
 }finally{await db.close();}
});
test('Solo/Duo/Trio/Squad limits are enforced transactionally, including public party joins',async()=>{
 const db=await openDatabase(undefined,'memory://');try{const ids:string[]=[];for(let i=0;i<5;i++)ids.push((await register(db,'PartyUser'+i,'A-party-capacity-password!')).profile.id);const social=new Social(db,()=>false);
  for(const capacity of [1,2,3,4]){const party=(await social.createParty(ids[0],capacity,'public','dsa','array'))!;assert.equal((await social.publicParties(ids[4]))[0].topic,'array');for(let i=1;i<capacity;i++)await social.joinPublicParty(ids[i],party.id);await assert.rejects(social.joinPublicParty(ids[capacity],party.id),/full/);assert.equal((await social.party(ids[0]))?.members.length,capacity);for(let i=0;i<capacity;i++)await social.leaveParty(ids[i]);}
 }finally{await db.close();}
});
