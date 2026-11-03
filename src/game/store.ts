import {create} from 'zustand';
import {CHALLENGES,ITEM_INFO,LOOT,SPAWN,distanceXZ,missionById,type ItemKind,type MissionId,type V3} from './world';
export type Screen='lobby'|'playing'|'complete';
export type Panel='inventory'|'guide'|'settings'|'progress'|'future'|'help'|null;
export const SAVE_KEY='codeverse-progress-v1';
interface Saved {solved:MissionId[];collected:string[];inventory:Record<ItemKind,number>;health:number;shield:number}
const emptyInventory=()=>({shield:0,health:0,boost:0,hint:0});
export function parseSave(raw:string|null):Saved|null {
  if(!raw)return null;
  try{
    const s=JSON.parse(raw);
    if(s.version!==1||!Array.isArray(s.solved)||!Array.isArray(s.collected)||!s.inventory)return null;
    const solved=[...new Set(s.solved.filter((x:unknown)=>CHALLENGES.some(c=>c.id===x)))] as MissionId[];
    const collected=[...new Set(s.collected.filter((x:unknown)=>LOOT.some(l=>l.id===x)))] as string[];
    const inventory=emptyInventory();
    for(const k of Object.keys(inventory) as ItemKind[])inventory[k]=Number.isInteger(s.inventory[k])?Math.max(0,Math.min(20,s.inventory[k])):0;
    return {solved:solved.includes('primary')?solved:[],collected,inventory,health:100,shield:Math.max(0,Math.min(50,Number(s.shield)||0))};
  }catch{return null;}
}
function readSave(){try{return parseSave(localStorage.getItem(SAVE_KEY));}catch{return null;}}
const initialSave=readSave();
interface State {
  screen:Screen;panel:Panel;position:V3;solved:MissionId[];collected:string[];inventory:Record<ItemKind,number>;
  health:number;shield:number;boostUntil:number;activeChallenge:MissionId|null;feedback:string;answerCorrect:boolean;
  selectedAnswer:number|null;hintVisible:boolean;paused:boolean;toast:{message:string;at:number}|null;
  quality:'high'|'low';muted:boolean;hasSave:boolean;session:number;
  start:(fresh?:boolean)=>void;toLobby:()=>void;setPanel:(p:Panel)=>void;setPaused:(p:boolean)=>void;
  updatePosition:(p:V3)=>void;interact:()=>void;pickup:(id:string)=>boolean;
  openChallenge:(id:MissionId)=>void;chooseAnswer:(i:number)=>void;submitAnswer:()=>void;closeChallenge:()=>void;
  useItem:(kind:ItemKind)=>void;notify:(m:string)=>void;save:()=>void;finish:()=>void;
  setQuality:(q:'high'|'low')=>void;toggleMute:()=>void;
}
export const useGame=create<State>((set,get)=>({
  screen:'lobby',panel:null,position:[...SPAWN],solved:initialSave?.solved??[],collected:initialSave?.collected??[],inventory:initialSave?.inventory??emptyInventory(),health:100,shield:initialSave?.shield??0,boostUntil:0,
  activeChallenge:null,feedback:'',answerCorrect:false,selectedAnswer:null,hintVisible:false,paused:false,toast:null,
  quality:typeof matchMedia!=='undefined'&&matchMedia('(pointer: coarse)').matches?'low':'high',muted:true,hasSave:!!initialSave,session:0,
  start:(fresh=false)=>{
    const saved=fresh?null:readSave();
    set({screen:'playing',panel:null,paused:false,position:[...SPAWN],activeChallenge:null,solved:saved?.solved??[],collected:saved?.collected??[],inventory:saved?.inventory??emptyInventory(),health:100,shield:saved?.shield??0,boostUntil:0,session:get().session+1,feedback:'',toast:{message:'Welcome to DBMS City. Find loot, then follow the green beacon.',at:Date.now()}});
    get().save();
  },
  toLobby:()=>{get().save();set({screen:'lobby',panel:null,paused:false,activeChallenge:null,hasSave:!!readSave()});},
  setPanel:(panel)=>set({panel}),setPaused:(paused)=>set({paused}),updatePosition:(position)=>set({position}),
  notify:(message)=>set({toast:{message,at:Date.now()}}),
  pickup:(id)=>{
    const s=get(),item=LOOT.find(i=>i.id===id);
    if(s.screen!=='playing'||s.paused||s.panel||s.activeChallenge||!item||s.collected.includes(id)||distanceXZ(s.position,item.position)>2.8)return false;
    set({collected:[...s.collected,id],inventory:{...s.inventory,[item.kind]:s.inventory[item.kind]+1}});
    get().notify(`${ITEM_INFO[item.kind].name} added to inventory`);get().save();return true;
  },
  interact:()=>{
    const s=get();if(s.screen!=='playing'||s.paused||s.panel||s.activeChallenge)return;
    const near=LOOT.filter(l=>!s.collected.includes(l.id)).sort((a,b)=>distanceXZ(s.position,a.position)-distanceXZ(s.position,b.position))[0];
    if(near&&distanceXZ(s.position,near.position)<2.8){s.pickup(near.id);return;}
    const c=CHALLENGES.find(c=>distanceXZ(s.position,c.position)<4);
    if(c){s.openChallenge(c.id);return;}
    if(distanceXZ(s.position,[0,0,-29])<4){s.finish();return;}
    s.notify('Move closer to a loot cache, glowing terminal or extraction beacon.');
  },
  openChallenge:(id)=>{
    const s=get(),c=missionById(id);
    if(s.screen!=='playing'||distanceXZ(s.position,c.position)>=4||s.paused||s.panel)return;
    if(id!=='primary'&&!s.solved.includes('primary')){s.notify('Unlock the Primary Key Gate first.');return;}
    set({activeChallenge:id,selectedAnswer:null,feedback:'',hintVisible:false,answerCorrect:s.solved.includes(id)});
  },
  chooseAnswer:(selectedAnswer)=>{if(!get().answerCorrect)set({selectedAnswer,feedback:''});},
  submitAnswer:()=>{
    const s=get();if(!s.activeChallenge||s.answerCorrect||s.selectedAnswer===null)return;
    const c=missionById(s.activeChallenge);
    if(s.selectedAnswer===c.answer){
      set({solved:[...s.solved,c.id],answerCorrect:true,feedback:c.explanation});get().save();
    }else set({feedback:'That does not fit these records. Check the data and try another answer. Nex can help with a hint.'});
  },
  closeChallenge:()=>set({activeChallenge:null,feedback:'',answerCorrect:false,selectedAnswer:null,hintVisible:false}),
  useItem:(kind)=>{
    const s=get();if(s.inventory[kind]<1)return;
    if(kind==='health'&&s.health>=100){s.notify('Health is already full. Med kit kept in your inventory.');return;}
    if(kind==='shield'&&s.shield>=50){s.notify('Shield is already charged. Cell kept in your inventory.');return;}
    if(kind==='hint'&&!s.activeChallenge){s.notify('Open a DBMS terminal to use a hint card.');return;}
    if(kind==='hint'&&(s.hintVisible||s.answerCorrect))return;
    set({inventory:{...s.inventory,[kind]:s.inventory[kind]-1},...(kind==='shield'?{shield:50}:{}),...(kind==='health'?{health:Math.min(100,s.health+30)}:{}),...(kind==='boost'?{boostUntil:Date.now()+15000}:{}),...(kind==='hint'?{hintVisible:true}:{})});
    get().notify(kind==='hint'?'Nex decoded a hint.':`${ITEM_INFO[kind].name} activated`);get().save();
  },
  save:()=>{const s=get();try{localStorage.setItem(SAVE_KEY,JSON.stringify({version:1,solved:s.solved,collected:s.collected,inventory:s.inventory,health:s.health,shield:s.shield}));set({hasSave:true});}catch{s.notify('Local saving is unavailable in this browser. This session still works.');}},
  finish:()=>{const s=get();if(distanceXZ(s.position,[0,0,-29])>=4)return;if(s.solved.length===3){s.save();set({screen:'complete'});}else s.notify('Complete all three DBMS terminals to activate extraction.');},
  setQuality:(quality)=>set({quality}),toggleMute:()=>set(s=>({muted:!s.muted})),
}));
