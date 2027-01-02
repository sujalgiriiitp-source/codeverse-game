import {DispatchMission} from './dispatch/DispatchMission';
import {dispatchStation} from '../game/learning/dispatch';
import {useField} from './learning/field';
import {canVisit,inField} from '../game/curriculum/visit';
import {useLearning} from '../network/learning-state';
import {useCameraPreferences} from '../game/camera';
import {ChampionshipObjective} from './championships/ChampionshipUI';
import {AdventureObjective,CameraControls} from './adventure/AdventureUI';
import {useAdventure} from '../network/adventure-state';
import {ARENA_TERMINALS} from '../game/arena/map';
import {useArenaView} from '../network/arena-ui';
import {lazy,Suspense,useEffect,useRef,useState,useSyncExternalStore} from 'react';
import type {ComponentType,ReactNode} from 'react';
import {LayoutGrid,ArrowLeft,ArrowRight,ArrowUp,BookOpen,Check,ChevronRight,Code2,Compass,Cpu,Crosshair,Database,Flag,HeartPulse,HelpCircle,Hexagon,KeyRound,Layers,Lock,Package,Pause,Play,RotateCcw,Settings,Shield,Sparkles,Volume2,VolumeX,Zap} from 'lucide-react';
import {useGame} from '../game/store';
import type {GameMode,Panel} from '../game/store';
import type {Difficulty} from '../game/combat/types';
import {Dialog} from './Dialog';
import {GraphicsControl} from './GraphicsControl';
import {CombatCompletion,CombatConsole,CombatMissionCard,CONCEPT_REWARDS} from './CombatUI';
import {WEAPONS} from '../game/combat/config';
import type {WeaponId} from '../game/combat/types';
import {useMultiplayer} from '../network/state';
import {NexusPrompt} from './social/StudyUI';
import {nexusRoom} from '../game/nexus';
import {HubActions,NetworkObjective} from './multiplayer/MultiplayerUI';
import {onlineBridge} from '../network/bridge';
import {canRecharge} from '../game/store';
import {waypoint,bearing} from '../game/waypoint';
import {input,lookBy,subscribeAim,readAim} from '../game/input';
import {sitesFor,WORLDS,type WorldId} from '../game/universe/worlds';
import {universeXP} from '../game/universe/progress';
import {UniverseObjective,universeProximity} from './universe/UniverseUI';

import {BUILDINGS,CHALLENGES,ITEM_INFO,LOOT,challengesForMode,lootForMode,distanceXZ,missionById,type ItemKind,type MissionId} from '../game/world';

// A failed optional map download must leave the expedition playable.
const Navigation = lazy<ComponentType>(() => import('./map/Navigation').catch(() => ({default: MapUnavailable})));
function MapUnavailable() {
  const open = useGame(s => s.panel === 'map');
  const setPanel = useGame(s => s.setPanel);
  return open ? <Dialog title="Map unavailable" onClose={() => setPanel(null)}>
    <div className="panel-content"><p>The field map could not load. Check your connection and reload when convenient.</p>
      <button className="secondary-button" onClick={() => setPanel(null)}>Return to game</button>
    </div>
  </Dialog> : <button className="minimap-panel" onClick={() => setPanel('map')}>Map unavailable</button>;
}

export function Brand(){return <div className="brand"><div className="brand-mark"><Code2 size={25} strokeWidth={2.7}/></div><span>CODE<span className="brand-light">VERSE</span><small>LEARN. PLAY. EVOLVE.</small></span></div>;}
function ItemIcon({kind,size=20}:{kind:ItemKind;size?:number}){return kind==='blaster'||kind==='plasma'?<Crosshair size={size}/>:kind==='ammo'?<Package size={size}/>:kind==='revive'?<HeartPulse size={size}/>:kind==='logicBoost'?<Sparkles size={size}/>:kind==='shield'?<Shield size={size}/>:kind==='health'?<span className="med-icon" style={{fontSize:size+4}}>+</span>:kind==='boost'?<Zap size={size}/>:<BookOpen size={size}/>;}
function NexIcon(){return <div className="nex-icon"><Hexagon size={38} strokeWidth={1.25}/><span>••</span></div>;}
function Kbd({children}:{children:ReactNode}){return <kbd>{children}</kbd>;}

