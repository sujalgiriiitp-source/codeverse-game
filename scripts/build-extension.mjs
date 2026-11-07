import {build} from 'esbuild';
import {cp, mkdir, readFile, rm, writeFile} from 'node:fs/promises';

function configuredOrigin(key, fallback) {
  const url = new URL(process.env[key] ?? fallback);
  const local = ['localhost','127.0.0.1'].includes(url.hostname);
  if (!(url.protocol==='https:' || (local && url.protocol==='http:')) || url.href!==url.origin+'/') {
    throw new Error(key+' must be an HTTPS origin or a local HTTP origin.');
  }
  return url;
}
const api = configuredOrigin('CODEVERSE_BRIDGE_API_ORIGIN','http://localhost:8080');
const app = configuredOrigin('CODEVERSE_BRIDGE_APP_ORIGIN','http://localhost:5173');
const permission = api.protocol+'//'+api.hostname+'/*';
const identity = JSON.parse(await readFile('extension/identity.json','utf8'));
const manifest = JSON.parse(await readFile('extension/manifest.json','utf8'));
const out = 'build-extension';
await rm(out,{recursive:true,force:true});
await mkdir(out);
await build({
  entryPoints:['extension/src/worker.ts','extension/src/popup.ts','extension/src/options.ts'],
  bundle:true,outdir:out,format:'esm',target:'chrome110',
  define:{BRIDGE_API_ORIGIN:JSON.stringify(api.origin),BRIDGE_APP_ORIGIN:JSON.stringify(app.origin),
    BRIDGE_HOST_PERMISSION:JSON.stringify(permission)},
});
manifest.key=identity.key;
manifest.content_security_policy.extension_pages += '; connect-src ' + api.origin;
manifest.optional_host_permissions=[permission];
for (const name of ['popup.html','options.html','bridge.css']) await cp('extension/'+name,out+'/'+name);
await cp('extension/icons',out+'/icons',{recursive:true});
await writeFile(out+'/manifest.json',JSON.stringify(manifest,null,2)+'\n');
console.log('Manifest V3 bundle ready for '+app.origin+' and '+api.origin+'.');
