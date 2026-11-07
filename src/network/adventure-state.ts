import type {CombatState,WeaponId} from '../game/combat/types';
import type {ItemKind} from '../game/world';
import {create} from 'zustand';
import {useGame,emptyInventory} from '../game/store';
import {createCombat,unlockWeapon} from '../game/combat/engine';
import {adventureBridge} from '../game/adventure/bridge';
import {adventureMission,PORTAL} from '../game/adventure/catalog';
import {adventureAction,adventureView,adventureTarget,createAdventure,resumeAdventure,tickAdventure,type AdventureRun,type AdventureView} from '../game/adventure/runtime';
import {adventureColliders,adventureSurface,mechanismNodePosition,spatialDistance,recordPosition} from '../game/adventure/geometry';
import {realtime} from './client';
import {useMultiplayer} from './state';
import type {RoomInfo} from './protocol';
import type {WorldId} from '../game/universe/worlds';
import {input} from '../game/input';
const SAVE='codeverse-adventure-v7';
interface StoryGear {owned:WeaponId[];energy:number;magazine:number;reserve:number;shield:number;inventory:Record<ItemKind,number>}
function parseGear(value:unknown):StoryGear|null{if(!value||typeof value!=='object')return null;const v=value as Record<string,unknown>;if(!Array.isArray(v.owned))return null;const bound=(n:unknown,max:number)=>typeof n==='number'&&Number.isFinite(n)?Math.max(0,Math.min(max,n)):0,inventory=emptyInventory();for(const kind of Object.keys(inventory) as ItemKind[])inventory[kind]=Math.floor(bound((v.inventory as Record<string,unknown>|undefined)?.[kind],20));return {owned:v.owned.filter((w):w is WeaponId=>['blaster','plasma','logic'].includes(String(w))),energy:bound(v.energy,100),magazine:Math.floor(bound(v.magazine,12)),reserve:Math.floor(bound(v.reserve,240)),shield:bound(v.shield,50),inventory};}
function currentGear():StoryGear{const s=useGame.getState(),p=s.combat.player;return {owned:[...p.owned],energy:p.energy,magazine:p.magazine,reserve:p.reserve,shield:p.shield,inventory:{...s.inventory}};}
function applyStoryGear(c:CombatState,gear:StoryGear|null){if(!gear)return;c.player.owned=[...gear.owned];c.player.weapon=gear.owned[0]??'blaster';c.player.energy=gear.energy;c.player.reserve=gear.reserve;c.player.magazine=gear.magazine;c.player.shield=gear.shield;}