export function Lobby(){
  const world=useGame(s=>s.world),universe=useGame(s=>s.universe),selectWorld=useGame(s=>s.selectWorld),w=WORLDS[world];
  const topicCount=sitesFor(world).filter(site=>universe.puzzles[site.id]?.done).length;
  const mode=useGame(s=>s.mode),setMode=useGame(s=>s.setMode);
  const start=useGame(s=>s.start),hasSave=useGame(s=>s.hasSave),setPanel=useGame(s=>s.setPanel),muted=useGame(s=>s.muted),toggleMute=useGame(s=>s.toggleMute);
  return <div className="lobby-ui">
    <header className="lobby-header"><Brand/><nav aria-label="Main navigation"><button className="nav-active" onClick={()=>setPanel('hub')}>GAME HUB</button><button onClick={()=>setPanel('progress')}>PROGRESS</button><button onClick={()=>setPanel('guide')}>FIELD GUIDE <span className="new-dot"/></button></nav><div className="header-right"><button className="online-entry" onClick={()=>useMultiplayer.getState().open('rooms')}>PLAY ONLINE</button><button className="icon-button" aria-label="Settings" onClick={()=>setPanel('settings')}><Settings size={19}/></button><div className="profile">EX</div></div></header>
    <main className="lobby-main">
      <section className="hero-copy"><div className="eyebrow"><span/> EXPEDITION 0{world==='dbms'?1:world==='dsa'?2:3} · {w.name.toUpperCase()}</div><h1>{world==='dbms'?'THE CITY':world==='dsa'?'THE FOREST':'THE STATION'} IS<br/>YOUR <span>CLASSROOM.</span></h1><p>Drop into a living world of computer science.<br className="desktop-break"/> Explore. Manipulate. Understand. Level up.</p>
        <div className="mode-switch"><button onClick={()=>useAdventure.setState({board:true})}><Compass size={19}/><span>STORY ADVENTURE<small>Explore · Restore · Survive</small></span><ArrowRight size={14}/></button><button aria-pressed={mode==='learning'} className={mode==='learning'?'mode-active':''} onClick={()=>setMode('learning')}><Compass size={19}/><span>LEARNING WORLD<small>Explore at your own pace</small></span><Check size={16}/></button><button aria-pressed={mode==='combat'} className={mode==='combat'?'mode-active':''} onClick={()=>setMode('combat')}><Crosshair size={19}/><span>COMBAT OPERATIONS<small>Learn. Equip. Defend.</small></span><Check size={16}/></button><button onClick={()=>useArenaView.setState({lobby:true})}><Hexagon size={19}/><span>ALGOARENA<small>Real PvP · Contested knowledge</small></span><ArrowRight size={14}/></button></div>
        <div className="mission-count"><span className="stacked-icon"><Layers size={17}/></span><div><strong>{world==='dbms'?'Three signals. One connected city.':`${sitesFor(world).length} interactive learning locations.`}</strong><small>{w.subtitle}</small></div></div>
      </section>
      <aside className="brief-card"><div className="card-label"><span>YOUR NEXT DESTINATION</span><span>{world==='dbms'?'01':world==='dsa'?'02':'03'} / 03</span></div><div className="city-graphic"><div className="graphic-grid"/>{[42,65,38,88,55,106,48].map((h,i)=><i key={i} style={{height:h,left:`${7+i*13}%`,opacity:.5+i*.06}}/>)}<span className="graphic-pin">{world==='dbms'?<Database size={24}/>:world==='dsa'?<Code2 size={24}/>:<Cpu size={24}/>}</span><div className="graphic-coordinates">SECTOR 0{world==='dbms'?1:world==='dsa'?2:3} <span>{w.name.toUpperCase()}</span></div></div><div className="brief-content"><span className="tiny-label">EXPLORATION MAP</span><h2>{w.name.toUpperCase()}<span>OPEN</span></h2><p>{w.difficulty}<br/>{w.rewards}</p><div className="brief-details"><span><Flag size={13}/> {world==='dbms'?`${universe.history.filter(h=>/^dbms:(primary|index|join)$/.test(h.id)).length} / 3`:`${topicCount} / ${sitesFor(world).length}`} missions</span><span><Package size={13}/> Shared gear</span></div><button className="text-button" onClick={()=>setPanel('help')}>View mission briefing <ArrowRight size={15}/></button></div><div className="brief-footer"><span className="live-dot"/> YOUR PROGRESS SAVES ON THIS DEVICE</div></aside>
    </main>
    <footer className="lobby-footer"><div className="world-selection">{(Object.keys(WORLDS) as WorldId[]).map((id,i)=><button key={id} aria-pressed={world===id} className={`world-card ${world===id?'selected':''}`} onClick={()=>selectWorld(id)}>{id==='dbms'?<Database size={23}/>:id==='dsa'?<Code2 size={23}/>:<Cpu size={23}/>}<span><small>0{i+1} · {WORLDS[id].difficulty.toUpperCase()}</small><strong>{WORLDS[id].name}</strong><small>{id==='dbms'?'Keys · Joins · Indexes':`${sitesFor(id).filter(site=>universe.puzzles[site.id]?.done).length} / ${sitesFor(id).length} topics complete`}</small></span>{world===id&&<Check size={15}/>}</button>)}</div><div className="launch-area"><span><i/> SOLO EXPEDITION <b>{mode==='combat'?'COMBAT OPERATIONS':'LEARNING WORLD'}</b></span><button className="start-button" onClick={()=>start(false,mode)}>{hasSave?'CONTINUE EXPEDITION':'START GAME'}<ArrowRight size={23}/></button>{hasSave&&<button className="new-game" onClick={()=>{if(world!=='dbms'||window.confirm('Restart this expedition? Its current mission and inventory save will be replaced.'))start(true,mode);}}>{world==='dbms'?'Start a new expedition':'Return to landing zone'}</button>}</div></footer>
    <div className="lobby-bottom"><span><span className="live-dot"/> LOCAL SESSION READY <i/> CODEVERSE</span><button onClick={toggleMute}>{muted?<VolumeX size={14}/>:<Volume2 size={14}/>} {muted?'SOUND OFF':'SOUND ON'}</button><button onClick={()=>setPanel('help')}><HelpCircle size={14}/> HOW TO PLAY</button></div>
  </div>;
}

