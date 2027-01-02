import {next} from '@vercel/functions/middleware';
import {previewGate,privateHeaders} from './server/preview-access.js';

// Vercel serves the Vite build separately from the realtime API. Protect the
// document and every asset on configured preview origins, including cache hits.
export function stagingMiddleware(enabled:boolean,hash?:string){
  if(!enabled&&!hash)return ()=>next();
  if(!hash||!/^[a-f0-9]{64}$/i.test(hash))return ()=>new Response('Preview unavailable.',{status:503,headers:privateHeaders});
  const authorize=previewGate(hash);
  return async(request:Request)=>{
    const url=new URL(request.url);
    const result=await authorize({
      url,method:request.method,secure:true,now:Date.now(),
      header:request.headers.get('x-codeverse-preview-key')??undefined,
      cookies:request.headers.get('cookie')??undefined,
    });
    if(!result.allowed)return new Response('Private preview access key required.',{status:401,headers:privateHeaders});
    const headers=new Headers(privateHeaders);
    if(result.cookie)headers.set('Set-Cookie',result.cookie);
    return next({headers});
  };
}
export default stagingMiddleware(process.env.PRIVATE_PREVIEW==='true',process.env.PREVIEW_ACCESS_HASH);
