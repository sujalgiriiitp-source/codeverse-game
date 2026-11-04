import {build} from 'esbuild';
await build({entryPoints:['server/index.ts'],bundle:true,platform:'node',target:'node24',format:'esm',packages:'external',outdir:'build-server',outExtension:{'.js':'.mjs'},sourcemap:true});