export function MiniMap({large=false}:{large?:boolean}){
  const p=useGame(s=>s.position),solved=useGame(s=>s.solved),mode=useGame(s=>s.mode);
  const project=(x:number,z:number)=>[12+(x+27)/54*176,12+(z+33)/56*176];
  const pos=project(p[0],p[2]);
  return <svg viewBox="0 0 200 200" className={large?'map-svg large':'map-svg'} role="img" aria-label="DBMS City map showing your position and three mission terminals">
    <defs><pattern id={large?'grid-large':'grid'} width="16" height="16" patternUnits="userSpaceOnUse"><path d="M16 0H0V16" fill="none" stroke="#283c40" strokeWidth=".5"/></pattern></defs>
    <rect x="0" y="0" width="200" height="200" rx="4" fill="#0f2028"/><rect width="200" height="200" fill={`url(#${large?'grid-large':'grid'})`}/>
    <path d="M100 15V187M15 84H184" stroke="#31464c" strokeWidth="10"/>
    {BUILDINGS.map(b=>{const [x,z]=project(b.x-b.w/2,b.z-b.d/2);return <rect key={b.id} x={x} y={z} width={b.w/54*176} height={b.d/56*176} rx="1" fill="#33474e" stroke="#587078" strokeWidth=".4"/>;})}
    <path d="M83 125H117" stroke={mode==='combat'||solved.includes('primary')?'#42685d':'#a6bc78'} strokeDasharray="3 3"/>
    {challengesForMode(mode).map((c,i)=>{const [x,z]=project(c.position[0],c.position[2]);return <g key={c.id}><circle cx={x} cy={z} r={large?8:6} fill={solved.includes(c.id)?'#6b9a82':c.color}/><text x={x} y={z+2.5} textAnchor="middle" fontSize="7" fontWeight="bold" fill="#122020">{solved.includes(c.id)?'✓':i+1}</text></g>;})}
    <path d="M100 18l4 6-4 6-4-6z" fill={CHALLENGES.every(c=>solved.includes(c.id))?'#d7ff7f':'#678084'}/>
    <circle cx={pos[0]} cy={pos[1]} r="7" fill="#e6f6dd" opacity=".16"/><circle cx={pos[0]} cy={pos[1]} r="3" fill="#f5ffef"/><path transform={`translate(${pos[0]} ${pos[1]}) rotate(${-input.yaw*180/Math.PI})`} d="M0-9l-3 5h6z" fill="#f5ffef"/>
    <text x="183" y="12" fill="#9bb8b1" fontSize="7">N</text>
  </svg>;
}

