import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes, createHash} from 'node:crypto';
import {createGameServer} from '../server/server';
import {BRIDGE, TOPICS, practiceLink, practiceRoute, problemFromUrl, suggestedTopic} from '../src/game/practice/protocol';
import {adventureMission} from '../src/game/adventure/catalog';
import {SITES} from '../src/game/universe/worlds';
import {bridgeRequest} from '../extension/src/api';
import extension from '../extension/identity.json';
import manifest from '../extension/manifest.json';

const web = 'http://localhost:5173';
const ext = 'chrome-extension://'+extension.id;
const verifier = () => randomBytes(32).toString('base64url');
const sha = (value: string) => createHash('sha256').update(value).digest('hex');

test('Manifest V3 uses only active-tab and storage permissions with a stable public identity',()=>{
  assert.equal(manifest.manifest_version,3);
  assert.deepEqual(manifest.permissions,['activeTab','storage']);
  for (const key of ['host_permissions','content_scripts','externally_connectable','web_accessible_resources']) {
    assert.equal(Object.hasOwn(manifest,key),false);
  }
  const prefix = createHash('sha256').update(Buffer.from(extension.key,'base64')).digest('hex').slice(0,32);
  assert.equal(prefix.replace(/[0-9a-f]/g,d=>String.fromCharCode(97+Number.parseInt(d,16))),extension.id);
});

test('exact practice paths are normalized and unsupported or restricted URLs are rejected',()=>{
  const leet = problemFromUrl('https://www.leetcode.com/problems/binary-search/description/?utm_source=test#private');
  assert.deepEqual(leet,{platform:'leetcode',key:'binary-search',url:'https://leetcode.com/problems/binary-search/'});
  assert.equal(suggestedTopic(leet!),'binary');
  assert.deepEqual(problemFromUrl('https://codechef.com/problems/flow001?ref=practice'),
    {platform:'codechef',key:'FLOW001',url:'https://www.codechef.com/problems/FLOW001'});
  assert.equal(suggestedTopic(problemFromUrl('https://www.codechef.com/problems/FLOW001')!),null);
  for (const url of [
    'https://leetcode.com.evil.test/problems/binary-search/',
    'https://leetcode.com@evil.test/problems/binary-search/',
    'https://someone@leetcode.com/problems/binary-search/',
    'https://leetcode.com:8443/problems/binary-search/',
    'https://leetcode.com/contest/foo/problems/binary-search/',
    'https://www.codechef.com/START203D/problems/FLOW001',
    'https://leetcode.com/problems/binary-search/submissions/',
    'https://leetcode.com/problems/binary-search/?contest=1',
    'http://leetcode.com/problems/binary-search/','javascript:alert(1)',
  ]) assert.equal(problemFromUrl(url),null,url);
});

test('deep links retain the app origin and allow only existing game missions or a safe fallback',()=>{
  for (const [topic,value] of Object.entries(TOPICS)) {
    const actual = adventureMission(value.mission)??SITES.find(site=>site.id===value.mission);
    assert.equal(actual?.world,value.world,topic);
  }
  const target = new URL(practiceLink(web,'binary'));
  assert.equal(target.origin,web);
  assert.deepEqual(practiceRoute(target.search),{kind:'practice',topic:'binary'});
  assert.deepEqual(practiceRoute('?practice=https%3A%2F%2Fevil.test'),{kind:'practice',topic:null});
  assert.equal(practiceRoute('?bridge=pair&challenge=abc&extension=https://evil.test'),null);
  assert.deepEqual(practiceRoute('?bridge=pair&challenge='+sha('demo')+'&extension='+ext),
    {kind:'pair',challenge:sha('demo'),extensionOrigin:ext});
});

