import type {GraphicsQuality} from './adaptiveQuality';

export const profiles = {
  low:    {tile:128, sky:false, shadows:0,    mirror:0,   dust:0,   shafts:0, transmission:false, post:false},
  medium: {tile:256, sky:true,  shadows:0,    mirror:0,   dust:36,  shafts:0, transmission:false, post:false},
  high:   {tile:256, sky:true,  shadows:1024, mirror:256, dust:84,  shafts:2, transmission:true,  post:true},
  ultra:  {tile:512, sky:true,  shadows:2048, mirror:512, dust:160, shafts:4, transmission:true,  post:true},
} as const;
export function effects(tier:GraphicsQuality,quiet:boolean,blur:boolean,halfFloat:boolean){
  const base=profiles[tier];
  return {...base,mirror:halfFloat?base.mirror:0,post:halfFloat&&base.post,
    dust:quiet?0:base.dust,blur:halfFloat&&tier==='ultra'&&!quiet&&blur};
}

function hash(x:number,y:number){
  let n=Math.imul(x,1597334677)^Math.imul(y,3812015801);
  n=Math.imul(n^(n>>>16),2246822507);
  return ((n^(n>>>13))>>>0)/4294967296;
}
function smooth(t:number){return t*t*(3-2*t);}
function mix(a:number,b:number,t:number){return a+(b-a)*t;}

// Periodic value noise, including the derivatives used to build tangent normals.
export function noise(u:number,v:number,period:number){
  const x=u*period,y=v*period,i=Math.floor(x),j=Math.floor(y);
  const a=(i%period+period)%period,b=(j%period+period)%period,c=(a+1)%period,d=(b+1)%period;
  return mix(mix(hash(a,b),hash(c,b),smooth(x-i)),mix(hash(a,d),hash(c,d),smooth(x-i)),smooth(y-j));
}
export type Finish='asphalt'|'paving'|'bark'|'deck'|'alloy';
export function makeTile(size:number,finish:Finish,wet:boolean){
  const count=size*size;
  const height=new Float32Array(count),base=new Uint8Array(count*4),normal=new Uint8Array(count*4),orm=new Uint8Array(count*4);
  const road=finish==='asphalt',leaves=finish==='bark',panel=finish==='deck'||finish==='paving';
  for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i++){
    const u=x/size,v=y/size;
    const grain=hash(x,y),pore=hash(y+17,x);
    const density=.56*noise(u,v,4)+.29*noise(u,v,13)+.15*noise(u,v,31);
    const joint=panel&&(x%(size/4)===0||y%(size/4)===0);
    const chips=grain<.09&&pore<.26;
    const basin=density+.15*noise(u+v,v,5)-.07;
    const film=wet&&road?smooth(Math.min(1,Math.max(0,(basin-.45)*7))):0;
    const depth=joint?.9:chips?.52:.03;
    height[i]=((grain-.5)*.28+density*.23-depth)*(1-film*.87);
    const shade=Math.min(255,(94+123*density+grain*74)*(1-depth*.73)*(1-film*.39));
    base.set([shade,shade,leaves?shade*.77:shade,255],4*i);
    orm.set([255-depth*198,Math.max(24,(road?176:197)+52*(grain-.5)-film*135),film*234,255],4*i);
  }
  for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i++){
    const dx=height[y*size+(x+size-1)%size]-height[y*size+(x+1)%size];
    const dy=height[((y+size-1)%size)*size+x]-height[((y+1)%size)*size+x];
    const k=127/Math.hypot(dx,dy,1);
    normal.set([128+k*dx,128+k*dy,128+k,255],i*4);
  }
  return {base,normal,orm};
}

/** Twelve minutes from one dusk to the next. Arrival is late afternoon. */
export function daylight(seconds:number) {
  return .5+.5*Math.cos(2*Math.PI*(seconds/720+.18));
}