function proximity(position:[number,number,number],collected:string[],solved:MissionId[],mode:GameMode){
  const l=lootForMode(mode).filter(x=>!collected.includes(x.id)).sort((a,b)=>distanceXZ(position,a.position)-distanceXZ(position,b.position))[0];
  if(l&&distanceXZ(position,l.position)<2.8)return {label:`Pick up ${ITEM_INFO[l.kind].name}`,type:'loot'};
  const c=challengesForMode(mode).find(c=>distanceXZ(position,c.position)<4);
  if(c)return {label:solved.includes(c.id)?`Review ${c.title}`:`Access ${c.title}`,type:'terminal'};
  if(distanceXZ(position,[0,0,-29])<4)return{label:mode==='combat'?'Northern extraction':solved.length===3?'Extract & complete expedition':'Extraction · 3 signals required',type:'exit'};
  return null;
}
export function GameHUD(){
  const s=useGame(),online=useMultiplayer();const [now,setNow]=useState(Date.now());
  useEffect(()=>{const t=setInterval(()=>setNow(Date.now()),500);return()=>clearInterval(t);},[]);
  const downed=!online.snapshot?.arena&&s.mode==='combat'&&s.combat.player.status==='alive'&&online.snapshot?.players.find(
    p=>p.id!==online.profile?.id&&p.connected&&!p.reviving&&p.status==='knocked'&&distanceXZ(p.body.position,s.position)<2.8);
  const next=CHALLENGES.find(c=>!s.solved.includes(c.id)),universeNear=s.world==='dbms'?null:universeProximity(s.world,s.position,s.collected,s.mode,s.universe),near=downed?{label:'Revive '+downed.username,type:'rescue'}:online.snapshot?.championship?.mode==='coding'?(online.snapshot.championship.attempt&&distanceXZ(s.position,online.snapshot.championship.position)<3.2?{label:'Open championship terminal',type:'terminal'}:null):online.snapshot?.arena?(online.snapshot.arena.loot.some(l=>distanceXZ(l.position,s.position)<2.8)?{label:'Collect nearby arena loot',type:'loot'}:ARENA_TERMINALS.some(t=>online.snapshot!.arena!.challengeIds.includes(t.id)&&distanceXZ(t.position,s.position)<4)?{label:'Open contested terminal',type:'terminal'}:null):s.world==='dbms'?proximity(s.position,s.collected,s.solved,s.mode):universeNear?{label:universeNear,type:'terminal'}:null;
  const count=Object.values(s.inventory).reduce((a,b)=>a+b,0),nexus=nexusRoom(online.room);
  const pin=useField(state=>state.target);
  const tracked=pin&&inField(s,!!online.room,pin)?pin:null;
  const goal=tracked?[...tracked.landmark.position] as [number,number,number]:!online.room&&!s.adventureSession?waypoint(s):null;
  return <div className="game-ui">
    {tracked&&goal?<button className="waypoint card-waypoint" onClick={()=>{
      input.reset();
      useField.setState(f=>({request:f.request+1}));
      useLearning.setState({open:true});
    }}>
      {canVisit(s,!!online.room,tracked)?'Study here':<>
        <ArrowUp size={17} style={{transform:`rotate(${bearing(s.position,goal,input.yaw)}deg)`}}/>
        {Math.ceil(distanceXZ(s.position,goal))} m</>}
      <span>{tracked.landmark.name}</span>
    </button>:goal&&next&&s.world==='dbms'&&s.mode==='learning'&&distanceXZ(s.position,goal)>=4?
      <button className="waypoint dispatch-ping" onClick={()=>{
        useGame.setState({terminalPing:next.id});
        s.notify(next.title+' · '+Math.ceil(distanceXZ(s.position,goal))+' m · Follow the arrow, then interact.');
      }}>
        <ArrowUp size={17} style={{transform:`rotate(${bearing(s.position,goal,input.yaw)}deg)`}}/>
        Ping terminal · {Math.ceil(distanceXZ(s.position,goal))} m
      </button>:goal&&distanceXZ(s.position,goal)>2.7&&<div className="waypoint" aria-label="Direction to objective">
      <ArrowUp size={17} style={{transform:`rotate(${bearing(s.position,goal,input.yaw)}deg)`}}/>
      {Math.ceil(distanceXZ(s.position,goal))} m
    </div>}
    <header className="game-header"><Brand/><div className="game-location"><span className="live-dot"/> {nexus?'NEXUS SOCIAL HUB':online.snapshot?.arena?'ALGOARENA':WORLDS[s.world].name.toUpperCase()} <small>{online.room?'ONLINE':'SOLO'} · {nexus?'SOCIAL CAMPUS':online.snapshot?.arena?'BATTLE ROYALE':s.adventureSession?'ADVENTURE':s.mode==='combat'?'COMBAT OPERATIONS':'LEARNING WORLD'}</small></div><div className="hud-buttons"><button className="icon-button" aria-label="Game hub" onClick={()=>s.setPanel('hub')}><LayoutGrid size={18}/></button><button className="icon-button" aria-label="Open field guide" onClick={()=>s.setPanel('guide')}><BookOpen size={19}/></button><button className="icon-button" aria-label="Open inventory" onClick={()=>s.setPanel('inventory')}><Package size={19}/>{count>0&&<b>{count}</b>}</button><button className="icon-button" aria-label="Pause game" onClick={()=>s.setPaused(true)}><Pause size={19}/></button></div></header>
    {online.snapshot?.championship?.mode==='coding'?<ChampionshipObjective/>:s.adventureSession?<AdventureObjective/>:online.room?<NetworkObjective/>:s.world!=='dbms'?<UniverseObjective/>:s.mode==='combat'?<CombatMissionCard/>:<section className="objective-card"><div className="tiny-label">CURRENT OBJECTIVE <span>{s.solved.length} / 3</span></div><h3>{next?next.objective:'Reach the extraction beacon'}</h3><p>{next?(next.id==='primary'?'Move with WASD or the stick. Ping the terminal, then tap Interact or press E.':next.id==='index'?'Go west to the garden. Restore fast record lookups.':'Go northeast to the tower. Reconnect the tables.'):'All signals restored. Head north to finish your expedition.'}</p><div className="objective-progress">{CHALLENGES.map(c=><i key={c.id} className={s.solved.includes(c.id)?'done':''}/>)}</div></section>}
    <Suspense fallback={s.panel==='map' ? <Dialog title="Loading field map" onClose={()=>s.setPanel(null)}>
      <div className="panel-content" role="status">Loading field map…</div></Dialog> : null}>
      <Navigation key={s.session+'-'+s.world+'-'+(online.room?.id??'local')}/>
    </Suspense>
    {s.mode==='learning'&&<div className="center-reticle" aria-hidden="true">·</div>}
    {nexus&&!s.panel&&!s.paused&&!online.panel&&<NexusPrompt/>}
    {!nexus&&near&&(!s.adventureSession||downed)&&!s.activeChallenge&&!s.activePuzzle&&!s.panel&&!s.paused&&<button className="interact-prompt" onClick={()=>s.interact()}><Kbd>E</Kbd><span>{!online.room&&canRecharge(s)&&near.type==='terminal'?'Recharge escape boost':near.label}</span><ChevronRight size={16}/></button>}
    {!nexus&&<div className="nex-hud"><button onClick={()=>s.setPanel('guide')}><NexIcon/><div><strong>NEX <span>LEARNING GUIDE</span></strong><p>{s.world!=='dbms'?'Interact with a beacon or walk to its blocks. Knowledge unlocks abilities; each completed topic earns 300 XP.':s.mode==='combat'?'Your knowledge powers your equipment. Decode a terminal; every concept grants a different ability.':s.solved.length===0?'A reliable identity opens every new journey.':s.solved.length<3?'Great work. The next signal is marked on your map.':'All concepts connected. Let’s head to extraction.'}</p></div><Kbd>N</Kbd></button></div>}
    <div className="status-bar"><div className="status-avatar">EX</div><div className="vitals"><strong>{online.room?online.profile?.username:'EXPLORER 01'} <span>{online.room?online.profile?.xp:universeXP(s.universe)} XP</span></strong><div className="health-line"><i style={{width:`${s.health}%`}}/></div><div className="shield-line"><i style={{width:`${s.shield*2}%`}}/></div><small>HP {s.health} <span><Shield size={10}/> {s.shield}</span></small></div>{s.boostUntil>now&&<div className="boost-active"><Zap size={16}/>{Math.ceil((s.boostUntil-now)/1000)}s</div>}</div>
    {!nexus&&<div className="quick-inventory">{((s.mode==='combat'?['shield','health','boost','hint','ammo','logicBoost','revive']:['shield','health','boost','hint']) as ItemKind[]).map(k=><button key={k} title={`${ITEM_INFO[k].name}: ${ITEM_INFO[k].description}`} onClick={()=>s.useItem(k)} disabled={!s.inventory[k]} style={{color:ITEM_INFO[k].color}} aria-label={`Use ${ITEM_INFO[k].name}, ${s.inventory[k]} available`}><ItemIcon kind={k}/><b>{s.inventory[k]}</b></button>)}<button className="inventory-open" aria-label="Open inventory" onClick={()=>s.setPanel('inventory')}><Package size={17}/><Kbd>I</Kbd></button></div>}
    <div className="desktop-controls"><span><Kbd>W</Kbd><Kbd>A</Kbd><Kbd>S</Kbd><Kbd>D</Kbd> MOVE</span><span><Kbd>SHIFT</Kbd> RUN · C CROUCH · X SLIDE</span><span><Kbd>SPACE</Kbd> JUMP / CLIMB</span><span>{s.mode==='combat'?'RIGHT DRAG · LOOK / LEFT CLICK · ATTACK / R · RELOAD / Q · EMP':'DRAG TO LOOK · SCROLL TO ZOOM'}</span></div>
    {s.mode==='combat'&&<CombatConsole/>}{!s.panel&&!s.activeChallenge&&!s.activePuzzle&&!s.paused&&(s.mode==='learning'||s.combat.player.status==='alive')&&<TouchControls/>}
  </div>;
}

