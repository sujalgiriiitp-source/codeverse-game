import type {Difficulty,WeaponId} from './types';
export const WEAPONS:Record<WeaponId,{name:string;damage:number;cooldown:number;speed:number;radius:number;color:string;energy:number}>={
  blaster:{name:'Energy Blaster',damage:20,cooldown:.34,speed:38,radius:.17,color:'#71e6d5',energy:0},
  plasma:{name:'Plasma Rifle',damage:13,cooldown:.13,speed:47,radius:.13,color:'#ffbd88',energy:0},
  logic:{name:'Logic Pulse',damage:48,cooldown:.85,speed:31,radius:.55,color:'#cbb1ff',energy:18},
};
export const DIFFICULTY:Record<Difficulty,{health:number;speed:number;detect:number;range:number;damage:number;cooldown:number;reaction:number}>={
  easy:{health:60,speed:2.2,detect:13,range:10,damage:8,cooldown:1.65,reaction:.8},
  medium:{health:85,speed:2.9,detect:17,range:12,damage:12,cooldown:1.15,reaction:.5},
  hard:{health:110,speed:3.5,detect:21,range:14,damage:16,cooldown:.85,reaction:.3},
};
export const PROJECTILE_CAPACITY=80;
export const IMPACT_CAPACITY=32;
export const CLIP_SIZE=12;
export const RELOAD_SECONDS=1.6;
export const BLEED_SECONDS=22;
export const REVIVE_SECONDS=2.5;
