import {readFile} from 'node:fs/promises';
import {join,extname} from 'node:path';
import type {ServerResponse} from 'node:http';

const mime:Record<string,string>={
  '.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.ttf':'font/ttf',
  '.woff2':'font/woff2','.glb':'model/gltf-binary','.webp':'image/webp','.png':'image/png',
  '.svg':'image/svg+xml','.jpg':'image/jpeg','.txt':'text/plain; charset=utf-8',
};

// Only the built entry and flat Vite assets are served. Unknown API routes
// must still reach the original authenticated router.
export async function servePreview(root:string,path:string,method:string,res:ServerResponse,cookie?:string){
  if(method!=='GET'&&method!=='HEAD')return false;
  const entry=path==='/'||path==='/index.html';
  if(!entry&&!path.startsWith('/assets/'))return false;
  const type=entry?'text/html; charset=utf-8':mime[extname(path)];
  if(!entry&&(!type||!/^\/assets\/[a-zA-Z0-9_-][a-zA-Z0-9._-]*$/.test(path))){
    res.statusCode=404;res.end();return true;
  }
  let body:Buffer;
  try{body=await readFile(join(root,entry?'index.html':path.slice(1)));}
  catch(error){
    if((error as NodeJS.ErrnoException).code!=='ENOENT')throw error;
    res.statusCode=entry?503:404;
    res.end(JSON.stringify({error:entry?'Preview game build unavailable.':'Asset not found.'}));
    return true;
  }
  if(cookie&&entry)res.setHeader('Set-Cookie',cookie);
  res.setHeader('Content-Type',type);
  res.setHeader('Content-Length',body.length);
  res.end(method==='HEAD'?undefined:body);
  return true;
}