test('sync retries transient failures at most once and does not retry auth or pairing errors',async()=>{
  let calls=0;
  const intermittent = async (_: RequestInfo | URL, options?: RequestInit) => {
    assert.equal(options?.credentials,'omit');
    assert.equal(options?.redirect,'error');
    calls++;
    return calls===1?new Response('{}',{status:503}):Response.json({ok:true});
  };
  assert.deepEqual(await bridgeRequest('http://localhost','sync',{},'a','',true,intermittent),{ok:true});
  assert.equal(calls,2);
  calls=0;
  await assert.rejects(bridgeRequest('http://localhost','exchange',{},'','',false,intermittent),/503/);
  assert.equal(calls,1);
  calls=0;
  await assert.rejects(bridgeRequest('http://localhost','sync',{},'a','',true,async()=>{
    calls++;
    return Response.json({error:'Expired'},{status:401});
  }),/Expired/);
  assert.equal(calls,1);
});

test('HTTP bridge pairing, scoped auth, consent, duplicate protection, mastery, deletion and revocation',async t=>{
  const game = await createGameServer({origins:[web],extensionOrigins:[ext],dataDir:'memory://'});
  t.after(async()=>game.close());
  await new Promise<void>(resolve=>game.server.listen(0,'127.0.0.1',resolve));
  const address = game.server.address();
  assert.ok(address&&typeof address==='object');
  const base = 'http://127.0.0.1:'+address.port;
  async function call(path: string, {token='',origin=web,method='POST',data={}} = {}) {
    const response = await fetch(base+path,{method,headers:{
      ...(origin?{Origin:origin}:{}),'Content-Type':'application/json',
      ...(token?{Authorization:'Bearer '+token}:{}),
    },body:method==='GET'?undefined:JSON.stringify(data)});
    return {status:response.status,body:await response.json()};
  }
  const alice = (await call('/api/register',{data:{username:'BridgeAlice',password:'dev-fixture-only-alice'}})).body;
  const bob = (await call('/api/register',{data:{username:'BridgeBob',password:'dev-fixture-only-bob'}})).body;
  const pairSecret = verifier();
  const pairData = {challenge:sha(pairSecret),extensionOrigin:ext};
  const pair = () => call(BRIDGE+'/web/pair',{token:alice.access,data:pairData});
  const exchange = (code: string, proof = pairSecret, origin = ext) =>
    call(BRIDGE+'/extension/exchange',{origin,data:{code,verifier:proof}});
  let token = '';
  let recordId = '';
  await t.test('challenge proof, browser origin, expiry and atomic one-time redemption',async()=>{
    assert.equal((await call(BRIDGE+'/web/pair',{data:pairData})).status,401);
    assert.equal((await call(BRIDGE+'/web/pair',{token:alice.access,origin:'',data:pairData})).status,403);
    assert.equal((await call(BRIDGE+'/web/pair',{token:alice.access,data:{...pairData,extensionOrigin:'chrome-extension://'+'a'.repeat(32)}})).status,403);
    const expired = await pair();
    assert.equal(expired.status,200);
    await game.db.query("UPDATE bridge_pairings SET expires_at=now()-interval '1 second'");
    assert.equal((await exchange(expired.body.code)).status,401);
    const {body:{code}} = await pair();
    assert.equal((await exchange(code,verifier())).status,401);
    assert.equal((await exchange(code,pairSecret,web)).status,403);
    const race = await Promise.all([exchange(code),exchange(code)]);
    assert.deepEqual(race.map(r=>r.status).sort(),[200,401]);
    token = race.find(r=>r.status===200)!.body.token;
    assert.equal(race.find(r=>r.status===200)!.body.username,'BridgeAlice');
    const hashes = (await game.db.query('SELECT token_hash FROM bridge_sessions')).rows;
    assert.deepEqual(hashes,[{token_hash:sha(token)}]);
  });
  await t.test('bridge token cannot access game endpoints or cross an origin',async()=>{
    assert.equal((await call('/api/me',{token,method:'GET'})).status,401);
    assert.equal((await call('/api/ws-ticket',{token})).status,401);
    assert.equal((await call(BRIDGE+'/extension/sync',{token,origin:web})).status,403);
    assert.equal((await call(BRIDGE+'/extension/sync',{token,origin:''})).status,403);
    assert.equal((await call(BRIDGE+'/extension/sync',{token:alice.access,origin:ext})).status,401);
    assert.equal((await call(BRIDGE+'/extension/sync',{token,origin:ext})).status,200);
  });
  await t.test('consent and no verified reward forgery, including concurrent duplicate sources',async()=>{
    const data = {url:'https://leetcode.com/problems/binary-search/?utm_source=test',topic:'binary',outcome:'review',consent:true};
    const record = (payload: object) => call(BRIDGE+'/extension/record',{token,origin:ext,data:payload});
    assert.equal((await record({...data,consent:false})).status,400);
    assert.equal((await record({...data,verification:'verified',xp:999})).status,400);
    const race = await Promise.all([record(data),call(BRIDGE+'/web/record',{token:alice.access,data})]);
    assert.deepEqual(race.map(r=>r.body.duplicate).sort(),[false,true]);
    assert.equal(race[0].body.record.id,race[1].body.record.id);
    assert.equal(race[0].body.record.verification,'user-reported');
    assert.equal(race[0].body.record.url,'https://leetcode.com/problems/binary-search/');
    recordId = race[0].body.record.id;
    const me = await call('/api/me',{token:alice.access,method:'GET'});
    assert.equal(me.body.profile.xp,alice.profile.xp);
    assert.deepEqual(me.body.achievements,[]);
    assert.equal((await game.db.query('SELECT count(*) AS count FROM lab_mastery')).rows[0].count,0);
    assert.equal((await game.db.query('SELECT count(*) AS count FROM championship_ratings')).rows[0].count,0);
  });
  await t.test('recommendations require repeated self-reports or due validated learning',async()=>{
    const sync = () => call(BRIDGE+'/extension/sync',{token,origin:ext});
    assert.deepEqual((await sync()).body.recommendations,[]);
    assert.equal((await call(BRIDGE+'/web/record',{token:alice.access,data:{
      url:'https://www.codechef.com/problems/FLOW001',topic:'binary',outcome:'review',consent:true,
    }})).status,200);
    assert.equal((await sync()).body.recommendations[0].topic,'binary');
    await game.db.query("INSERT INTO lab_mastery(user_id,concept,successes,first_encounter,due) VALUES($1,'graph-bfs',2,now(),now()-interval '1 day')",[alice.profile.id]);
    const result = (await sync()).body;
    assert.equal(result.mastery[0].successes,2);
    assert.equal(result.recommendations[0].topic,'graphs');
  });
  await t.test('topic correction and deletion are owner-scoped, disconnect retains records',async()=>{
    const edit = (access: string) => call(BRIDGE+'/web/topic',{token:access,method:'PATCH',data:{id:recordId,topic:'arrays'}});
    assert.equal((await edit(bob.access)).status,404);
    await call(BRIDGE+'/web/delete',{token:bob.access,data:{id:recordId}});
    assert.equal((await edit(alice.access)).body.topic,'arrays');
    assert.equal((await call(BRIDGE+'/web/summary',{token:bob.access,method:'GET'})).body.records.length,0);
    await call(BRIDGE+'/web/delete',{token:alice.access,data:{id:recordId}});
    assert.equal((await call(BRIDGE+'/extension/sync',{token,origin:ext})).body.records.length,1);
    assert.equal((await call(BRIDGE+'/web/disconnect',{token:alice.access})).status,200);
    assert.equal((await call(BRIDGE+'/extension/sync',{token,origin:ext})).status,401);
    assert.equal((await call(BRIDGE+'/web/summary',{token:alice.access,method:'GET'})).body.records.length,1);
  });
  await t.test('sign out invalidates unused pairing codes',async()=>{
    const {body:{code}} = await pair();
    await call('/api/logout',{token:alice.access});
    assert.equal((await exchange(code)).status,401);
  });
});
