import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {mkdtemp,readFile,writeFile,rm,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {stagingMiddleware} from '../middleware';
import {digest} from '../server/auth';
import {previewGate} from '../server/preview-access';
import {createGameServer} from '../server/server';

const invite=()=>randomBytes(32).toString('base64')+'+/=';
const pathFor=(key:string)=>'/?'+new URLSearchParams({preview_key:key});
const firstCookie=(value:string)=>value.split(';',1)[0];

test('private staging serves the game on first navigation and subsequent cookie-only requests',async()=>{
  const key=invite(),hash=digest(key);
  const root=await mkdtemp(join(tmpdir(),'cv-web-'));
  const page=await readFile('index.html','utf8');
  await writeFile(join(root,'index.html'),page);
  await mkdir(join(root,'assets'));
  const asset=await readFile('public/assets/font-0.ttf');
  await writeFile(join(root,'assets/font-0.ttf'),asset);
  let now=Date.now();
  const game=await createGameServer({dataDir:'memory://',origins:['http://localhost:5173'],
    privatePreview:true,previewAccessHash:hash,previewDist:root,now:()=>now,tick:false});
  try{
    await new Promise<void>(resolve=>game.server.listen(0,'127.0.0.1',resolve));
    const base='http://127.0.0.1:'+(game.server.address() as {port:number}).port;
    const get=(path:string,cookie?:string)=>fetch(base+path,{redirect:'manual',headers:cookie?{cookie}:{}});
    for(const path of ['/','/index.html','/?preview_key=',pathFor(invite()),pathFor(key)+'&preview_key=other','/assets/font-0.ttf']){
      const response=await get(path);
      assert.equal(response.status,401);
      assert.equal(response.headers.get('set-cookie'),null);
      assert.match(await response.text(),/Private preview access key required/);
    }
    const first=await get(pathFor(key),'cv_preview=stale');
    assert.equal(first.status,200);
    assert.match(first.headers.get('content-type')!,/^text\/html/);
    assert.match(first.headers.get('cache-control')!,/no-store/);
    assert.equal(first.headers.get('referrer-policy'),'no-referrer');
    assert.equal(await first.text(),page);
    const set=first.headers.get('set-cookie')!;
    assert.match(set,/^cv_preview=v1\./);
    for(const part of ['HttpOnly','SameSite=Lax','Path=/','Max-Age=28800'])assert.ok(set.includes(part));
    assert.ok(!set.includes(key)&&!set.includes(hash));
    const cookie=firstCookie(set);
    const again=await get('/','other=1; '+cookie+'; extra=x');
    assert.equal(again.status,200);
    assert.equal(again.headers.get('set-cookie'),null);
    assert.equal(await again.text(),page);
    const font=await get('/assets/font-0.ttf',cookie);
    assert.equal(font.headers.get('content-type'),'font/ttf');
    assert.deepEqual(Buffer.from(await font.arrayBuffer()),asset);
    assert.equal((await get('/assets/no-secret.env',cookie)).status,404);
    assert.equal((await get('/assets/a%2Fb.js',cookie)).status,404);
    assert.equal((await get('/api/me',cookie)).status,401);
    assert.equal((await get('/api/me'+pathFor(key).slice(1))).status,401);
    assert.equal((await get('/health')).status,200);
    for(const bad of ['cv_preview=invalid','not_'+cookie,cookie+'; '+cookie,cookie.slice(0,-1)+(cookie.endsWith('a')?'b':'a'),'cv_preview='+hash]){
      assert.equal((await get('/',bad)).status,401);
    }
    assert.equal((await get('/?preview_key=wrong',cookie)).status,401);
    const header=await fetch(base+'/',{headers:{'X-CodeVerse-Preview-Key':key}});
    assert.equal(header.status,200);
    assert.equal(header.headers.get('set-cookie'),null);
    now+=8*60*60*1000;
    assert.equal((await get('/',cookie)).status,401);
    await rm(join(root,'index.html'));
    const unavailable=await get(pathFor(key));
    assert.equal(unavailable.status,503);
    assert.equal(unavailable.headers.get('set-cookie'),null);
  }finally{await game.close();await rm(root,{recursive:true,force:true});}
});

test('passes are scoped to the configured verifier, expire without sliding, and never replace an explicit key',async()=>{
  const value=invite(),hash=digest(value);
  const authorize=previewGate(hash.toUpperCase());
  const request={url:new URL(pathFor(value),'https://stage.example'),method:'GET',secure:true,now:Date.now()};
  const first=await authorize(request);
  assert.ok(first.allowed&&first.cookie?.includes('; Secure'));
  const resume={...request,url:new URL('https://stage.example/'),cookies:firstCookie(first.cookie!)};
  assert.ok((await previewGate(hash)(resume)).allowed);
  assert.equal((await previewGate(digest(invite()))(resume)).allowed,false);
  assert.equal((await authorize({...resume,header:'bad'})).allowed,false);
  assert.equal((await authorize({...resume,now:resume.now+28800000})).allowed,false);
  assert.equal((await authorize({...request,method:'POST'})).allowed,false);
  assert.equal((await authorize({...resume,url:new URL(pathFor('x'.repeat(257)),resume.url)})).allowed,false);
});

test('Vercel middleware protects the document and assets, passes public builds and fails closed on misconfiguration',async()=>{
  const key=invite(),hash=digest(key);
  const check=stagingMiddleware(true,hash);
  const req=(path:string,cookie?:string)=>new Request('https://stage.example'+path,{headers:cookie?{cookie}:{}});
  for(const path of ['/','/?preview_key=bad','/assets/game.js']){
    const denied=await check(req(path));
    assert.equal(denied.status,401);
    assert.equal(denied.headers.get('x-middleware-next'),null);
    assert.equal(denied.headers.get('set-cookie'),null);
  }
  const first=await check(req(pathFor(key)));
  assert.equal(first.headers.get('x-middleware-next'),'1');
  const set=first.headers.get('set-cookie')!;
  assert.match(set,/HttpOnly.*Secure/);
  for(const path of ['/','/index.html','/assets/game.js']){
    const next=await check(req(path,firstCookie(set)));
    assert.equal(next.headers.get('x-middleware-next'),'1');
    assert.equal(next.headers.get('set-cookie'),null);
  }
  assert.equal((await check(req('/','cv_preview=wrong'))).status,401);
  assert.equal((await stagingMiddleware(true)(req('/'))).status,503);
  assert.equal((await stagingMiddleware(false,'broken')(req('/'))).status,503);
  assert.equal((await stagingMiddleware(false)(req('/'))).headers.get('x-middleware-next'),'1');
  assert.equal((await stagingMiddleware(false,hash)(req('/'))).status,401);
});