function TouchControls(){
  const mode=useGame(s=>s.mode);
  const aiming=useSyncExternalStore(subscribeAim,readAim,readAim);
  const trigger=useRef({id:-1,x:0,y:0});
  function releaseTrigger(e:React.PointerEvent<HTMLButtonElement>){
    if(trigger.current.id!==e.pointerId)return;
    trigger.current.id=-1;
    input.fire=false;
  }
  const knob=useRef<HTMLDivElement>(null);
  const stickPointer=useRef<number|null>(null),runPointer=useRef<number|null>(null);
  useEffect(()=>{
    const clear=()=>{
      trigger.current.id=-1;
      stickPointer.current=runPointer.current=null;
      if(knob.current)knob.current.style.transform='';
      input.stick={x:0,z:0};input.run=false;input.fire=false;input.aim=false;
    };
    window.addEventListener('blur',clear);
    return()=>{window.removeEventListener('blur',clear);clear();};
  },[]);
  function update(e:React.PointerEvent<HTMLDivElement>){
    if(stickPointer.current!==e.pointerId)return;
    const rect=e.currentTarget.getBoundingClientRect();
    const x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2;
    const radius=Math.min(37,rect.width*.34);
    const scale=Math.max(radius,Math.hypot(x,y));
    input.stick={x:x/scale,z:y/scale};
    if(knob.current)knob.current.style.transform=`translate(${input.stick.x*radius}px,${input.stick.z*radius}px)`;
  }
  function release(e:React.PointerEvent){
    if(stickPointer.current!==e.pointerId)return;
    stickPointer.current=null;
    if(knob.current)knob.current.style.transform='';
    input.stick={x:0,z:0};
  }
  function stopRun(e:React.PointerEvent){
    if(runPointer.current!==e.pointerId)return;
    runPointer.current=null;input.run=false;
  }
  return <div className="touch-controls">
    <div className="joystick" role="application" aria-label="Movement joystick"
      onPointerDown={e=>{
        if(stickPointer.current!==null)return;
        e.currentTarget.setPointerCapture(e.pointerId);
        stickPointer.current=e.pointerId;update(e);
      }}
      onPointerMove={update} onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}>
      <div className="joystick-cross"/><div className="joystick-knob" ref={knob}/><span>MOVE</span>
    </div>
    <span className="swipe-hint">SWIPE THE WORLD TO LOOK</span><div className={`touch-actions ${mode==='combat'?'combat-touch-actions':''}`}><button aria-label="Toggle crouch" onClick={()=>{input.crouch=!input.crouch;}}>CROUCH</button><button aria-label="Slide while sprinting" onPointerDown={()=>{input.slide=true;}}>SLIDE</button><button aria-label="Toggle aim camera" aria-pressed={aiming} onClick={()=>{input.aim=!input.aim;}}>AIM</button>{mode==='combat'&&<button className="attack-action" aria-label="Hold to attack" aria-description="Drag while firing to track a target"
      onPointerDown={e=>{
        if(trigger.current.id!==-1)return;
        e.preventDefault();
        e.currentTarget.setPointerCapture(e.pointerId);
        const t=trigger.current;
        t.id=e.pointerId;t.x=e.clientX;t.y=e.clientY;
        input.fire=true;
      }}
      onPointerMove={e=>{
        const t=trigger.current;
        if(t.id!==e.pointerId||!input.fire)return;
        lookBy(e.clientX-t.x,e.clientY-t.y,useCameraPreferences.getState().sensitivity,true);
        t.x=e.clientX;t.y=e.clientY;
      }}
      onPointerUp={releaseTrigger} onPointerCancel={releaseTrigger} onLostPointerCapture={releaseTrigger}>
      <Crosshair size={23}/>FIRE</button>}
    <button aria-label="Hold to run" style={{touchAction:'none'}} onPointerDown={e=>{
      if(runPointer.current!==null)return;
      e.currentTarget.setPointerCapture(e.pointerId);runPointer.current=e.pointerId;input.run=true;
    }} onPointerUp={stopRun} onPointerCancel={stopRun} onLostPointerCapture={stopRun}>
      <Zap size={20}/>RUN
    </button>
    <button aria-label="Jump" aria-description="Face low cover to vault or climb" onClick={e=>{if(e.detail===0)input.jump=true;}} onPointerDown={()=>{input.jump=true;}}><ArrowUp size={21}/>JUMP</button><button className="touch-interact" aria-label="Interact with nearest object" onClick={()=>useGame.getState().interact()}><KeyRound size={22}/>INTERACT</button>{mode==='combat'&&<><button aria-label="Reload weapon" onClick={()=>useGame.getState().reload()}><Package size={20}/>RELOAD</button><button aria-label="Use EMP ability" onClick={()=>useGame.getState().special()}><Zap size={20}/>EMP</button><button aria-label="Use shield ability" onClick={()=>useGame.getState().defense()}><Shield size={20}/>SHIELD</button></>}</div></div>;
}

