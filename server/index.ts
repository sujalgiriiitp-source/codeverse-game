import {createGameServer} from './server';
const production=process.env.NODE_ENV==='production';
if(production&&!process.env.DATABASE_URL)throw Error('DATABASE_URL is required in production.');
const origins=(process.env.ALLOWED_ORIGINS??(production?'':'http://localhost:5173,http://127.0.0.1:5173')).split(',').map(x=>x.trim()).filter(Boolean);
const game=await createGameServer({databaseUrl:process.env.DATABASE_URL,dataDir:process.env.PGLITE_DATA_DIR,origins,production,privatePreview:process.env.PRIVATE_PREVIEW==='true',previewAccessHash:process.env.PREVIEW_ACCESS_HASH});
const port=Number(process.env.PORT??8080);game.server.listen(port,'0.0.0.0',()=>console.log(`CodeVerse realtime listening on port ${port}. Database: ${process.env.DATABASE_URL?'PostgreSQL':'disk-backed PGlite (development)'}.`));
let closing=false;for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{if(closing)return;closing=true;void game.close().finally(()=>process.exit(0));});
