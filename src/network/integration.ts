import {openChampionshipTerminal} from './championship-state';
import {ARENA_TERMINALS} from '../game/arena/map';
import {useArenaView} from './arena-ui';
import {useGame} from '../game/store';
import {createCombat} from '../game/combat/engine';
import {newUniverse,topicReward} from '../game/universe/progress';
import {getSite} from '../game/universe/worlds';
import type {TopicId} from '../game/universe/worlds';
import {distanceXZ} from '../game/world';
import {worldLoot} from '../game/universe/worlds';
import {realtime} from './client';
import {onlineBridge} from './bridge';
import {useMultiplayer,type Bootstrap} from './state';
import type {RoomInfo,RoomSnapshot} from './protocol';
import type {MissionId} from '../game/world';
import type {PuzzleState} from '../game/universe/puzzles';
import {input} from '../game/input';
import {NEXUS_SPAWN,nexusPortal,nexusRoom} from '../game/nexus';
let offline:ReturnType<typeof useGame.getState>|null=null,installed=false;
export function installOnlineBridge(){if(installed)return;installed=true;
 onlineBridge.isActive=()=>!!realtime.room;
 onlineBridge.needsContribution=id=>realtime.room?.mode==='coop'&&!!realtime.snapshot?.mission.tasks.some(
  task=>task.id===id&&!task.complete&&task.assignedTo===realtime.userId);
 onlineBridge.action=(type,payload={})=>{if(type==='finish'){useMultiplayer.getState().open('mission');return;}realtime.send(type,payload);};
 onlineBridge.learn=(topic,answer)=>realtime.send('learnDBMS',{topic,answer});
 onlineBridge.puzzle=(topic,command)=>realtime.send('puzzle',{topic,command});
 onlineBridge.leave=()=>{void realtime.leave().catch(e=>useMultiplayer.getState().setError(String(e)));};
 onlineBridge.interact=()=>{const s=useGame.getState(),snapshot=realtime.snapshot;if(!snapshot)return true;
  if(nexusRoom(snapshot.room)){
   const portal=nexusPortal(s.position);
   if(portal){useMultiplayer.setState({studyWorld:portal.world});useMultiplayer.getState().open('study');}
   else if(snapshot.players.some(p=>p.id!==realtime.userId&&p.connected&&distanceXZ(p.body.position,s.position)<3))useMultiplayer.getState().open('nexus');
   return true;
  }
  if(snapshot.championship?.mode==='coding'){openChampionshipTerminal();return true;}
  if(snapshot.arena){const team=snapshot.arena.leaderboard.find(p=>p.id===realtime.userId)?.team,teammate=snapshot.players.find(p=>p.id!==realtime.userId&&p.status==='knocked'&&snapshot.arena!.leaderboard.find(r=>r.id===p.id)?.team===team&&distanceXZ(p.body.position,s.position)<2.8);if(teammate){realtime.send('revive',{target:teammate.id});return true;}const loot=snapshot.arena.loot.find(l=>distanceXZ(l.position,s.position)<2.8);if(loot){realtime.send('pickup',{id:loot.id});return true;}const terminal=ARENA_TERMINALS.find(t=>snapshot.arena!.challengeIds.includes(t.id)&&distanceXZ(t.position,s.position)<4);if(terminal)useArenaView.setState({terminal:terminal.id});return true;}
  const teammate=snapshot.players.find(p=>p.id!==realtime.userId&&p.connected&&!p.reviving&&p.status==='knocked'&&distanceXZ(p.body.position,s.position)<2.8);
  if(teammate){realtime.send('revive',{target:teammate.id});return true;}
  const near=worldLoot(s.world,s.mode).find(l=>!snapshot.self.collected.includes(l.id)&&distanceXZ(s.position,l.position)<2.8);
  if(near){realtime.send('pickup',{id:near.id});return true;}return false;
 };
 realtime.on((type,payload)=>{
  if(type==='roomJoined'){
   const room=payload as RoomInfo;if(!offline)offline=useGame.getState();const c=createCombat('easy',room.world);c.operations.forEach(o=>o.status='locked');
   useGame.setState({terminalPing:null,adventureSession:room.mode==='adventure',world:room.world,screen:'playing',mode:room.mode==='learning'||room.mode==='practice'||room.mode==='championship'?'learning':'combat',combat:c,universe:newUniverse(),solved:[],collected:[],inventory:{shield:0,health:0,boost:0,hint:0,blaster:0,plasma:0,ammo:0,logicBoost:0,revive:0},panel:null,activePuzzle:null,activeChallenge:null,paused:false,arrival:room.arrival?.landmark,position:room.arrival?.position??(nexusRoom(room)?[...NEXUS_SPAWN]:[0,0,17]),session:useGame.getState().session+1});input.reset();
  }
  if(type==='leftRoom')useArenaView.setState({terminal:null});
  if(type==='leftRoom'&&offline){const restore=offline;offline=null;useGame.setState({...restore,screen:'lobby',paused:false,panel:null,activePuzzle:null,activeChallenge:null},true);input.reset();}
  if(type==='snapshot'){
   const snapshot=payload as RoomSnapshot,s=useGame.getState(),c=s.combat;c.time=snapshot.time;c.player={...snapshot.self.combat};c.enemies=snapshot.enemies;c.solved=snapshot.self.solved as MissionId[];c.shieldUnlocked=snapshot.self.arenaAbilities?.shield??(c.solved.includes('primary')||!!s.universe.puzzles.stack?.done);c.empUnlocked=snapshot.self.arenaAbilities?.emp??(s.world==='dbms'||!!s.universe.puzzles.deadlock?.done);c.precision=snapshot.self.arenaAbilities?.precision??(!snapshot.arena&&(!!s.universe.puzzles.binary?.done||s.universe.abilities.includes('precision')));
   for(let i=0;i<c.projectiles.length;i++){const shot=snapshot.projectiles[i];if(shot)c.projectiles[i]={...shot};else c.projectiles[i].active=false;}
   useGame.setState({health:c.player.health,shield:c.player.shield,inventory:snapshot.self.inventory,collected:snapshot.self.collected,solved:snapshot.self.solved as MissionId[],combatRevision:s.combatRevision+1,position:realtime.body?.position??c.player.position});
  }
  if(type==='bootstrap'&&realtime.room){const b=payload as Bootstrap,s=useGame.getState(),puzzles={...s.universe.puzzles},abilities=[...s.universe.abilities];for(const entry of b.learning){if(entry.topic==='lab:binary-search'&&entry.completed&&!abilities.includes('precision'))abilities.push('precision');if(getSite(entry.topic as TopicId)){puzzles[entry.topic as TopicId]=entry.state as PuzzleState;const ability=entry.completed?topicReward(entry.topic as TopicId).ability:null;if(ability&&!abilities.includes(ability))abilities.push(ability);}if(entry.completed&&entry.topic==='primary'&&!abilities.includes('shield'))abilities.push('shield');if(entry.completed&&entry.topic==='join'&&!abilities.includes('logic'))abilities.push('logic');}useGame.setState({universe:{...s.universe,puzzles,abilities}});}
  if(type==='learnDBMS'){
   const result=payload as {topic:MissionId;correct:boolean;feedback:string;action?:number},current=useGame.getState();
   if(current.activeChallenge===result.topic&&!current.answerCorrect&&
     (result.correct||result.action===undefined||result.action===current.selectedAnswer))
    useGame.setState({answerCorrect:result.correct,feedback:result.feedback});
  }
  if(type==='puzzle'){const result=payload as {topic:TopicId;puzzle:PuzzleState},s=useGame.getState();useGame.setState({universe:{...s.universe,puzzles:{...s.universe.puzzles,[result.topic]:result.puzzle}}});}
  if(type==='error'&&realtime.room)useGame.getState().notify((payload as {message:string}).message);
  if(type==='notice'&&realtime.room)useGame.getState().notify(String(payload));
 });
}