export function ChallengeDialog(){
  const s=useGame(),room=useMultiplayer(state=>state.room);if(!s.activeChallenge)return null;const c=missionById(s.activeChallenge),number=CHALLENGES.findIndex(x=>x.id===c.id)+1;
  const station=dispatchStation(c.id,room?.mode??s.mode);
  if(station)return <DispatchMission key={station} station={station}/>;
  return <Dialog title={c.title} onClose={s.closeChallenge} wide><div className="challenge-layout"><aside className="challenge-aside" style={{'--mission-color':c.color} as React.CSSProperties}><span className="challenge-number">0{number}</span><span className="tiny-label">DBMS FIELD MISSION</span><h2>{c.title}</h2><p>{c.context}</p><div className="nex-tip"><NexIcon/><strong>NEX TRANSMISSION</strong><p>{c.id==='primary'?'A name tells a story. A primary key tells you exactly which record.':c.id==='index'?'You don’t read every page to find a word. Give the archive the same shortcut.':c.id==='normalization'?'Store each fact with the entity it describes. One customer, one current email.':'Different tables, one shared key. Find the records that belong together.'}</p></div><span className="no-timer"><Compass size={14}/> Take your time. Learn by exploring.</span></aside><section className="challenge-content"><div className="tiny-label">{s.answerCorrect?'SIGNAL RESTORED':'INSPECT THE RECORDS'}</div>{c.id==='join'?<div className="join-tables"><div><h4>STUDENTS</h4><DataTable columns={['id','name']} rows={c.rows.map(r=>r.slice(0,2))}/></div><div><h4>MARKS</h4><DataTable columns={['student_id','score']} rows={c.rows.map(r=>r.slice(2))}/></div></div>:<DataTable columns={c.columns} rows={c.rows}/>}
    {s.answerCorrect?<div className="success-recap"><div className="success-icon"><Check size={28}/></div><h3>{c.id==='primary'?'Identity verified. Gate unlocked.':'Signal restored. Concept connected.'}</h3><p>{c.explanation}</p>{s.mode==='combat'&&<p className="concept-reward"><Shield size={16}/> {CONCEPT_REWARDS[c.id]}</p>}<div className="reward"><Zap size={16}/> {s.feedback?'+250 XP':'COMPLETED'} <span>CONCEPT: {c.short}</span></div><button className="primary-button" onClick={s.closeChallenge}>Continue exploring <ArrowRight size={17}/></button></div>:<><h3 className="question-title">{c.question}</h3><div className="answer-options">{c.options.map((o,i)=><button key={o} className={s.selectedAnswer===i?'chosen':''} onClick={()=>s.chooseAnswer(i)}><span>{String.fromCharCode(65+i)}</span>{o}{s.selectedAnswer===i&&<Check size={16}/>}</button>)}</div>{s.feedback&&<p className="feedback" role="status">{s.feedback}</p>}{s.hintVisible&&<div className="revealed-hint"><Sparkles size={16}/><p>{c.hint}</p></div>}<div className="question-actions"><button className="hint-button" disabled={!s.inventory.hint||s.hintVisible} onClick={()=>s.useItem('hint')}><BookOpen size={15}/> Use hint card ({s.inventory.hint})</button><button className="primary-button" disabled={s.selectedAnswer===null} onClick={s.submitAnswer}>Verify answer <ArrowRight size={17}/></button></div></>}
  </section></div></Dialog>;
}
function DataTable({columns,rows}:{columns:string[];rows:string[][]}){return <div className="data-table-wrap"><table className="data-table"><thead><tr>{columns.map(c=><th key={c}>{c}</th>)}</tr></thead><tbody>{rows.map((r,i)=><tr key={i}>{r.map((v,j)=><td key={j}>{v}</td>)}</tr>)}</tbody></table></div>;}