interface Summary {progress:{mission:string;clears:number;xp:number}[];checkpoints:{id:string;mission:string;status:string;updated_at:string}[]}
interface AdventureState {preferredMission?:string;board:boolean;terminal:boolean;view:AdventureView|null;busy:boolean;error:string;result:{message:string;columns?:string[];rows?:unknown[][]}|null;progress:string[];checkpoints:Summary['checkpoints'];localResume:AdventureRun|null}
function readLocal(){try{const raw=localStorage.getItem(SAVE);if(!raw||raw.length>100000)return null;const data=JSON.parse(raw);if(data.version!==1||!Array.isArray(data.progress))return null;const r=data.run as AdventureRun|undefined;if(r&&(!adventureMission(r.mission)||!Number.isInteger(r.stage)||r.stage<0||r.stage>5||!Number.isInteger(r.seed)||!Array.isArray(r.roster)||r.roster.length!==1||r.roster[0].id!=='local'||!Number.isInteger(r.checkpoint)||r.checkpoint<0||r.checkpoint>5||!r.records||!Array.isArray(r.records.local)||!r.evidence||!Array.isArray(r.collected)||!Array.isArray(r.learned)||!r.event||!Array.isArray(r.event.collected)||!r.mechanisms?.local||r.mechanisms.local.kind!==adventureMission(r.mission)?.kind||!Array.isArray(r.mechanisms.local.ops)||r.mechanisms.local.ops.length>64))return {progress:data.progress,run:null,gear:parseGear(data.gear)};return {progress:data.progress.filter((id:unknown)=>typeof id==='string'&&!!adventureMission(id)),run:r??null,gear:parseGear(data.gear)};}catch{return null;}}
const initial=readLocal();let localProgress:string[]=initial?.progress??[],localGear:StoryGear|null=initial?.gear??null;let local:AdventureRun|null=null,previous:ReturnType<typeof useGame.getState>|null=null,publish=0,generation=0;
export const useAdventure=create<AdventureState>(()=>({board:false,terminal:false,view:null,busy:false,error:'',result:null,progress:initial?.progress??[],checkpoints:[],localResume:initial?.run??null}));
const actors=()=>{const s=useGame.getState();return [{id:'local',name:'Explorer',position:s.combat.player.position,connected:true,combat:s.combat}];};
function localView(){if(local)useAdventure.setState({view:adventureView(local,useGame.getState().combat,'local')});}
function saveLocal(){if(realtime.room)return;if(local&&useGame.getState().adventureSession)localGear=currentGear();try{localStorage.setItem(SAVE,JSON.stringify({version:1,progress:localProgress,gear:localGear,run:local??useAdventure.getState().localResume}));if(local)useAdventure.setState({localResume:structuredClone(local)});}catch{useGame.getState().notify('Adventure saving is unavailable. This session still works.');}}
export function leaveAdventure(){generation++;if(realtime.room){void realtime.leave().catch(e=>useAdventure.setState({error:String(e)}));return;}saveLocal();if(previous){const restore=previous;previous=null;local=null;useGame.setState({...restore,screen:'lobby',paused:false,panel:null,activeChallenge:null,activePuzzle:null},true);}useAdventure.setState({view:null,board:false,terminal:false});input.reset();}
export function startLocalAdventure(mission:string,resume=false){
 if(realtime.room){void startOnlineAdventure(mission);return;}const m=adventureMission(mission),s=useGame.getState();if(!m)return;if(!resume&&m.prerequisite&&!useAdventure.getState().progress.includes(m.prerequisite)){useAdventure.setState({error:'Complete the preceding adventure first.'});return;}
 generation++;if(s.adventureSession)localGear=currentGear();if(!previous)previous=s;const c=createCombat(s.difficulty,m.world);c.adventure=true;c.enemies=[];c.operations.forEach(o=>o.status='locked');applyStoryGear(c,localGear);c.shieldUnlocked=localProgress.includes('database-breach');c.empUnlocked=localProgress.includes('deadlock-emergency');c.precision=localProgress.includes('binary-expedition');const candidate=resume?useAdventure.getState().localResume:null,saved=candidate?.status!=='complete'?candidate:null;
 local=saved&&saved.mission===mission?resumeAdventure(saved,crypto.randomUUID(),0):createAdventure(crypto.randomUUID(),mission,Math.floor(Math.random()*99999)+1,[{id:'local',name:'Explorer'}]);
 const position=saved?adventureTarget(local):[0,0,17] as [number,number,number];c.player.position=[...position];if(saved&&local.collected.includes('local')){unlockWeapon(c,'blaster');c.player.energy=60;}
 useGame.setState({screen:'playing',world:m.world,mode:'combat',adventureSession:true,combat:c,position:[...position],inventory:localGear?{...localGear.inventory}:emptyInventory(),collected:[],solved:[],health:100,shield:c.player.shield,panel:null,activePuzzle:null,activeChallenge:null,paused:false,combatCompleted:0,lastCombatEvent:0,session:s.session+1});useAdventure.setState({progress:localProgress,board:false,terminal:false,error:'',result:null});input.reset();localView();saveLocal();
}
export async function refreshAdventure(){const room=realtime.room?.id,token=realtime.access,stamp=generation;if(!useMultiplayer.getState().profile||realtime.room?.mode!=='adventure')return;try{const summary=await realtime.api<Summary>('/api/adventure');if(stamp===generation&&realtime.room?.id===room&&realtime.access===token)useAdventure.setState({progress:summary.progress.map(p=>p.mission),checkpoints:summary.checkpoints});}catch(e){if(stamp===generation)useAdventure.setState({error:e instanceof Error?e.message:'Adventure service unavailable.'});}}

