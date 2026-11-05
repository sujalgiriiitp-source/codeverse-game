import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';

// Invoke after a separately verified controlled staging redeploy. No credentials are logged.
const {CV_STAGING_BACKEND:base,CV_FRONTEND_ORIGIN:origin,CV_PREVIEW_KEY_FILE:keyFile,CV_FIXTURE_FILE:fixtureFile,CV_REPORT_FILE:reportFile,CV_BEFORE_DEPLOY_ID:beforeDeploy,CV_AFTER_DEPLOY_ID:afterDeploy}=process.env;
assert.ok(base&&origin&&keyFile&&fixtureFile&&reportFile&&beforeDeploy&&afterDeploy);
assert.notEqual(beforeDeploy,afterDeploy);assert.equal(new URL(base).protocol,'https:');
const {key}=JSON.parse(await readFile(keyFile,'utf8'));
const fixtures=JSON.parse(await readFile(fixtureFile,'utf8'));
const health=await fetch(base+'/health',{signal:AbortSignal.timeout(45000)}).then(r=>r.json());
assert.equal(health.database,'postgresql');assert.equal(health.privatePreview,true);
const profiles=[];
for(let i=0;i<fixtures.length;i++){
 const headers={Origin:origin,'Content-Type':'application/json','X-CodeVerse-Preview-Key':key};
 const api=async(path,body,access)=>{const response=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{...headers,...(access?{Authorization:'Bearer '+access}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(45000)});const data=await response.json();assert.equal(response.status,200,path+': '+(data.error??response.status));return data;};
 const session=await api('/api/login',fixtures[i]);
 try{
  const me=await api('/api/me',undefined,session.access),friends=await api('/api/friends',undefined,session.access);
  assert.equal(me.profile.id,fixtures[i].id);assert.equal(me.profile.xp,i===0?200:0);
  assert.ok(friends.friends.some(f=>f.id===fixtures[1-i].id));
  if(i===0)assert.equal(me.history.filter(h=>h.reward_key==='practice:steps').length,1);
  profiles.push({id:me.profile.id,username:me.profile.username,xp:me.profile.xp,friendshipPreserved:true,practiceRewards:me.history.filter(h=>h.reward_key==='practice:steps').length});
 }finally{await api('/api/logout',{},session.access);}
}
const report={date:new Date().toISOString(),backend:base,beforeDeploy,afterDeploy,result:'PASS',profiles,scope:'Existing QA account IDs, passwords, friendship, earned XP and single reward row survive a verified service redeploy using external PostgreSQL. This does not test database disaster recovery or active encounter recovery.'};
await writeFile(reportFile,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({result:report.result,profiles:profiles.map(p=>({username:p.username,xp:p.xp})),report:reportFile}));
