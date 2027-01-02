import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DEFAULT_REALTIME_ENDPOINT,initialRealtimeEndpoint} from '../src/network/endpoint';
import {frontendOriginAllowed} from '../server/frontend-origin';
test('browser bridge is the default and retired staging addresses migrate',()=>{
 const old='https://codeverse-championships-staging.onrender.com';
 assert.equal(DEFAULT_REALTIME_ENDPOINT,'https://codeverse-browser-bridge-staging.onrender.com');
 for(const [configured,saved] of [[undefined,''],[old,''],[undefined,old+'/']])assert.equal(initialRealtimeEndpoint(configured,saved??''),DEFAULT_REALTIME_ENDPOINT);
 assert.equal(initialRealtimeEndpoint('http://localhost:8080',old),'http://localhost:8080');
 assert.equal(initialRealtimeEndpoint(undefined,'https://custom.example'),'https://custom.example');
});
test('only project/team preview hostnames are accepted on private staging',()=>{
 const configured=['http://localhost:5173'];
 const origin='https://codeverse-game-abc123-sujalgiriiitp-sources-projects.vercel.app';
 assert.equal(frontendOriginAllowed(origin,configured,true),true);
 assert.equal(frontendOriginAllowed(origin,configured,false),false);
 assert.equal(frontendOriginAllowed(configured[0],configured,false),true);
 for(const bad of [origin+'.evil.test',origin+':444',origin.replace('codeverse-game','other'),origin.replace('https:','http:'),'https://codeverse-game-abc123-other-team.vercel.app',origin+'/'])assert.equal(frontendOriginAllowed(bad,configured,true),false);
});
