import {test} from 'node:test';
import assert from 'node:assert/strict';
import {passwordHash,passwordMatches,digest,Limiter} from '../server/auth';
import {runRestricted} from '../server/challenges';
import {DomainError} from '../server/db';
import {validMove,type NetworkPlayer} from '../src/network/protocol';
import {createPrediction,interpolatePlayer,reconcile} from '../src/network/prediction';
import {createCombat} from '../src/game/combat/engine';
import type {Body} from '../src/game/physics';
import {towerLiftHeight} from '../src/game/universe/surfaces';
test('passwords use unique salted scrypt hashes and reject wrong passwords',async()=>{
 const a=await passwordHash('Twelve-plus-characters!'),b=await passwordHash('Twelve-plus-characters!');assert.notEqual(a,b);assert.ok(!a.includes('Twelve'));assert.ok(await passwordMatches('Twelve-plus-characters!',a));assert.equal(await passwordMatches('wrong-password',a),false);assert.equal(await passwordMatches('anything','invalid'),false);assert.equal(digest('opaque').length,64);
});
test('rate limits allow sustained 20 Hz input and reject bursts in the right window',()=>{const l=new Limiter();for(let i=0;i<100;i++)l.take('input',30,1000,i*50);assert.throws(()=>{for(let i=0;i<40;i++)l.take('burst',30,1000,5000);},DomainError);l.take('burst',30,1000,6001);});
test('network movement rejects non-finite values and cannot accept coordinates as input',()=>{
 assert.equal(validMove({x:0,z:1,yaw:0,run:true,jump:false}),true);for(const x of [2,Infinity,NaN,'1'])assert.equal(validMove({x,z:0,yaw:0,run:false,jump:false}),false);assert.equal(validMove({position:[999,0,999]}),false);
});
test('reconciliation replays only acknowledged-later input through real collisions',()=>{
 const body:Body={position:[0,0,17],grounded:true,moving:false,running:false,velocityY:0,heading:0},commands=Array.from({length:12},(_,i)=>({seq:i+1,input:{x:1,z:0,yaw:0,run:false,jump:false,boost:false}}));
 const result=reconcile(body,commands,createPrediction({world:'os'}));
 // 70 ms accelerating from rest at 60 m/s², then 130 ms at 4.2 m/s.
 assert.ok(Math.abs(result.position[0]-.693)<.001);assert.equal(result.velocityX,4.2);assert.deepEqual(body.position,[0,0,17]);assert.ok(result.position[2]===17);
});
test('online reconciliation carries an earned Stack lift using room time',()=>{
 const time=7.85,body:Body={position:[-11,towerLiftHeight(time),0],grounded:true,moving:false,running:false,velocityY:0,heading:0},pending=Array.from({length:120},(_,i)=>({seq:i+1,input:{x:0,z:0,yaw:0,run:false,jump:false,boost:false}}));
 const unlocked=reconcile(body,pending,createPrediction({world:'dsa',time,liftUnlocked:true})),locked=reconcile(body,pending,createPrediction({world:'dsa',time}));
 assert.ok(Math.abs(unlocked.position[1]-towerLiftHeight(time+2))<.001);assert.equal(unlocked.grounded,true);assert.equal(locked.position[1],0);
});
test('remote interpolation blends positions and the shortest heading rotation',()=>{
 const c=createCombat(),base:NetworkPlayer={id:'test',username:'RealPlayer',avatar:'jade',body:{position:[0,0,0],grounded:true,moving:true,running:false,velocityY:0,heading:3.1},health:100,shield:0,status:'alive',weapon:'blaster',emote:'',ack:1,connected:true,ready:false,reviving:false,reviveAt:0,knockUntil:0};
 const end={...base,body:{...base.body,position:[2,1,4] as Body['position'],heading:-3.1}};const middle=interpolatePlayer(base,end,.5);assert.deepEqual(middle.body.position,[1,.5,2]);assert.ok(Math.abs(middle.body.heading-Math.PI)<.01);assert.equal(interpolatePlayer(base,{...end,body:{...end.body,position:[90,0,0]}},.5).body.position[0],90);assert.equal(c.player.health,100);
});
test('restricted SQL actually joins the fixed data and enforces its allowlisted grammar',()=>{
 const result=runRestricted('sql','SELECT s.name, m.score FROM students s INNER JOIN marks m ON s.id = m.student_id');assert.equal(result.output,'[{"name":"Asha","score":92}]');assert.equal(result.correct,true);assert.equal(runRestricted('sql','SELECT * FROM students s INNER JOIN marks m ON s.id = m.student_id WHERE m.score >= 99').correct,false);
 for(const source of ['DROP TABLE users','SELECT *; DELETE FROM users','SELECT password_hash FROM users','while(true){}'])assert.throws(()=>runRestricted('sql',source),DomainError);
});
test('restricted algorithm commands are bounded and do not run arbitrary source',()=>{
 assert.deepEqual(JSON.parse(runRestricted('steps','SORT ASC 4 1 3 2').output),[1,2,3,4]);assert.equal(runRestricted('steps','SORT ASC 3 2 1').correct,false);assert.throws(()=>runRestricted('javascript','process.env'),DomainError);assert.throws(()=>runRestricted('steps','SORT ASC '+Array(40).fill(4).join(' ')),DomainError);assert.throws(()=>runRestricted('sql','x'.repeat(2001)),DomainError);
});
