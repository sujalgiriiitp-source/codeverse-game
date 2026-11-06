import {create} from 'zustand';
import {segmentBox} from './combat/navigation';
import type {Collider,V3} from './world';
export interface CameraPreferences {sensitivity:number;distance:number;reducedMotion:boolean;aimCamera:boolean}
function initial():CameraPreferences{let saved:Partial<CameraPreferences>={};try{saved=JSON.parse(localStorage.getItem('codeverse-camera-v7')??'{}');if(!saved||typeof saved!=='object')saved={};}catch{}const bound=(n:unknown,defaultValue:number,min:number,max:number)=>typeof n==='number'&&Number.isFinite(n)?Math.max(min,Math.min(max,n)):defaultValue;return {sensitivity:bound(saved.sensitivity,1,.35,2),distance:bound(saved.distance,6,3,9),reducedMotion:typeof saved.reducedMotion==='boolean'?saved.reducedMotion:typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches,aimCamera:saved.aimCamera!==false};}
export const useCameraPreferences=create<CameraPreferences&{update:(patch:Partial<CameraPreferences>)=>void}>((set,get)=>({...initial(),update:patch=>{set(patch);try{const {sensitivity,distance,reducedMotion,aimCamera}=get();localStorage.setItem('codeverse-camera-v7',JSON.stringify({sensitivity,distance,reducedMotion,aimCamera}));}catch{}}}));
/** Clip every candidate camera segment, including interpolated positions, not only its target. */
export function safeCamera(target:V3,desired:V3,walls:Collider[]):V3{let at=1;for(const c of walls){const hit=segmentBox(target,desired,c,.18);if(hit!==null&&hit>0.001)at=Math.min(at,Math.max(.01,hit-.04));}return target.map((v,i)=>v+(desired[i]-v)*at) as V3;}
