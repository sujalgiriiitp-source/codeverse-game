import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
const root=new URL('../../outputs/',import.meta.url),base='https://codeverse-adventure-staging.onrender.com',origin='https://codeverse-game-ag9qmbcg0-sujalgiriiitp-sources-projects.vercel.app',key=JSON.parse(await readFile(new URL('codeverse-phase7-private-access.json',root))).previewKey;
assert.ok(process.env.CV_AFTER_DEPLOY_ID&&process.env.CV_BEFORE_DEPLOY_ID);assert.notEqual(process.env.CV_AFTER_DEPLOY_ID,process.env.CV_BEFORE_DEPLOY_ID);
const api=async(path,body,access)=>{const response=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{Origin:origin,'X-CodeVerse-Preview-Key':key,'Content-Type':'application/json',...(access?{Authorization:'Bearer '+access}:{})},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(45000)});const d=await response.json();assert.equal(response.status,200,path+': '+(d.error??response.status));return d;};
const report={date:new Date().toISOString(),before:process.env.CV_BEFORE_DEPLOY_ID,after:process.env.CV_AFTER_DEPLOY_ID,checks:[],scope:'Verified actual PostgreSQL persistence after live seed-disabled service redeploy. This is not a database backup/restore or active encounter restore.'};
try{
 for(const [file,adventure] of [['phase7-hosted-fixtures.json',false],['phase7-adventure-fixtures.json',true]]){
  const people=JSON.parse(await readFile(new URL(file,root)));
  for(const [i,p] of people.entries()){
   const login=await api('/api/login',{username:p.username,password:p.password});
   try{const me=await api('/api/me',undefined,login.access);if(p.id)assert.equal(me.profile.id,p.id);assert.equal(me.profile.xp,adventure?250:i===0?200:0);
    if(adventure){const a=await api('/api/adventure',undefined,login.access);assert.equal(a.progress.length,1);assert.equal(a.progress[0].mission,'database-breach');assert.equal(Number(a.progress[0].clears),1);assert.equal(Number(a.progress[0].xp),250);assert.equal(me.history.filter(x=>x.reward_key==='adventure:database-breach').length,1);assert.ok(a.checkpoints.some(c=>c.status==='complete'));}
    else{const f=await api('/api/friends',undefined,login.access);assert.ok(f.friends.some(friend=>friend.id===people[1-i].id));}
    const learning=await api('/api/learning',undefined,login.access);assert.equal(learning.mastery.length,9);
    report.checks.push({group:adventure?'adventure':'social-practice',result:'PASS',xp:me.profile.xp,phase6LearningAvailable:true,identityPreserved:!!p.id,...(adventure?{clearHistory:1,duplicateRewards:0}:{friendshipPreserved:true})});
   }finally{await api('/api/logout',{},login.access);}
  }
 }
}catch(e){report.checks.push({result:'FAIL',message:e.message});process.exitCode=1;}finally{await writeFile(new URL('phase7-checks/hosted-persistence.json',root),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));}
