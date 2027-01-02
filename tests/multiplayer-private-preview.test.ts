import {test} from 'node:test';
import assert from 'node:assert/strict';
import WS from 'ws';
import {digest,previewKeyMatches} from '../server/auth';
import {createGameServer} from '../server/server';
import {RealtimeClient} from '../src/network/client';

const ORIGIN='http://localhost:5173',PREVIEW='https://codeverse-game-6ch1e3mwh-sujalgiriiitp-sources-projects.vercel.app',KEY='private-preview-test-fixture-only';
const delay=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
async function until(check:()=>boolean){for(let n=0;n<200;n++){if(check())return;await delay(15);}assert.ok(check(),'Expected private preview state');}

test('private preview fails closed without a valid hash and bounds key checks',async()=>{
 await assert.rejects(createGameServer({dataDir:'memory://',origins:[ORIGIN],privatePreview:true}),/PREVIEW_ACCESS_HASH/);
 await assert.rejects(createGameServer({dataDir:'memory://',origins:[ORIGIN],previewAccessHash:'not-a-digest'}),/PREVIEW_ACCESS_HASH/);
 assert.equal(previewKeyMatches(KEY,digest(KEY)),true);assert.equal(previewKeyMatches('wrong',digest(KEY)),false);assert.equal(previewKeyMatches('x'.repeat(257),digest(KEY)),false);
});

test('private preview requires the key for HTTP and socket tickets; the real client keeps it only in memory',{timeout:15000},async()=>{
 const prior=globalThis.WebSocket;
 class BrowserSocket extends WS {constructor(url:string|URL,protocols?:string|string[]){super(url,protocols,{headers:{Origin:PREVIEW}});}}
 Object.defineProperty(globalThis,'WebSocket',{value:BrowserSocket,configurable:true,writable:true});
 const game=await createGameServer({dataDir:'memory://',origins:[ORIGIN],privatePreview:true,previewAccessHash:digest(KEY)});await new Promise<void>(resolve=>game.server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+(game.server.address() as {port:number}).port,client=new RealtimeClient();client.setEndpoint(base);
 try{
  const health=await fetch(base+'/health');assert.equal(health.status,200);assert.equal((await health.json()).privatePreview,true);
  await assert.rejects(client.api('/api/register',{username:'PrivateExplorer',password:'Private-explorer-fixture-password!'}),/preview access key/);
  client.setPreviewKey('wrong');await assert.rejects(client.api('/api/register',{username:'PrivateExplorer',password:'Private-explorer-fixture-password!'}),/preview access key/);
  client.setPreviewKey(KEY);const registered=await client.api<{access:string;profile:{id:string}}>('/api/register',{username:'PrivateExplorer',password:'Private-explorer-fixture-password!'});assert.ok(registered.access);
  const uninvited=await fetch(base+'/api/me',{headers:{Authorization:'Bearer '+registered.access,Origin:ORIGIN}});assert.equal(uninvited.status,401);
  const deniedTicket=await fetch(base+'/api/ws-ticket',{method:'POST',headers:{Authorization:'Bearer '+registered.access,Origin:ORIGIN,'Content-Type':'application/json'},body:'{}'});assert.equal(deniedTicket.status,401);
  const preflight=await fetch(base+'/api/login',{method:'OPTIONS',headers:{Origin:ORIGIN,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'x-codeverse-preview-key'}});assert.equal(preflight.status,204);assert.match(preflight.headers.get('access-control-allow-headers')??'',/X-CodeVerse-Preview-Key/i);
  for(const origin of [PREVIEW,'https://codeverse-game-git-agent-20c593-sujalgiriiitp-sources-projects.vercel.app','https://codeverse-game-future123-sujalgiriiitp-sources-projects.vercel.app']){
   const options=await fetch(base+'/api/register',{method:'OPTIONS',headers:{Origin:origin,'Access-Control-Request-Method':'POST','Access-Control-Request-Headers':'content-type,x-codeverse-preview-key,authorization'}});
   assert.equal(options.status,204);assert.equal(options.headers.get('access-control-allow-origin'),origin);assert.equal(options.headers.get('access-control-allow-credentials'),'true');assert.match(options.headers.get('access-control-allow-headers')??'',/Content-Type, Authorization, X-CodeVerse-Preview-Key/i);assert.match(options.headers.get('access-control-allow-methods')??'',/POST/);assert.match(options.headers.get('vary')??'',/Origin/i);
   for(const key of [undefined,'wrong']){
    const missing=await fetch(base+'/api/register',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...(key?{'X-CodeVerse-Preview-Key':key}:{})},body:'{}'});
    assert.equal(missing.status,401);assert.equal(missing.headers.get('access-control-allow-origin'),origin);assert.equal(missing.headers.get('access-control-allow-credentials'),'true');assert.match((await missing.json()).error,/preview access key/i);
   }
  }
  for(const origin of ['https://codeverse-game-abc-other-team.vercel.app',PREVIEW+'.evil.test',PREVIEW+':444','https://other-game-abc-sujalgiriiitp-sources-projects.vercel.app']){
   const denied=await fetch(base+'/api/register',{method:'OPTIONS',headers:{Origin:origin,'Access-Control-Request-Method':'POST'}});assert.equal(denied.status,403);assert.equal(denied.headers.get('access-control-allow-origin'),null);
  }
  await client.connect(registered.access);await until(()=>client.status==='connected'&&client.userId===registered.profile.id);const me=await client.api<{profile:{id:string}}>('/api/me');assert.equal(me.profile.id,registered.profile.id);
  await client.api('/api/logout',{});await until(()=>client.status==='signed-out');assert.equal(client.previewKey,'');assert.equal(client.access,'');
  client.setPreviewKey(KEY);client.setEndpoint('https://other-preview.example');assert.equal(client.previewKey,'');
 }finally{client.disconnect();await delay(60);await game.close();Object.defineProperty(globalThis,'WebSocket',{value:prior,configurable:true,writable:true});}
});