export function PanelDialog(){
  const s=useGame();const concepts=challengesForMode(s.mode);const panel=s.panel;if(!panel||panel==='map')return null;
  const titles:Record<Exclude<Panel,null|'map'>,string>={hub:'Game hub',inventory:'Field inventory',guide:'Meet Nex',settings:'Settings',progress:'Your progression',future:'The next dimensions',help:'Mission briefing'};
  return <Dialog title={titles[panel]} onClose={()=>s.setPanel(null)} wide={panel==='help'}><div className="panel-content"><span className="tiny-label">{panel==='guide'?'YOUR SCRIPTED LEARNING GUIDE':'EXPLORER RESOURCES'}</span><h2>{titles[panel]}</h2>
    {panel==='hub'&&<><HubActions/><div className="hub-actions">
    <button onClick={()=>s.setPanel('progress')}>PROGRESS</button>
    <button onClick={()=>s.setPanel('guide')}>FIELD GUIDE</button>
    <button onClick={()=>s.setPanel('help')}>HOW TO PLAY</button>
    <button onClick={()=>s.setPanel('settings')}>SETTINGS</button>
    </div></>}
    {panel==='inventory'&&<><p>Loot is collected in the world. Use gear here or from your quick slots.</p>{s.mode==='combat'&&<div className="weapon-rack inventory-weapons" aria-label="Inventory weapons">{(Object.keys(WEAPONS) as WeaponId[]).map(w=><button key={w} disabled={!s.combat.player.owned.includes(w)} onClick={()=>s.equip(w)} className={s.combat.player.weapon===w?'equipped':''}>{WEAPONS[w].name}</button>)}</div>}<div className="inventory-grid">{(Object.keys(ITEM_INFO) as ItemKind[]).filter(k=>s.mode==='combat'||['shield','health','boost','hint'].includes(k)).map(k=><div className="inventory-item" key={k}><span style={{color:ITEM_INFO[k].color}}><ItemIcon kind={k} size={30}/><b>×{s.inventory[k]}</b></span><h3>{ITEM_INFO[k].name}</h3><p>{ITEM_INFO[k].description}</p><button className="secondary-button" disabled={!s.inventory[k]} onClick={()=>s.useItem(k)}>Use item <ArrowRight size={15}/></button></div>)}</div><p className="fine-print">{s.mode==='combat'?'Weapon pickups equip without being consumed. Ammo packs add to reserve; use Revive Tokens while knocked.':'Learning World remains a peaceful expedition. Med kits are kept when health is full.'}</p></>}
    {panel==='guide'&&<><div className="guide-intro"><NexIcon/><p>I’m Nex. I connect the city’s places with the concepts behind them. My guidance in this alpha is scripted and works offline after the game loads.</p></div><div className="guide-missions">{concepts.map((c,i)=><article key={c.id}><span style={{color:c.color}}>0{i+1}</span><div><h3>{c.title} {s.solved.includes(c.id)&&<Check size={15}/>}</h3><p>{s.solved.includes(c.id)?c.explanation:c.id==='primary'?'Start at the gate north of the landing zone. Inspect the table and find the column that uniquely identifies a citizen.':c.id==='index'?'Head west to the garden. Help the drone choose an efficient record lookup.':c.id==='normalization'?'The optional vault is west of northern extraction. Remove an update anomaly for temporary protection.': 'Head to the tall tower in the northeast. Match Students and Marks using their shared ID.'}</p></div></article>)}</div><div className="guide-footer"><BookOpen size={17}/><p>Find glowing purple hint cards around the city. Use one inside a terminal for a deeper explanation.</p></div><div className="asset-credit">Character adapted from Cesium Man © Cesium, <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>. Original explorer materials; source logo omitted. World and UI are original.</div></>}
    {panel==='settings'&&<><p>Keep your expedition comfortable.</p><CameraControls/>{s.mode==='combat'&&<div className="setting-row"><div><strong>Combat difficulty</strong><small>Choose before launching. Easy gives more reaction time.</small></div><select aria-label="Combat difficulty" value={s.difficulty} disabled={s.screen!=='lobby'} onChange={e=>s.setDifficulty(e.target.value as Difficulty)}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></div>}<GraphicsControl playing={s.screen==='playing'}/><div className="setting-row"><div><strong>Interaction sounds</strong><small>Short tones for pickups and completed missions.</small></div><button className="secondary-button" onClick={s.toggleMute}>{s.muted?<VolumeX size={16}/>:<Volume2 size={16}/>} {s.muted?'Off':'On'}</button></div><div className="setting-row"><div><strong>Local progress</strong><small>Missions and gear save on this browser. No account needed.</small></div><Check size={20}/></div></>}
    {panel==='progress'&&<><p>Each restored signal turns exploration into understanding.</p><div className="progress-overview"><strong>{s.solved.length}<span>/ {concepts.length}</span></strong><div><h3>DBMS concepts connected</h3><p>{s.solved.length*250+s.collected.length*10+(s.mode==='combat'?s.combatCompleted*600:0)} XP earned in this expedition</p></div></div><div className="guide-missions">{concepts.map((c,i)=><article key={c.id}><span>{s.solved.includes(c.id)?<Check size={24}/>:<Lock size={21}/>}</span><div><h3>0{i+1} / {c.title}</h3><p>{s.solved.includes(c.id)?c.explanation:'Explore DBMS City to restore this signal.'}</p></div></article>)}</div></>}
    {panel==='future'&&<><p>The first expedition is single-player. These dimensions are planned for later releases.</p><div className="future-grid"><article><Code2 size={25}/><h3>DSA Forest</h3><p>Algorithms, structures and real coding challenges.</p></article><article><Cpu size={25}/><h3>OS Station</h3><p>Explore scheduling, memory and synchronization.</p></article><article><Hexagon size={25}/><h3>AlgoArena</h3><p>Real multiplayer, squads and competitive learning.</p></article></div><p className="fine-print">AlgoArena has no live players or matchmaking yet. Combat Operations uses local enemy AI and works without an online AI service.</p><button className="primary-button" onClick={()=>{s.setPanel(null);if(s.screen==='lobby')s.start(false,s.mode);}}>Explore DBMS City <ArrowRight size={17}/></button></>}
    {panel==='help'&&<div className="briefing-layout"><div><MiniMap large/><div className="map-legend"><span><i/> You</span><span><i/> Mission terminal</span><span><i/> Extraction</span></div></div><div><p>{s.mode==='combat'?'Collect the blaster near spawn. Decode Primary Key and defend its terminal. Decode JOIN and defeat tower defenders. Solve Index, use a Speed Boost, then escape north. Normalization is an optional protection reward. The whole city is open for exploration.':'Begin at the landing zone in the south. Pick up gear, unlock the Primary Key Gate, then restore the garden and tower. Return to the northern extraction beacon after all three missions.'}</p><p>Face low cover and press Space or tap Jump to vault a rail or climb a ledge. Stand up and release aim first.</p><div className="control-list"><div><span>Move</span><span><Kbd>W</Kbd><Kbd>A</Kbd><Kbd>S</Kbd><Kbd>D</Kbd> / Arrow keys</span></div><div><span>Run / Jump</span><span><Kbd>SHIFT</Kbd> / <Kbd>SPACE</Kbd></span></div><div><span>Camera</span><span>{s.mode==='combat'?'Right drag · Scroll to zoom':'Drag mouse · Scroll to zoom'}</span></div>{s.mode==='combat'&&<><div><span>Attack / Reload</span><span>Left click / <Kbd>R</Kbd></span></div><div><span>EMP / Shield</span><span><Kbd>Q</Kbd> / <Kbd>F</Kbd></span></div><div><span>Weapon slots</span><span><Kbd>1</Kbd><Kbd>2</Kbd><Kbd>3</Kbd></span></div></>}<div><span>Interact</span><span><Kbd>E</Kbd> / Onscreen prompt</span></div><div><span>Inventory / Nex</span><span><Kbd>I</Kbd> / <Kbd>N</Kbd></span></div><div><span>Field map</span><Kbd>M</Kbd></div><div><span>Pause / Back</span><Kbd>ESC</Kbd></div></div><div className="mobile-note"><Compass size={18}/><p>On mobile, use the left joystick to move, swipe the world to look, and tap the action buttons. Landscape gives you more room.</p></div>{s.screen==='lobby'&&<button className="primary-button" onClick={()=>s.start(false,s.mode)}>Enter DBMS City <ArrowRight size={17}/></button>}</div></div>}
  </div></Dialog>;
}

