// Shared by the staging web origin and the Vercel edge. This module must
// never enter the client bundle. Only an invitation document can mint a pass.
const name='cv_preview';
const lifetime=8*60*60;
const utf8=new TextEncoder();
const hex=(bytes:ArrayBuffer)=>Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('');
export const privateHeaders={'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'};

export interface PreviewRequest {
  url:URL;
  method:string;
  cookies?:string;
  header?:string;
  secure:boolean;
  now:number;
}
type Decision={allowed:boolean;cookie?:string};
type Check=(key:string,hash:string)=>boolean|Promise<boolean>;

async function edgeMatches(value:string,hash:string){
  const actual=hex(await crypto.subtle.digest('SHA-256',utf8.encode(value)));
  let difference=0;
  for(let i=0;i<64;i++)difference|=actual.charCodeAt(i)^hash.charCodeAt(i);
  return difference===0;
}

export function previewGate(expectedHash:string,check:Check=edgeMatches){
  if(!/^[0-9a-f]{64}$/i.test(expectedHash))throw Error('Private preview requires a valid PREVIEW_ACCESS_HASH SHA-256 digest.');
  const hash=expectedHash.toLowerCase();
  const validKey=(key:string)=>!!key&&key.length<=256&&check(key,hash);
  // Domain separation and expiry keep this credential independent of the
  // account refresh cookie. Rotation of the configured verifier revokes it.
  const signingKey=crypto.subtle.importKey('raw',utf8.encode(hash),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
  const message=(expires:number)=>utf8.encode('codeverse/preview/v1/'+expires);
  return async function authorize(request:PreviewRequest):Promise<Decision>{
    const {url,method,header,cookies,secure}=request;
    const now=Math.floor(request.now/1000);
    const query=url.searchParams.getAll('preview_key');
    if(query.length){
      if(query.length!==1||!['GET','HEAD'].includes(method)||!['/','/index.html'].includes(url.pathname)
        ||!await validKey(query[0]))return {allowed:false};
      const expires=now+lifetime;
      const signature=hex(await crypto.subtle.sign('HMAC',await signingKey,message(expires)));
      return {allowed:true,cookie:`${name}=v1.${expires}.${signature}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${lifetime}${secure?'; Secure':''}`};
    }
    // An explicit invalid credential never falls back to ambient cookies.
    if(header!==undefined)return {allowed:await validKey(header)};
    const matches=(cookies??'').split(';').map(item=>item.trim()).filter(item=>item.startsWith(name+'='));
    if(matches.length!==1)return {allowed:false};
    const parsed=/^v1\.(\d{1,12})\.([a-f0-9]{64})$/.exec(matches[0].slice(name.length+1));
    if(!parsed)return {allowed:false};
    const expires=Number(parsed[1]);
    if(String(expires)!==parsed[1]||expires<=now||expires>now+lifetime)return {allowed:false};
    const bytes=Uint8Array.from(parsed[2].match(/../g)!,b=>parseInt(b,16));
    return {allowed:await crypto.subtle.verify('HMAC',await signingKey,bytes,message(expires))};
  };
}
