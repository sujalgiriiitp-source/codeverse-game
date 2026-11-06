import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,relative} from 'node:path';
import assert from 'node:assert/strict';

// HTTP smoke checks only. A browser/WebGL test remains a separate acceptance step.
const root=resolve('dist'),dataDir=await mkdtemp(join(tmpdir(),'codeverse-compiled-'));
const staticServer=createServer(async(req,res)=>{try{const path=join(root,new URL(req.url,'http://localhost').pathname==='/'?'index.html':new URL(req.url,'http://localhost').pathname);assert.ok(path.startsWith(root+'/'));const bytes=await readFile(path);res.end(bytes);}catch{res.statusCode=404;res.end();}});
await new Promise(resolve=>staticServer.listen(0,'127.0.0.1',resolve));
const staticBase=`http://127.0.0.1:${staticServer.address().port}`;
const backend=spawn(process.execPath,['build-server/index.mjs'],{env:{...process.env,NODE_ENV:'development',DATABASE_URL:'',PGLITE_DATA_DIR:dataDir,PORT:'18080',ALLOWED_ORIGINS:staticBase},stdio:['ignore','pipe','pipe']});
let stderr='';backend.stderr.on('data',data=>stderr+=data.toString());
try{
 await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('Compiled backend did not start. '+stderr)),15000);backend.once('exit',code=>{clearTimeout(timeout);reject(Error('Compiled backend exited: '+code+' '+stderr));});backend.stdout.on('data',data=>{if(data.toString().includes('listening on port')){clearTimeout(timeout);resolve();}});});
 const files=[];async function scan(dir){for(const entry of await readdir(dir,{withFileTypes:true})){const path=join(dir,entry.name);if(entry.isDirectory()){await scan(path);continue;}const bytes=await readFile(path),name=relative(root,path).replaceAll('\\','/'),response=await fetch(staticBase+'/'+name),served=Buffer.from(await response.arrayBuffer());assert.equal(response.status,200,name);assert.deepEqual(served,bytes,name);files.push({path:name,status:response.status,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});}}await scan(root);
 const api='http://127.0.0.1:18080',health=await fetch(api+'/health').then(r=>r.json());assert.equal(health.ok,true);
 const registered=await fetch(api+'/api/register',{method:'POST',headers:{'Content-Type':'application/json',Origin:staticBase},body:JSON.stringify({username:'CompiledSmoke',password:'Compiled-smoke-fixture-2026!'})});assert.equal(registered.status,200);const session=await registered.json();assert.ok(session.access);
 const me=await fetch(api+'/api/me',{headers:{Authorization:'Bearer '+session.access,Origin:staticBase}});assert.equal(me.status,200);assert.equal((await me.json()).profile.username,'CompiledSmoke');
 const denied=await fetch(api+'/api/me');assert.equal(denied.status,401);
 const headers={Authorization:'Bearer '+session.access,Origin:staticBase},hub=await fetch(api+'/api/championships',{headers});assert.equal(hub.status,200);const actualHub=await hub.json();assert.equal(actualHub.events.length,0);assert.equal(actualHub.canOrganize,false);assert.equal(actualHub.season.staging,true);
 const created=await fetch(api+'/api/championships/create',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({title:'Compiled championship smoke',format:'private'})});assert.equal(created.status,200);const draft=await created.json();assert.equal(draft.status,'DRAFT');assert.equal(draft.teams.length,0);assert.equal(draft.matches.length,0);
 const rejectedRanked=await fetch(api+'/api/championships/create',{method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify({title:'Unprivileged ranked smoke',format:'ranked',organizer:true})});assert.equal(rejectedRanked.status,403);
 const report={frontend:{files:files.length,all_status_200:true,all_hashes_match:true,assets:files},compiled_backend:{health_ok:true,database:health.database,register:200,authenticated_profile:200,unauthenticated_profile:401,championship_hub:200,empty_real_roster:true,private_draft:200,unauthorized_ranked:403},scope:'Loopback HTTP and actual compiled Node backend using temporary development PostgreSQL storage; excludes rendered browser and external hosted PostgreSQL.'};
 await writeFile(process.env.CODEVERSE_HTTP_REPORT??'docs/phase8-http-checks.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify({files:files.length,all_hashes_match:true,compiled_backend:'PASS',championships:'PASS'}));
}finally{backend.kill('SIGTERM');if(backend.exitCode===null)await new Promise(resolve=>{backend.once('exit',resolve);const timer=setTimeout(()=>{backend.kill('SIGKILL');resolve();},5000);timer.unref();});await new Promise(resolve=>staticServer.close(resolve));await rm(dataDir,{recursive:true,force:true});}