export function PauseDialog(){const s=useGame();return s.paused&&s.screen==='playing'&&!s.panel&&!s.activeChallenge&&!s.activePuzzle?<Dialog title="Expedition paused" onClose={()=>s.setPaused(false)}><div className="panel-content pause-panel"><Pause size={30}/><h2>Take a breath.</h2><p>{onlineBridge.isActive()?'Your controls are paused. The shared room and teammates keep running. Online rewards are saved by the server.':'Your expedition is paused. Your progress is saved on this device.'}</p><button className="primary-button" onClick={()=>s.setPaused(false)}><Play size={17}/> Resume expedition</button><button className="secondary-button" onClick={()=>s.setPanel('settings')}><Settings size={17}/> Settings</button><button className="text-button" onClick={s.toLobby}><ArrowLeft size={16}/> Return to lobby</button></div></Dialog>:null;}
export function Completion(){const s=useGame();if(s.mode==='combat'&&s.screen==='complete')return <CombatCompletion/>;return s.screen==='complete'?<Dialog title="Expedition complete" onClose={s.toLobby} wide><div className="completion-content"><div className="completion-emblem"><Hexagon size={75}/><Flag size={29}/></div><span className="eyebrow">DBMS CITY / EXPEDITION COMPLETE</span><h2>THREE SIGNALS.<br/><span>ONE NEW PERSPECTIVE.</span></h2><p>You explored the city and restored its data network.</p><div className="completion-stats"><div><strong>3 / 3</strong><small>CONCEPTS CONNECTED</small></div><div><strong>{s.collected.length} / {LOOT.length}</strong><small>CACHES COLLECTED</small></div><div><strong>{s.solved.length*250+s.collected.length*10+(s.mode==='combat'?s.combatCompleted*600:0)}</strong><small>EXPEDITION XP</small></div></div><div className="recap-grid">{CHALLENGES.map(c=><article key={c.id}><Check size={18}/><h3>{c.short}</h3><p>{c.explanation}</p></article>)}</div><div className="completion-actions"><button className="secondary-button" onClick={()=>s.start(true,s.mode)}><RotateCcw size={16}/> Replay expedition</button><button className="primary-button" onClick={s.toLobby}>Back to lobby <ArrowRight size={17}/></button></div></div></Dialog>:null;}
export function Toast(){const toast=useGame(s=>s.toast);const [visible,setVisible]=useState(false);useEffect(()=>{if(!toast)return;setVisible(true);const t=setTimeout(()=>setVisible(false),4300);return()=>clearTimeout(t);},[toast]);return visible&&toast?<div className="toast" role="status"><Sparkles size={17}/>{toast.message}</div>:null;}
