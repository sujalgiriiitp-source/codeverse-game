import {evaluateDispatch,dispatchStation} from './learning/dispatch';
import {adventureBridge} from './adventure/bridge';
import {create} from 'zustand';
import {onlineBridge} from '../network/bridge';
import {getSite,puzzleNodePosition,sitesFor,worldLoot,WORLDS,type TopicId,type WorldId} from './universe/worlds';
import {applyPuzzleAction,createPuzzle,puzzleView} from './universe/puzzles';
import {completedTopics,parseUniverse,recordLearning,topicReward,UNIVERSE_SAVE_KEY,type Universe} from './universe/progress';

import {CHALLENGES,COMBAT_CHALLENGES,COMBAT_LOOT,ITEM_INFO,LOOT,SPAWN,challengesForMode,distanceXZ,missionById,type ItemKind,type MissionId,type V3} from './world';
import {handlingRewards} from './learning/handling';
import {activateSpeed,beginRevive,createCombat,equipWeapon,rechargeShield,recoverCheckpoint,reloadWeapon,restoreOperations,rewardConcept,unlockWeapon,useEMP} from './combat/engine';
import type {CombatState,Difficulty,OperationId,WeaponId} from './combat/types';
export type Screen='lobby'|'playing'|'complete';
export type Panel='map'|'hub'|'inventory'|'guide'|'settings'|'progress'|'future'|'help'|null;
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
function readUniverse(){try{return parseUniverse(localStorage.getItem(UNIVERSE_SAVE_KEY));}catch{return parseUniverse(null);}}
export function migrateLegacyProgress(u:Universe,saved:CombatSaved|null):Universe {
 if(!saved)return u;let next=u;
 for(const id of saved.solved){const c=missionById(id);next=recordLearning(next,`dbms:${id}`,'dbms',c.title,c.explanation,250);}
 for(const id of saved.completed)next=recordLearning(next,`dbms:${id}`,'dbms',id,'Previously secured DBMS operation.',600);
 const abilities=[...next.abilities];if(saved.solved.includes('primary')&&!abilities.includes('shield'))abilities.push('shield');if(saved.solved.includes('join')&&!abilities.includes('logic'))abilities.push('logic');
 return {...next,abilities,gear:next.gear??{inventory:{...saved.inventory},owned:[...saved.owned],energy:saved.energy,magazine:saved.magazine,reserve:saved.reserve,shield:saved.shield}};
}
const initialSave=readCombatSave(),initialUniverse=migrateLegacyProgress(readUniverse(),initialSave);
function applyGear(c:CombatState,u:Universe){
 handlingRewards.restoreSolo(c.player,u.ledger);
 if(u.gear){const g=u.gear;c.player.owned=[...g.owned];c.player.energy=g.energy;c.player.magazine=g.magazine;c.player.reserve=g.reserve;c.player.shield=g.shield;c.player.weapon=g.owned[0]??'blaster';}
 c.shieldUnlocked=u.abilities.includes('shield');c.precision=u.abilities.includes('precision');c.empUnlocked=c.arena==='dbms'||u.abilities.includes('emp');
 if(u.abilities.includes('logic'))unlockWeapon(c,'logic');
}

interface State {
  world:WorldId;universe:Universe;activePuzzle:TopicId|null;
  selectWorld:(world:WorldId)=>void;startWorld:(fresh?:boolean,mode?:GameMode)=>void;
  openPuzzle:(id:TopicId)=>void;closePuzzle:()=>void;puzzleAction:(action:string,id?:TopicId)=>void;

