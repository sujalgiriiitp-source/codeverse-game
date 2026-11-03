import {create} from 'zustand';
import {CHALLENGES,COMBAT_CHALLENGES,COMBAT_LOOT,ITEM_INFO,LOOT,SPAWN,challengesForMode,distanceXZ,lootForMode,missionById,type ItemKind,type MissionId,type V3} from './world';
import {activateSpeed,beginRevive,createCombat,equipWeapon,rechargeShield,recoverCheckpoint,reloadWeapon,restoreOperations,rewardConcept,unlockWeapon,useEMP} from './combat/engine';
import type {CombatState,Difficulty,OperationId,WeaponId} from './combat/types';
export type Screen='lobby'|'playing'|'complete';
export type Panel='inventory'|'guide'|'settings'|'progress'|'future'|'help'|null;
export type GameMode='learning'|'combat';
export const SAVE_KEY='codeverse-progress-v1';
export const COMBAT_SAVE_KEY='codeverse-combat-v2';
interface Saved {solved:MissionId[];collected:string[];inventory:Record<ItemKind,number>;health:number;shield:number}
interface CombatSaved extends Saved {owned:WeaponId[];completed:OperationId[];energy:number;magazine:number;reserve:number}
export const emptyInventory=():Record<ItemKind,number>=>({shield:0,health:0,boost:0,hint:0,blaster:0,plasma:0,ammo:0,logicBoost:0,revive:0});
function bounded(n:unknown,max:number){return typeof n==='number'&&Number.isFinite(n)?Math.max(0,Math.min(max,n)):0;}
function savedInventory(raw:Record<string,unknown>){const inventory=emptyInventory();for(const k of Object.keys(inventory) as ItemKind[])inventory[k]=Number.isInteger(raw[k])?bounded(raw[k],20):0;return inventory;}
export function parseSave(raw:string|null):Saved|null {
  if(!raw)return null;try{const s=JSON.parse(raw);
    if(s.version!==1||!Array.isArray(s.solved)||!Array.isArray(s.collected)||!s.inventory)return null;
    const solved=[...new Set(s.solved.filter((x:unknown)=>CHALLENGES.some(c=>c.id===x)))] as MissionId[];
    const collected=[...new Set(s.collected.filter((x:unknown)=>LOOT.some(l=>l.id===x)))] as string[];
    return {solved:solved.includes('primary')?solved:[],collected,inventory:savedInventory(s.inventory),health:100,shield:bounded(s.shield,50)};
  }catch{return null;}
}
export function parseCombatSave(raw:string|null):CombatSaved|null{
  if(!raw)return null;try{const s=JSON.parse(raw);
    if(s.version!==2||!Array.isArray(s.solved)||!Array.isArray(s.collected)||!s.inventory||!Array.isArray(s.owned)||!Array.isArray(s.completed))return null;
    const solved=[...new Set(s.solved.filter((x:unknown)=>COMBAT_CHALLENGES.some(c=>c.id===x)))] as MissionId[];
    const collected=[...new Set(s.collected.filter((x:unknown)=>COMBAT_LOOT.some(l=>l.id===x)))] as string[];
    const owned=[...new Set(s.owned.filter((x:unknown)=>x==='blaster'||x==='plasma'||x==='logic'&&solved.includes('join')))] as WeaponId[];
    const completed:OperationId[]=[];for(const id of ['defender','assault','escape'] as OperationId[]){if(s.completed.includes(id))completed.push(id);else break;}
    return {solved,collected,owned,completed,inventory:savedInventory(s.inventory),health:100,shield:bounded(s.shield,50),energy:bounded(s.energy,100),magazine:Math.floor(bounded(s.magazine,12)),reserve:Math.floor(bounded(s.reserve,240))};
  }catch{return null;}
}
function readSave(){try{return parseSave(localStorage.getItem(SAVE_KEY));}catch{return null;}}
function readCombatSave(){try{return parseCombatSave(localStorage.getItem(COMBAT_SAVE_KEY));}catch{return null;}}
function hydrateCombat(saved:CombatSaved|null,difficulty:Difficulty){
  const c=createCombat(difficulty);if(saved){c.solved=[...saved.solved];c.collected=saved.collected.length;c.player.owned=[...saved.owned];
    if(c.solved.includes('join'))unlockWeapon(c,'logic');c.player.weapon=c.player.owned[0]??'blaster';
    c.player.energy=saved.energy;c.player.shield=saved.shield;c.player.magazine=saved.magazine;c.player.reserve=saved.reserve;
    restoreOperations(c,saved.completed);c.player.position=[...c.checkpoint];
  }return c;
}
const initialSave=readCombatSave();
interface State {
  screen:Screen;mode:GameMode;difficulty:Difficulty;combat:CombatState;combatRevision:number;combatCompleted:number;lastCombatEvent:number;
  panel:Panel;position:V3;solved:MissionId[];collected:string[];inventory:Record<ItemKind,number>;
  health:number;shield:number;boostUntil:number;activeChallenge:MissionId|null;feedback:string;answerCorrect:boolean;
  selectedAnswer:number|null;hintVisible:boolean;paused:boolean;toast:{message:string;at:number}|null;
  quality:'high'|'low';muted:boolean;hasSave:boolean;session:number;
  start:(fresh?:boolean,mode?:GameMode)=>void;toLobby:()=>void;setMode:(mode:GameMode)=>void;setDifficulty:(d:Difficulty)=>void;
  setPanel:(p:Panel)=>void;setPaused:(p:boolean)=>void;updatePosition:(p:V3)=>void;interact:()=>void;pickup:(id:string)=>boolean;
  openChallenge:(id:MissionId)=>void;chooseAnswer:(i:number)=>void;submitAnswer:()=>void;closeChallenge:()=>void;
  useItem:(kind:ItemKind)=>void;notify:(m:string)=>void;save:()=>void;finish:()=>void;
  publishCombat:()=>void;equip:(id:WeaponId)=>void;reload:()=>void;special:()=>void;defense:()=>void;selfRevive:()=>void;recover:()=>void;
  setQuality:(q:'high'|'low')=>void;toggleMute:()=>void;
}
export const useGame=create<State>((set,get)=>({
  screen:'lobby',mode:'combat',difficulty:'easy',combat:hydrateCombat(initialSave,'easy'),combatRevision:0,combatCompleted:0,lastCombatEvent:0,
  panel:null,position:[...SPAWN],solved:initialSave?.solved??[],collected:initialSave?.collected??[],inventory:initialSave?.inventory??emptyInventory(),health:100,shield:initialSave?.shield??0,boostUntil:0,
  activeChallenge:null,feedback:'',answerCorrect:false,selectedAnswer:null,hintVisible:false,paused:false,toast:null,
  quality:typeof matchMedia!=='undefined'&&matchMedia('(pointer: coarse)').matches?'low':'high',muted:true,hasSave:!!initialSave,session:0,
  start:(fresh=false,mode='learning')=>{
    const saved=fresh?null:mode==='combat'?readCombatSave():readSave(),combat=hydrateCombat(mode==='combat'?saved as CombatSaved:null,get().difficulty);
    set({mode,combat,combatRevision:0,combatCompleted:combat.operations.filter(o=>o.status==='complete').length,lastCombatEvent:0,
      screen:'playing',panel:null,paused:false,position:mode==='combat'?[...combat.player.position]:[...SPAWN],activeChallenge:null,
      solved:saved?.solved??[],collected:saved?.collected??[],inventory:saved?.inventory??emptyInventory(),health:100,shield:saved?.shield??0,boostUntil:0,
      session:get().session+1,feedback:'',toast:{message:mode==='combat'?'Combat Operations online. Collect your Energy Blaster near the landing zone.':'Welcome to DBMS City. Find loot, then follow the green beacon.',at:Date.now()}});
    get().save();
  },
  setMode:(mode)=>{if(get().screen!=='lobby')return;const saved=mode==='combat'?readCombatSave():readSave();set({mode,hasSave:!!saved,solved:saved?.solved??[],collected:saved?.collected??[],inventory:saved?.inventory??emptyInventory()});},
  setDifficulty:(difficulty)=>{if(get().screen==='lobby')set({difficulty});},
  toLobby:()=>{get().save();set({screen:'lobby',panel:null,paused:false,activeChallenge:null});},
  setPanel:(panel)=>set({panel}),setPaused:(paused)=>set({paused}),updatePosition:(position)=>{if(get().mode==='combat')get().combat.player.position=[...position];set({position});},
  notify:(message)=>set({toast:{message,at:Date.now()}}),
  pickup:(id)=>{
    const s=get(),item=lootForMode(s.mode).find(i=>i.id===id);
    if(s.screen!=='playing'||s.paused||s.panel||s.activeChallenge||s.mode==='combat'&&s.combat.player.status!=='alive'||!item||s.collected.includes(id)||distanceXZ(s.position,item.position)>2.8)return false;
    const inventory={...emptyInventory(),...s.inventory,[item.kind]:(s.inventory[item.kind]??0)+1};
    if(s.mode==='combat'){if(item.kind==='blaster'||item.kind==='plasma')unlockWeapon(s.combat,item.kind);s.combat.collected=s.collected.length+1;s.combat.player.pickupAt=s.combat.time;}
    set({collected:[...s.collected,id],inventory});get().notify(`${ITEM_INFO[item.kind].name} added to inventory`);get().save();get().publishCombat();return true;
  },
  interact:()=>{
    const s=get();if(s.screen!=='playing'||s.paused||s.panel||s.activeChallenge||s.mode==='combat'&&s.combat.player.status!=='alive')return;
    const near=lootForMode(s.mode).filter(l=>!s.collected.includes(l.id)).sort((a,b)=>distanceXZ(s.position,a.position)-distanceXZ(s.position,b.position))[0];
    if(near&&distanceXZ(s.position,near.position)<2.8){s.pickup(near.id);return;}
    const c=challengesForMode(s.mode).find(c=>distanceXZ(s.position,c.position)<4);
    if(c){s.openChallenge(c.id);return;}
    if(distanceXZ(s.position,[0,0,-29])<4){s.finish();return;}
    s.notify('Move closer to a loot cache, glowing terminal or extraction beacon.');
  },
  openChallenge:(id)=>{
    const s=get(),c=challengesForMode(s.mode).find(c=>c.id===id);
    if(!c||s.screen!=='playing'||distanceXZ(s.position,c.position)>=4||s.paused||s.panel||s.mode==='combat'&&s.combat.player.status!=='alive')return;
    if(s.mode==='learning'&&id!=='primary'&&!s.solved.includes('primary')){s.notify('Unlock the Primary Key Gate first.');return;}
    set({activeChallenge:id,selectedAnswer:null,feedback:'',hintVisible:false,answerCorrect:s.solved.includes(id)});
  },
  chooseAnswer:(selectedAnswer)=>{if(!get().answerCorrect)set({selectedAnswer,feedback:''});},
  submitAnswer:()=>{
    const s=get();if(!s.activeChallenge||s.answerCorrect||s.selectedAnswer===null)return;const c=missionById(s.activeChallenge);
    if(s.selectedAnswer===c.answer){
      if(s.mode==='combat'){rewardConcept(s.combat,c.id);if(c.id==='index')set({inventory:{...s.inventory,boost:(s.inventory.boost??0)+1}});}
      set({solved:[...s.solved,c.id],answerCorrect:true,feedback:c.explanation});get().publishCombat();get().save();
    }else set({feedback:`That does not fit these records. ${c.hint} Inspect the table and try another answer.`});
  },
  closeChallenge:()=>set({activeChallenge:null,feedback:'',answerCorrect:false,selectedAnswer:null,hintVisible:false}),
  useItem:(kind)=>{
    const s=get();if(s.screen!=='playing'||(s.inventory[kind]??0)<1)return;
    if(s.mode==='combat'&&(kind==='blaster'||kind==='plasma')){s.equip(kind);return;}
    if(s.mode==='combat'&&kind==='revive'){s.selfRevive();return;}
    const p=s.combat.player,health=s.mode==='combat'?p.health:s.health,shield=s.mode==='combat'?p.shield:s.shield;
    if(s.mode==='combat'&&p.status!=='alive'){s.notify('Use a Revive Token or checkpoint recovery first.');return;}
    if(kind==='health'&&health>=100){s.notify('Health is already full. Med kit kept in your inventory.');return;}
    if(kind==='shield'&&shield>=50){s.notify('Shield is already charged. Battery kept in your inventory.');return;}
    if(kind==='hint'&&!s.activeChallenge){s.notify('Open a DBMS terminal to use a hint card.');return;}
    if(kind==='hint'&&(s.hintVisible||s.answerCorrect))return;
    if(s.mode==='combat'){
      if(kind==='shield')p.shield=50;if(kind==='health')p.health=Math.min(100,p.health+30);if(kind==='boost')activateSpeed(s.combat);
      if(kind==='ammo'){p.reserve=Math.min(240,p.reserve+24);p.energy=Math.min(100,p.energy+10);}
      if(kind==='logicBoost'){p.logicUntil=s.combat.time+15;p.energy=Math.min(100,p.energy+25);}
    }
    set({inventory:{...s.inventory,[kind]:s.inventory[kind]-1},...(kind==='shield'?{shield:50}:{}),...(kind==='health'?{health:Math.min(100,health+30)}:{}),...(kind==='boost'?{boostUntil:Date.now()+15000}:{}),...(kind==='hint'?{hintVisible:true}:{})});
    get().notify(kind==='hint'?'Nex decoded a hint.':`${ITEM_INFO[kind].name} activated`);get().publishCombat();get().save();
  },
  equip:(id)=>{if(equipWeapon(get().combat,id))get().publishCombat();},
  reload:()=>{if(get().mode==='combat'){reloadWeapon(get().combat);get().publishCombat();}},
  special:()=>{if(get().mode==='combat'){if(!useEMP(get().combat))get().notify('EMP needs 40 energy and its 12-second cooldown.');get().publishCombat();}},
  defense:()=>{if(get().mode==='combat'){if(!rechargeShield(get().combat))get().notify('Decode Primary Key first. Shield recharge needs 15 energy and a ready cooldown.');get().publishCombat();}},
  selfRevive:()=>{const s=get();if(s.mode!=='combat'||(s.inventory.revive??0)<1){s.notify('No Revive Token. Checkpoint recovery remains available.');return;}
    if(beginRevive(s.combat)){set({inventory:{...s.inventory,revive:s.inventory.revive-1}});get().publishCombat();get().save();}},
  recover:()=>{const s=get();if(s.mode!=='combat')return;recoverCheckpoint(s.combat);set({position:[...s.combat.player.position],panel:null,paused:false,activeChallenge:null,session:s.session+1});get().publishCombat();get().save();},
  publishCombat:()=>{
    const s=get();if(s.mode!=='combat')return;const c=s.combat,completed=c.operations.filter(o=>o.status==='complete').length;
    const message=c.events.filter(e=>e.id>s.lastCombatEvent&&e.message).at(-1)?.message;
    set({combatRevision:s.combatRevision+1,health:c.player.health,shield:c.player.shield,position:[...c.player.position],lastCombatEvent:c.eventId,combatCompleted:completed,
      ...(message?{toast:{message,at:Date.now()}}:{}),...(completed===3?{screen:'complete' as Screen}:{}),});
    if(completed>s.combatCompleted)get().save();
  },
  save:()=>{const s=get();try{
    const base={solved:s.solved,collected:s.collected,inventory:s.inventory,health:s.health,shield:s.shield};
    localStorage.setItem(s.mode==='combat'?COMBAT_SAVE_KEY:SAVE_KEY,JSON.stringify(s.mode==='combat'?{...base,version:2,owned:s.combat.player.owned,completed:s.combat.operations.filter(o=>o.status==='complete').map(o=>o.id),energy:s.combat.player.energy,magazine:s.combat.player.magazine,reserve:s.combat.player.reserve}:{...base,version:1}));set({hasSave:true});
  }catch{s.notify('Local saving is unavailable in this browser. This session still works.');}},
  finish:()=>{const s=get();if(distanceXZ(s.position,[0,0,-29])>=4)return;
    if(s.mode==='combat'){if(s.combat.operations.every(o=>o.status==='complete')){s.save();set({screen:'complete'});}else s.notify('Complete Data Defender, JOIN Tower Assault and Index Garden Escape before extraction.');}
    else if(CHALLENGES.every(c=>s.solved.includes(c.id))){s.save();set({screen:'complete'});}else s.notify('Complete all three DBMS terminals to activate extraction.');},
  setQuality:(quality)=>set({quality}),toggleMute:()=>set(s=>({muted:!s.muted})),
}));