export async function createAdventureRoom(world:WorldId,capacity:number){
 if(!useMultiplayer.getState().profile){useAdventure.setState({board:false});useMultiplayer.getState().open('profile');return;}
 useAdventure.setState({busy:true,error:''});try{if(local)leaveAdventure();const room=await realtime.api<RoomInfo>('/api/rooms/create',{name:'CodeVerse Adventure',world,topic:'general',mode:'adventure',privacy:'private',capacity});await realtime.api('/api/rooms/join',{id:room.id,code:room.inviteCode});await refreshAdventure();}catch(e){useAdventure.setState({error:e instanceof Error?e.message:'Could not create adventure room.'});}finally{useAdventure.setState({busy:false});}
}
export async function startOnlineAdventure(mission:string,resume?:string){const stamp=generation,room=realtime.room?.id,token=realtime.access;useAdventure.setState({busy:true,error:''});try{const view=await realtime.api<AdventureView>('/api/adventure/start',{mission,resume});if(stamp!==generation||room!==realtime.room?.id||token!==realtime.access)return;useAdventure.setState({view,board:false,terminal:false,result:null});input.reset();}catch(e){if(stamp===generation)useAdventure.setState({error:e instanceof Error?e.message:'Could not start adventure.'});}finally{if(stamp===generation)useAdventure.setState({busy:false});}}
export async function adventureCommand(action:string,data:Record<string,unknown>={}){
 const stamp=generation,room=realtime.room?.id,token=realtime.access;const state=useAdventure.getState();if(!state.view||state.busy)return;useAdventure.setState({busy:true,error:''});input.reset();
 try{if(realtime.room){const response=await realtime.api<{view:AdventureView;result?:AdventureState['result']}>('/api/adventure/action',{...data,action,run:state.view.id,revision:state.view.revision});if(stamp!==generation||room!==realtime.room?.id||token!==realtime.access)return;useAdventure.setState({view:response.view,result:response.result??null});if(response.view.status==='complete')await refreshAdventure();}
  else if(local){const result=adventureAction(local,useGame.getState().combat,actors(),'local',action,{...data,revision:local.revision},useGame.getState().combat.time);if(local.status==='complete'&&!localProgress.includes(local.mission)){localProgress=[...localProgress,local.mission];useAdventure.setState({progress:localProgress});}useAdventure.setState({result:result??null});localView();saveLocal();}
 }catch(e){if(stamp===generation)useAdventure.setState({error:e instanceof Error?e.message:'Adventure action failed.'});}finally{if(stamp===generation)useAdventure.setState({busy:false});}
}
export async function travelAdventure(world:WorldId){const s=useGame.getState(),v=useAdventure.getState().view;if(v?.status==='active'||spatialDistance(s.position,PORTAL)>=3){useAdventure.setState({error:'Finish the active mission and gather at the landing portal.'});return;}if(realtime.room){try{await realtime.api('/api/adventure/travel',{world});}catch(e){useAdventure.setState({error:String(e)});}return;}
 saveLocal();local=null;const c=createCombat(s.difficulty,world);c.adventure=true;c.enemies=[];c.operations.forEach(o=>o.status='locked');applyStoryGear(c,currentGear());c.shieldUnlocked=localProgress.includes('database-breach');c.empUnlocked=localProgress.includes('deadlock-emergency');c.precision=localProgress.includes('binary-expedition');useGame.setState({world,combat:c,position:[0,0,17],session:s.session+1});useAdventure.setState({view:null,board:true,terminal:false});input.reset();
}
adventureBridge.active=()=>useGame.getState().adventureSession;
adventureBridge.save=saveLocal;adventureBridge.leave=leaveAdventure;
adventureBridge.walls=()=>adventureBridge.active()?adventureColliders(useGame.getState().world,{mission:useAdventure.getState().view?.mission,routeOpen:useAdventure.getState().view?.routeOpen??false}):null;
adventureBridge.surface=(x,z,height)=>adventureBridge.active()?adventureSurface(useGame.getState().world,x,z,height,{mission:useAdventure.getState().view?.mission,routeOpen:useAdventure.getState().view?.routeOpen??false}):null;
adventureBridge.tick=(c,dt)=>{if(!local||realtime.room)return;tickAdventure(local,c,actors(),c.time,dt);publish+=dt;if(publish>.1){publish=0;localView();}if(local.revision!==useAdventure.getState().localResume?.revision)saveLocal();};
adventureBridge.recover=()=>{if(!local)return;const s=useGame.getState(),p=s.combat.player;if(p.status==='alive')return;const target=adventureTarget(local);Object.assign(p,{position:[...target],health:100,shield:0,status:'alive',reviving:false,invulnerableUntil:s.combat.time+5});if(local.status==='failed'){local=resumeAdventure(local,local.id,s.combat.time);s.combat.enemies.splice(0,s.combat.enemies.length);}useGame.setState({position:[...target],session:s.session+1,paused:false,panel:null});localView();saveLocal();};
adventureBridge.interact=()=>{
 if(!adventureBridge.active())return false;const s=useGame.getState(),v=useAdventure.getState().view,m=v?adventureMission(v.mission):null;
 if(v?.status==='active'&&m){if(v.stage===1&&spatialDistance(s.position,m.entry)<3){void adventureCommand('cache');return true;}if(v.stage===5&&spatialDistance(s.position,m.core)<2.8){void adventureCommand('core');return true;}
  if(m.kind==='join'&&v.stage===2){const record=['students','marks'].find(table=>!v.records.includes(table)&&spatialDistance(s.position,recordPosition(m.terminal,table))<1.2);if(record){void adventureCommand('record',{table:record});return true;}}
  if(v.mechanism){const node=v.mechanism.nodes.find((_,i)=>spatialDistance(s.position,mechanismNodePosition(m.terminal,i,v.mechanism!.nodes.length))<1.3);if(node){void adventureCommand('step',{operation:node.id});return true;}if(spatialDistance(s.position,m.terminal)<4){useAdventure.setState({terminal:true});input.reset();return true;}}
 }
 if(spatialDistance(s.position,PORTAL)<3){useAdventure.setState({board:true});input.reset();return true;}return false;
};
realtime.on((type,payload)=>{if(type==='roomJoined'){generation++;const room=payload as RoomInfo;useAdventure.setState({view:null,terminal:false,board:room.mode==='adventure',busy:false,error:'',result:null});if(room.mode==='adventure')void refreshAdventure();}
 if(type==='snapshot'){const snapshot=payload as import('./protocol').RoomSnapshot;if(snapshot.room.mode==='adventure')useAdventure.setState({view:snapshot.adventure??null});}
 if(type==='leftRoom'){generation++;useAdventure.setState({view:null,board:false,terminal:false,busy:false,result:null,progress:localProgress});}
 if(type==='adventureComplete')void refreshAdventure();
});