  adventureSession:boolean;screen:Screen;mode:GameMode;difficulty:Difficulty;combat:CombatState;combatRevision:number;combatCompleted:number;lastCombatEvent:number;
  panel:Panel;position:V3;solved:MissionId[];collected:string[];inventory:Record<ItemKind,number>;
  health:number;shield:number;boostUntil:number;activeChallenge:MissionId|null;feedback:string;answerCorrect:boolean;
  terminalPing:MissionId|null;
  selectedAnswer:number|null;hintVisible:boolean;paused:boolean;toast:{message:string;at:number}|null;
  muted:boolean;hasSave:boolean;session:number;arrival?:string;
  start:(fresh?:boolean,mode?:GameMode)=>void;toLobby:()=>void;setMode:(mode:GameMode)=>void;setDifficulty:(d:Difficulty)=>void;
  setPanel:(p:Panel)=>void;setPaused:(p:boolean)=>void;updatePosition:(p:V3)=>void;interact:()=>void;pickup:(id:string)=>boolean;
  openChallenge:(id:MissionId)=>void;chooseAnswer:(i:number)=>void;submitAnswer:()=>void;closeChallenge:()=>void;
  useItem:(kind:ItemKind)=>void;notify:(m:string)=>void;save:()=>void;finish:()=>void;
  publishCombat:()=>void;equip:(id:WeaponId)=>void;reload:()=>void;special:()=>void;defense:()=>void;selfRevive:()=>void;recover:()=>void;
  toggleMute:()=>void;
}
export function canRecharge(s:State){
  return s.world==='dbms'&&s.mode==='combat'&&s.solved.includes('index')&&
    s.combat.operations[2].status==='ready'&&s.combat.collected>=3&&
    !s.inventory.boost&&s.combat.player.speedUntil<=s.combat.time&&
    distanceXZ(s.position,missionById('index').position)<4;
}
export const useGame=create<State>((set,get)=>({
  world:initialUniverse.selected,universe:initialUniverse,activePuzzle:null,
  adventureSession:false,screen:'lobby',mode:'combat',difficulty:'easy',combat:hydrateCombat(initialSave,'easy'),combatRevision:0,combatCompleted:0,lastCombatEvent:0,
  panel:null,position:[...SPAWN],solved:initialSave?.solved??[],collected:initialSave?.collected??[],inventory:initialSave?.inventory??emptyInventory(),health:100,shield:initialSave?.shield??0,boostUntil:0,
  terminalPing:null,activeChallenge:null,feedback:'',answerCorrect:false,selectedAnswer:null,hintVisible:false,paused:false,toast:null,
  muted:true,hasSave:initialUniverse.selected==='dbms'?!!initialSave:!!initialUniverse.snapshots[initialUniverse.selected],session:0,
  selectWorld:(world)=>{
    if(get().screen!=='lobby')return;
    const {universe,mode}=get();
    const saved=world==='dbms'?(mode==='combat'?readCombatSave():readSave()):universe.snapshots[world];
    set({world,hasSave:!!saved,universe:{...universe,selected:world}});},
  startWorld:(fresh=false,mode=get().mode)=>{
    const s=get();if(s.world==='dbms'){s.start(fresh,mode);return;}
    const u=s.universe,snapshot=u.snapshots[s.world],c=createCombat(s.difficulty,s.world);applyGear(c,u);
    const spawn=snapshot&&!fresh?snapshot.position:SPAWN;c.player.position=[...spawn];
    c.player.health=snapshot&&!fresh?Math.max(30,snapshot.health):100;
    for(const e of c.enemies)if(snapshot?.killed.includes(e.id)){e.state='dead';e.health=0;}
    set({screen:'playing',arrival:undefined,mode,combat:c,position:[...spawn],inventory:{...s.inventory,...u.gear?.inventory},collected:snapshot?.collected??[],solved:[],
      activePuzzle:null,activeChallenge:null,panel:null,paused:false,health:c.player.health,shield:c.player.shield,boostUntil:0,combatCompleted:0,lastCombatEvent:0,combatRevision:0,session:s.session+1});
    s.notify(`${WORLDS[s.world].name} · Follow the direction marker to your next objective.`);get().save();
  },
  openPuzzle:(id)=>{const s=get(),site=getSite(id);if(s.screen!=='playing'||s.world!==site.world||distanceXZ(s.position,site.position)>7||s.paused||s.panel||s.mode==='combat'&&s.combat.player.status!=='alive')return;
    set({activePuzzle:id,universe:{...s.universe,puzzles:{...s.universe.puzzles,[id]:s.universe.puzzles[id]??createPuzzle(id)}}});},
  closePuzzle:()=>{set({activePuzzle:null});get().save();},
  puzzleAction:(command,id=get().activePuzzle??undefined)=>{
    if(!id)return;if(onlineBridge.isActive()){onlineBridge.puzzle(id,command);return;}const s=get(),site=getSite(id);if(s.world!==site.world||s.screen!=='playing'||s.paused||s.panel||distanceXZ(s.position,site.position)>8||s.mode==='combat'&&s.combat.player.status!=='alive')return;
    const before=s.universe.puzzles[id]??createPuzzle(id);if(before.done)return;
    const after=applyPuzzleAction(before,command);let u={...s.universe,actions:{...s.universe.actions,[id]:after.mistakes===before.mistakes?[...(s.universe.actions[id]??[]),command]:(s.universe.actions[id]??[])},puzzles:{...s.universe.puzzles,[id]:after}};
    if(after.done&&!before.done){u=recordLearning(u,`topic:${id}`,site.world,site.name,site.recap,300);const reward=topicReward(id);
      handlingRewards.complete(s.combat.player,id);
      if(reward.ability&&!u.abilities.includes(reward.ability))u={...u,abilities:[...u.abilities,reward.ability]};
      if(reward.item)set({inventory:{...s.inventory,[reward.item]:s.inventory[reward.item]+1}});
      if(id==='stack'){s.combat.player.shield=50;set({shield:50});}
      // Grant only the newly earned ability; do not restore old gear over current combat state.
      s.combat.shieldUnlocked=u.abilities.includes('shield');s.combat.precision=u.abilities.includes('precision');s.combat.empUnlocked=u.abilities.includes('emp');
      if(reward.ability==='logic')unlockWeapon(s.combat,'logic');s.combat.player.energy=Math.min(100,s.combat.player.energy+25);
      s.notify(`${site.name} secured · ${site.reward}`);
    }else if(!s.activePuzzle&&after.feedback)s.notify(after.feedback);
    set({universe:u});get().publishCombat();get().save();
  },
  start:(fresh=false,mode='learning')=>{
    if(get().world!=='dbms'){get().startWorld(fresh,mode);return;}

    const saved=fresh?null:mode==='combat'?readCombatSave():readSave(),combat=hydrateCombat(mode==='combat'?saved as CombatSaved:null,get().difficulty);
    if(!fresh||mode==='learning'){const u=migrateLegacyProgress(get().universe,mode==='combat'?saved as CombatSaved:null);set({universe:u});applyGear(combat,u);}
    set({activePuzzle:null,mode,combat,combatRevision:0,combatCompleted:combat.operations.filter(o=>o.status==='complete').length,lastCombatEvent:0,
      screen:'playing',panel:null,paused:false,position:mode==='combat'?[...combat.player.position]:[...SPAWN],activeChallenge:null,
      solved:saved?.solved??[],collected:saved?.collected??[],inventory:!fresh&&get().universe.gear?{...get().universe.gear!.inventory}:saved?.inventory??emptyInventory(),health:100,shield:mode==='learning'?(saved?.shield??0):combat.player.shield,boostUntil:0,
      terminalPing:null,arrival:undefined,session:get().session+1,feedback:'',toast:{message:mode==='combat'?combat.player.owned.length?'Combat checkpoint restored.':'Press E or tap Interact to collect your blaster.':'Welcome to DBMS City. Find loot, then follow the green beacon.',at:Date.now()}});
    get().save();
  },
  setMode:(mode)=>{if(get().screen!=='lobby')return;const saved=mode==='combat'?readCombatSave():readSave();set({mode,hasSave:get().world==='dbms'?!!saved:!!get().universe.snapshots[get().world],solved:saved?.solved??[],collected:saved?.collected??[],inventory:saved?.inventory??emptyInventory()});},
  setDifficulty:(difficulty)=>{if(get().screen==='lobby')set({difficulty});},
  toLobby:()=>{if(adventureBridge.active()){adventureBridge.leave();return;}if(onlineBridge.isActive()){onlineBridge.leave();return;}get().save();set({screen:'lobby',arrival:undefined,panel:null,paused:false,activeChallenge:null,activePuzzle:null});},
  setPanel:(panel)=>set({panel}),setPaused:(paused)=>set({paused}),updatePosition:(position)=>{if(get().mode==='combat')get().combat.player.position=[...position];set({position});},
  notify:(message)=>set({toast:{message,at:Date.now()}}),
  pickup:(id)=>{
    if(onlineBridge.isActive()){onlineBridge.action('pickup',{id});return false;}
    const s=get(),item=worldLoot(s.world,s.mode).find(i=>i.id===id);
    if(s.screen!=='playing'||s.paused||s.panel||s.activeChallenge||s.activePuzzle||s.mode==='combat'&&s.combat.player.status!=='alive'||!item||s.collected.includes(id)||distanceXZ(s.position,item.position)>2.8)return false;
    const inventory={...emptyInventory(),...s.inventory,[item.kind]:(s.inventory[item.kind]??0)+1};
    if(s.mode==='combat'){if(item.kind==='blaster'||item.kind==='plasma')unlockWeapon(s.combat,item.kind);s.combat.collected=s.collected.length+1;s.combat.player.pickupAt=s.combat.time;}
    set({collected:[...s.collected,id],inventory,universe:recordLearning(s.universe,`loot:${id}`,s.world,ITEM_INFO[item.kind].name,'Collected equipment through exploration.',10)});get().notify(`${ITEM_INFO[item.kind].name} added to inventory`);get().save();get().publishCombat();return true;
  },
  interact:()=>{
    if(onlineBridge.isActive()&&onlineBridge.interact())return;if(adventureBridge.active()&&adventureBridge.interact())return;
    const s=get();if(s.screen!=='playing'||s.paused||s.panel||s.activeChallenge||s.activePuzzle||s.mode==='combat'&&s.combat.player.status!=='alive')return;
    const near=worldLoot(s.world,s.mode).filter(l=>!s.collected.includes(l.id)).sort((a,b)=>distanceXZ(s.position,a.position)-distanceXZ(s.position,b.position))[0];
    if(near&&distanceXZ(s.position,near.position)<2.8){s.pickup(near.id);return;}
    if(s.world!=='dbms'){
      for(const site of sitesFor(s.world)){
        const puzzle=s.universe.puzzles[site.id]??createPuzzle(site.id),view=puzzleView(puzzle);
        const index=view.nodes.findIndex((_,i)=>distanceXZ(s.position,puzzleNodePosition(site,i,view.nodes.length))<1.3);
        if(index>=0&&!puzzle.cleared&&!puzzle.done){s.puzzleAction(view.nodes[index].id,site.id);return;}
      }
      const site=sitesFor(s.world).find(site=>distanceXZ(s.position,site.position)<3.4);if(site){s.openPuzzle(site.id);return;}
      if(distanceXZ(s.position,[0,0,-30])<3.5){s.finish();return;}s.notify('Approach a learning beacon. Interact with a block to manipulate it, or open its workbench at the center.');return;
    }
    const c=challengesForMode(s.mode).find(c=>distanceXZ(s.position,c.position)<4);
    if(c){
      if(c.id==='index'&&!onlineBridge.isActive()&&canRecharge(s)){
        activateSpeed(s.combat);
        s.notify('Boost recharged · Run north to extraction!');
        s.publishCombat();
      }else s.openChallenge(c.id);
      return;
    }
    if(distanceXZ(s.position,[0,0,-29])<4){s.finish();return;}
    s.notify('Move closer to a loot cache, glowing terminal or extraction beacon.');
  },
  openChallenge:(id)=>{
    const s=get(),c=challengesForMode(s.mode).find(c=>c.id===id);
    if(s.world!=='dbms'||!c||s.screen!=='playing'||distanceXZ(s.position,c.position)>=4||s.paused||s.panel||s.mode==='combat'&&s.combat.player.status!=='alive')return;
    if(!onlineBridge.isActive()&&s.mode==='learning'&&id!=='primary'&&!s.solved.includes('primary')){s.notify('Unlock the Primary Key Gate first.');return;}
    set({terminalPing:null,activeChallenge:id,selectedAnswer:null,feedback:'',hintVisible:false,answerCorrect:s.solved.includes(id)&&!onlineBridge.needsContribution(id)});
  },
  chooseAnswer:(selectedAnswer)=>{if(!get().answerCorrect)set({selectedAnswer,feedback:''});},
  submitAnswer:()=>{
    const s=get();if(!s.activeChallenge||s.answerCorrect||s.selectedAnswer===null)return;if(onlineBridge.isActive()){onlineBridge.learn(s.activeChallenge,s.selectedAnswer);return;}const c=missionById(s.activeChallenge);
    if(distanceXZ(s.position,c.position)>=4)return;
    const station=dispatchStation(c.id,s.mode);
    const dispatch=station?evaluateDispatch(station,s.selectedAnswer):null;
    if(dispatch?.correct??(s.selectedAnswer===c.answer)){
      if(s.mode==='combat'){rewardConcept(s.combat,c.id);if(c.id==='index')set({inventory:{...s.inventory,boost:(s.inventory.boost??0)+1}});}
      handlingRewards.complete(s.combat.player,c.id);
      let u=recordLearning(s.universe,`dbms:${c.id}`,'dbms',c.title,dispatch?.explanation??c.explanation,250);
      const ability=c.id==='primary'?'shield':c.id==='join'?'logic':null;if(ability&&!u.abilities.includes(ability))u={...u,abilities:[...u.abilities,ability]};
      set({universe:u,solved:[...s.solved,c.id],answerCorrect:true,feedback:dispatch?.explanation??c.explanation});get().publishCombat();get().save();
    }else set({feedback:dispatch?dispatch.feedback+' Check the records and try another plan.':`That does not fit these records. ${c.hint} Inspect the table and try another answer.`});
  },
  closeChallenge:()=>set({activeChallenge:null,feedback:'',answerCorrect:false,selectedAnswer:null,hintVisible:false}),
  useItem:(kind)=>{
    if(onlineBridge.isActive()){onlineBridge.action('item',{kind});return;}
    const s=get();if(s.screen!=='playing'||(s.inventory[kind]??0)<1)return;
    if(s.mode==='combat'&&(kind==='blaster'||kind==='plasma')){s.equip(kind);return;}
    if(s.mode==='combat'&&kind==='revive'){s.selfRevive();return;}
    const p=s.combat.player,health=s.mode==='combat'?p.health:s.health,shield=s.mode==='combat'?p.shield:s.shield;
    if(s.mode==='combat'&&p.status!=='alive'){s.notify('Use a Revive Token or checkpoint recovery first.');return;}
    if(kind==='health'&&health>=100){s.notify('Health is already full. Med kit kept in your inventory.');return;}
    if(kind==='shield'&&shield>=50){s.notify('Shield is already charged. Battery kept in your inventory.');return;}
    if(kind==='hint'&&!s.activeChallenge&&!s.activePuzzle){s.notify('Open a DBMS terminal to use a hint card.');return;}
    if(kind==='hint'&&s.activePuzzle){s.notify(getSite(s.activePuzzle).hint);return;}
    if(kind==='hint'&&(s.hintVisible||s.answerCorrect))return;
    if(s.mode==='combat'){
      if(kind==='shield')p.shield=50;if(kind==='health')p.health=Math.min(100,p.health+30);if(kind==='boost')activateSpeed(s.combat);
      if(kind==='ammo'){p.reserve=Math.min(240,p.reserve+24);p.energy=Math.min(100,p.energy+10);}
      if(kind==='logicBoost'){p.logicUntil=s.combat.time+15;p.energy=Math.min(100,p.energy+25);}
    }
    set({inventory:{...s.inventory,[kind]:s.inventory[kind]-1},...(kind==='shield'?{shield:50}:{}),...(kind==='health'?{health:Math.min(100,health+30)}:{}),...(kind==='boost'?{boostUntil:Date.now()+15000}:{}),...(kind==='hint'?{hintVisible:true}:{})});
    get().notify(kind==='hint'?'Nex decoded a hint.':`${ITEM_INFO[kind].name} activated`);get().publishCombat();get().save();
  },
  equip:(id)=>{if(onlineBridge.isActive()){onlineBridge.action('equip',{weapon:id});return;}if(equipWeapon(get().combat,id))get().publishCombat();},
  reload:()=>{if(onlineBridge.isActive()){onlineBridge.action('reload');return;}if(get().mode==='combat'){reloadWeapon(get().combat);get().publishCombat();}},
  special:()=>{if(onlineBridge.isActive()){onlineBridge.action('emp');return;}if(get().mode==='combat'){if(!useEMP(get().combat))get().notify('EMP needs 40 energy and its 12-second cooldown.');get().publishCombat();}},
  defense:()=>{if(onlineBridge.isActive()){onlineBridge.action('shield');return;}if(get().mode==='combat'){if(!rechargeShield(get().combat))get().notify('Decode Primary Key first. Shield recharge needs 15 energy and a ready cooldown.');get().publishCombat();}},
  selfRevive:()=>{if(onlineBridge.isActive()){onlineBridge.action('item',{kind:'revive'});return;}const s=get();if(s.mode!=='combat'||(s.inventory.revive??0)<1){s.notify('No Revive Token. Checkpoint recovery remains available.');return;}
    if(beginRevive(s.combat)){set({inventory:{...s.inventory,revive:s.inventory.revive-1}});get().publishCombat();get().save();}},
  recover:()=>{if(!onlineBridge.isActive()&&adventureBridge.active()){adventureBridge.recover();return;}if(onlineBridge.isActive()){onlineBridge.action('recover');return;}const s=get();if(s.mode!=='combat')return;recoverCheckpoint(s.combat);set({position:[...s.combat.player.position],panel:null,paused:false,activeChallenge:null,activePuzzle:null,session:s.session+1});get().publishCombat();get().save();},
  publishCombat:()=>{
    if(onlineBridge.isActive())return;
    const s=get();if(s.mode!=='combat')return;const c=s.combat;if(s.adventureSession){set({combatRevision:s.combatRevision+1,health:c.player.health,shield:c.player.shield,position:[...c.player.position],lastCombatEvent:c.eventId});return;}const completed=c.operations.filter(o=>o.status==='complete').length;
    if(s.world!=='dbms'){set({combatRevision:s.combatRevision+1,health:c.player.health,shield:c.player.shield,position:[...c.player.position],lastCombatEvent:c.eventId});return;}
    let u=s.universe;for(const op of c.operations)if(op.status==='complete')u=recordLearning(u,`dbms:${op.id}`,'dbms',op.id,'DBMS combat operation completed through learning and combat.',600);
    const message=c.events.filter(e=>e.id>s.lastCombatEvent&&e.message).at(-1)?.message;
    set({universe:u,combatRevision:s.combatRevision+1,health:c.player.health,shield:c.player.shield,position:[...c.player.position],lastCombatEvent:c.eventId,combatCompleted:completed,
      ...(message?{toast:{message,at:Date.now()}}:{}),...(completed===3?{screen:'complete' as Screen}:{}),});
    if(completed>s.combatCompleted)get().save();
  },
  save:()=>{if(adventureBridge.active()){adventureBridge.save();return;}if(onlineBridge.isActive())return;const s=get();try{
    const base={solved:s.solved,collected:s.collected,inventory:s.inventory,health:s.health,shield:s.shield};
    if(s.world==='dbms')localStorage.setItem(s.mode==='combat'?COMBAT_SAVE_KEY:SAVE_KEY,JSON.stringify(s.mode==='combat'?{...base,version:2,owned:s.combat.player.owned,completed:s.combat.operations.filter(o=>o.status==='complete').map(o=>o.id),energy:s.combat.player.energy,magazine:s.combat.player.magazine,reserve:s.combat.player.reserve}:{...base,version:1}));
    const p=s.combat.player,u={...s.universe,selected:s.world,gear:{inventory:{...s.inventory},owned:[...p.owned],energy:p.energy,magazine:p.magazine,reserve:p.reserve,shield:s.mode==='combat'?p.shield:(s.universe.gear?.shield??0)},snapshots:{...s.universe.snapshots,[s.world]:{collected:[...s.collected],position:[...s.position] as V3,health:s.health,killed:s.combat.enemies.filter(e=>e.state==='dead').map(e=>e.id)}}};
    localStorage.setItem(UNIVERSE_SAVE_KEY,JSON.stringify(u));set({hasSave:true,universe:u});
  }catch{s.notify('Local saving is unavailable in this browser. This session still works.');}},
  finish:()=>{if(onlineBridge.isActive()){onlineBridge.action('finish');return;}const s=get();if(s.world!=='dbms'){
    if(distanceXZ(s.position,[0,0,-30])>=3.5)return;
    if(sitesFor(s.world).every(site=>completedTopics(s.universe).includes(site.id))){s.save();set({screen:'complete'});}else s.notify(`Complete the learning beacons in ${WORLDS[s.world].name} before extraction. Free exploration remains open.`);return;
  }if(distanceXZ(s.position,[0,0,-29])>=4)return;
    if(s.mode==='combat'){if(s.combat.operations.every(o=>o.status==='complete')){s.save();set({screen:'complete'});}else s.notify('Complete Data Defender, JOIN Tower Assault and Index Garden Escape before extraction.');}
    else if(CHALLENGES.every(c=>s.solved.includes(c.id))){s.save();set({screen:'complete'});}else s.notify('Complete all three DBMS terminals to activate extraction.');},
  toggleMute:()=>set(s=>({muted:!s.muted})),
}));
