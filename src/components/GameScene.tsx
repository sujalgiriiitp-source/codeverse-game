import {facing} from '../game/map/navigation';
import {Grade} from './environment/Grade';
import {Particles} from './environment/Volume';
import {Daylight} from './environment/Daylight';
import {Sky} from './environment/Sky';
import {profiles} from '../game/environment';
import {useRescue} from '../network/rescue';
import {ChampionshipWorld} from './championships/ChampionshipWorld';
import {useChampionship} from '../network/championship-state';
import {championshipColliders} from '../game/championships/map';
import {AdventureWorld} from './adventure/AdventureWorld';
import {useAdventure} from '../network/adventure-state';
import {adventureBridge} from '../game/adventure/bridge';
import {useCameraPreferences,safeCamera} from '../game/camera';
import {ArenaWorld} from './arena/ArenaWorld';
import {LearningWorld} from './learning/LearningWorld';
import {useLearning} from '../network/learning-state';
import {arenaWalls} from '../game/arena/map';
import {useArenaView} from '../network/arena-ui';
import {Component,Suspense,lazy,useEffect,useLayoutEffect,useMemo,useRef,useState} from 'react';
import type {ReactNode} from 'react';
import {Canvas,useFrame,useThree} from '@react-three/fiber';
import {Sparkles, useProgress} from '@react-three/drei';
import {Vector3} from 'three';
import {togglePerformanceHud,useControls} from '../game/controlSettings';
import {LiveMeter,useLiveMeter} from '../game/liveMeter';
import {input,lookBy,mouseActions,movementInput,setSight,touch} from '../game/input';
import {aimDirection} from '../game/combat/engine';
import {cameraKick,canSight,sightBlend} from '../game/weapon-handling';
import {haltMovement} from '../game/locomotion';
import {spawnBody,stepBody,type Body,type MoveInput} from '../game/physics';
import {useGame} from '../game/store';
import {AdaptiveQuality, renderDpr} from '../game/adaptiveQuality';
import {performanceCheck,useGraphics,useSceneMeter} from '../game/graphicsSettings';
import {SPAWN} from '../game/world';
import {Character} from './Character';
import {City,Skyline} from './World';
import {playTone} from '../game/audio';
import {CombatWorld} from './CombatWorld';
import {terrainHeight,towerLiftHeight} from '../game/universe/surfaces';
import {worldColliders} from '../game/universe/worlds';
import {useMultiplayer} from '../network/state';
import {realtime} from '../network/client';
import {NetworkWorld,LobbyTeammates} from './multiplayer/NetworkWorld';
import {Atmosphere,LaunchGate} from './Atmosphere';
import {WORLDS} from '../game/universe/worlds';
import {NEXUS_WALLS,nexusRoom} from '../game/nexus';
import {NexusWorld} from './social/NexusWorld';
const DSAForest=lazy(()=>import('./universe/DSAForest'));
const OSStation=lazy(()=>import('./universe/OSStation'));


class SceneBoundary extends Component<{children:ReactNode},{failed:boolean}>{
  state={failed:false};
  static getDerivedStateFromError(){return{failed:true};}
  render(){return this.state.failed?<div className="graphics-error"><h2>3D graphics could not start</h2><p>Enable hardware acceleration and WebGL in your browser, then reload CodeVerse.</p><button className="primary-button" onClick={()=>location.reload()}>Try again</button></div>:this.props.children;}
}
function Loading(){
  const {active,progress}=useProgress();
  return active?<div className="loading"><div className="loading-orbit"/><span>INITIALIZING YOUR WORLD</span><strong>{Math.round(progress)}%</strong></div>:null;
}
// Keep timing eligibility aligned with the controls, including online panels
// whose simulation continues while the local player is reading.
function gameplayBlocked(s: ReturnType<typeof useGame.getState>) {
  const arena = useArenaView.getState();
  const championship = useChampionship.getState();
  const adventure = useAdventure.getState();
  return useRescue.getState().open || s.screen !== 'playing' || s.paused || !!s.panel || !!s.activeChallenge ||
    !!s.activePuzzle || !!useMultiplayer.getState().panel || !!arena.terminal ||
    arena.lobby || useLearning.getState().open || championship.open ||
    championship.terminal || adventure.board || adventure.terminal;
}

function FrameMonitor({scene}: {scene: string}) {
  const [monitor] = useState(() => new AdaptiveQuality());
  const active = useRef(false);
  const live = useRef<LiveMeter | null>(null);
  function resetLive() {
    live.current?.reset();
    if (useLiveMeter.getState().sample) useLiveMeter.setState({sample: null});
  }
  const {gl} = useThree();
  useLayoutEffect(()=>{
    const previous=gl.info.autoReset;
    gl.info.autoReset=false;
    const configure = () => {
      resetLive();
      live.current = useControls.getState().performanceHud ? new LiveMeter() : null;
    };
    configure();
    const unsubscribe = useControls.subscribe((next, prev) => {
      if (next.performanceHud !== prev.performanceHud) configure();
    });
    const hide = () => { resetLive(); performanceCheck.pause(); };
    document.addEventListener('visibilitychange', hide);
    return ()=>{
      unsubscribe();
      resetLive();
      document.removeEventListener('visibilitychange', hide);
      performanceCheck.pause();
      gl.info.autoReset=previous;
      delete gl.domElement.dataset.graphics;
      useSceneMeter.setState({reading:null});
    };
  },[gl]);

  useFrame((_, dt) => {
    const calls=gl.info.render.calls,triangles=gl.info.render.triangles;
    gl.info.reset();
    if (document.hidden || useProgress.getState().active || gameplayBlocked(useGame.getState())) {
      if (active.current) {
        monitor.reset();
        resetLive();
        performanceCheck.pause();
      }
      active.current = false;
      return;
    }
    active.current = true;
    const graphics = useGraphics.getState();
    if (live.current) {
      const sample = live.current.frame(dt, calls, triangles, graphics.quality, graphics.preference === 'auto');
      if (sample) useLiveMeter.setState({sample});
    }
    performanceCheck.frame(dt, graphics.quality, scene);
    const report = monitor.sample(dt, graphics.quality, graphics.preference==='auto');
    if (!report) return;
    // Preserve the canvas QA hook at window cadence, outside the frame hot path.
    const reading={tier:graphics.quality,fps:report.averageFps,p95:report.p95Ms,calls,triangles,
      width:gl.domElement.width,height:gl.domElement.height};
    useSceneMeter.setState({reading});
    gl.domElement.dataset.graphics = JSON.stringify({...report,...reading, scope: 'Three completed active sampling windows'});
    if (report.nextQuality !== report.quality) graphics.adapt(report.nextQuality);
  });
  return null;
}

function Player(){
  const avatar=useMultiplayer(s=>s.profile?.avatar);
  const arena=useMultiplayer(s=>s.room?.mode==='arena'),dead=useMultiplayer(s=>s.room?.mode==='arena'&&s.snapshot?.self.combat.status==='dead');
  const session=useGame(s=>s.session),mode=useGame(s=>s.mode),world=useGame(s=>s.world);
  const complete=useGame(s=>s.world==='dbms'?s.solved.join(','):Object.values(s.universe.puzzles).filter(p=>p?.done).map(p=>p!.id).join(','));
  const localWalls=useMemo(()=>worldColliders(world,complete.split(','),mode==='combat'),[world,complete,mode]);
  const body=useRef<Body>(spawnBody(SPAWN)),ads=useRef(0),shot=useMemo(()=>new Vector3(),[]);
  const {camera,gl}=useThree();
  const clock=useRef(0);
  const target=useMemo(()=>new Vector3(),[]),desired=useMemo(()=>new Vector3(),[]);
  useLayoutEffect(()=>{
    const spawn=useGame.getState().position;
    body.current=spawnBody(spawn);ads.current=0;input.reset();input.yaw=0;input.pitch=mode==='combat'?.08:world==='dbms'?.025:.25;input.zoom=useCameraPreferences.getState().distance;
    camera.position.set(spawn[0],spawn[1]+4,spawn[2]+6);
  },[session,camera,mode,world]);
  useEffect(()=>{
    const canvas=gl.domElement;let lastX=0,lastY=0,active:number|null=null;
    const down=(e:PointerEvent)=>{
      if (gameplayBlocked(useGame.getState())) return;
      if (e.pointerType !== 'mouse') {
        if (!touch.begin(e.pointerId, 'look', e.clientX, e.clientY)) return;
        try { canvas.setPointerCapture(e.pointerId); }
        catch { touch.end(e.pointerId, true); }
        return;
      }
      if(active!==null||e.button!==0&&e.button!==2)return;
      active=e.pointerId;lastX=e.clientX;lastY=e.clientY;
      Object.assign(input,mouseActions(e.buttons,mode==='combat'));
      canvas.setPointerCapture(e.pointerId);
    };
    const move=(e:PointerEvent)=>{
      if (e.pointerType !== 'mouse') {
        touch.move(e.pointerId, e.clientX, e.clientY, useCameraPreferences.getState().sensitivity, mode === 'combat');
        return;
      }
      if(active!==e.pointerId)return;
      Object.assign(input,mouseActions(e.buttons,mode==='combat'));
      if(input.dragging){
        lookBy(e.clientX-lastX,e.clientY-lastY,useCameraPreferences.getState().sensitivity,mode==='combat');
      }
      lastX=e.clientX;lastY=e.clientY;
    };
    const up=(e:PointerEvent)=>{
      if (e.pointerType !== 'mouse') { touch.end(e.pointerId); return; }
      if(active!==e.pointerId)return;
      active=null;input.dragging=false;
      input.aim=false;input.fire=touch.held('fire');
    };
    const cancel=()=>{active=null;input.dragging=false;touch.reset();};
    const unsub=useGame.subscribe(s=>{if(s.panel||s.paused||s.activeChallenge||s.activePuzzle)cancel();});
    canvas.addEventListener('lostpointercapture',up);
    window.addEventListener('blur',cancel);
    const wheel=(e:WheelEvent)=>{e.preventDefault();input.zoom=Math.max(3,Math.min(9,input.zoom+e.deltaY*.007));};
    const context=(e:Event)=>e.preventDefault();
    canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('wheel',wheel,{passive:false});canvas.addEventListener('contextmenu',context);
    return()=>{unsub();cancel();window.removeEventListener('blur',cancel);canvas.removeEventListener('lostpointercapture',up);canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up);canvas.removeEventListener('wheel',wheel);canvas.removeEventListener('contextmenu',context);};
  },[gl,mode]);
  useFrame((frame,delta)=>{
    const s=useGame.getState(),online=!!realtime.room,stopped=gameplayBlocked(s);
    if(stopped){input.reset();}
    if(stopped&&!online){haltMovement(body.current);return;}
    const arenaPhase=realtime.snapshot?.arena?.phase,alive=!stopped&&(s.mode!=='combat'||s.combat.player.status==='alive')&&(!arenaPhase||arenaPhase==='active'||arenaPhase==='final');
    const control:MoveInput=movementInput(alive);
    if(online){
      if(alive&&s.mode==='combat')control.pitch=Math.round(input.pitch*100);
      const predicted=realtime.predict(delta,control);
      if(predicted)body.current=predicted;
    }else{
      control.boost=s.mode==='combat'?s.combat.player.speedUntil>s.combat.time:s.boostUntil>Date.now();
      const armed=s.mode==='combat'&&s.combat.player.owned.length>0;
      const walls=realtime.snapshot?.championship?.mode==='coding'
        ?championshipColliders(realtime.snapshot.championship.routeOpen):adventureBridge.walls()??localWalls;
      body.current=stepBody(body.current,control,delta,walls,(x,z)=>{
        const story=adventureBridge.surface(x,z,body.current.position[1]);
        if(story!==null)return story;
        if(s.world==='dsa'&&s.universe.puzzles.stack?.done&&Math.abs(x+11)<1.3&&Math.abs(z)<1.3){
          const top=towerLiftHeight(frame.clock.elapsedTime);
          if(body.current.position[1]>=top-.35)return top;
        }
        return terrainHeight(s.world,x,z);
      },!alive?'disabled':armed?'armed':'free');
    }
    const traversing=!!body.current.traversal;
    input.jump=false;input.slide=false;
    const spectator=realtime.snapshot?.arena?.spectating,p=spectator?(realtime.snapshot?.players.find(p=>p.id===spectator)?.body.position??body.current.position):body.current.position;target.set(p[0],p[1]+(body.current.crouched?1:1.45),p[2]);
    const prefs=useCameraPreferences.getState();
    const sight=s.mode==='combat'?canSight(body.current,s.combat.player,s.combat.time):input.aim&&!traversing;
    setSight(alive&&sight&&s.mode==='combat'&&s.combat.player.owned.includes(s.combat.player.weapon));
    input.aimBlend=ads.current=sightBlend(ads.current,alive&&sight,delta);
    const zoom=input.zoom+(3-input.zoom)*(prefs.aimCamera?ads.current:0);
    // Keep the shoulder in frame on portrait displays, with a clear sight line.
    const sightWeight=s.mode==='combat'&&prefs.aimCamera?ads.current:0;
    const shoulder=s.mode==='combat'?(.75+.18*sightWeight)*Math.min(1,frame.size.width/frame.size.height):0;
    const height=body.current.crouched?1.7-.43*sightWeight:2.35-.61*sightWeight;
    desired.set(p[0]+Math.sin(input.yaw)*zoom*Math.cos(input.pitch)+Math.cos(input.yaw)*shoulder,
      p[1]+height+Math.sin(input.pitch)*zoom,
      p[2]+Math.cos(input.yaw)*zoom*Math.cos(input.pitch)-Math.sin(input.yaw)*shoulder);
    const walls=nexusRoom(realtime.room)?NEXUS_WALLS:realtime.snapshot?.championship?.mode==='coding'?championshipColliders(realtime.snapshot.championship.routeOpen):adventureBridge.walls()??(arena?arenaWalls():realtime.room?worldColliders(s.world,['primary','array','linked'],mode==='combat'):localWalls);
    desired.fromArray(safeCamera(target.toArray(),desired.toArray(),walls));camera.position.lerp(desired,1-Math.exp(-delta*12));
    camera.position.fromArray(safeCamera(target.toArray(),camera.position.toArray(),walls));camera.position.y=Math.max(terrainHeight(s.world,camera.position.x,camera.position.z)+.5,camera.position.y);
    if(!prefs.reducedMotion&&s.mode==='combat'&&s.combat.time-s.combat.player.hurtAt>=0&&s.combat.time-s.combat.player.hurtAt<.2){camera.position.x+=Math.sin(s.combat.time*65)*.045;camera.position.fromArray(safeCamera(target.toArray(),camera.position.toArray(),walls));}
    if(s.mode==='combat'){
      const pitch=input.pitch-(traversing||spectator?0:cameraKick(s.combat.player,
        online?realtime.serverTime():s.combat.time,ads.current,prefs.reducedMotion));
      target.set(camera.position.x-Math.sin(input.yaw)*20*Math.cos(pitch),
        camera.position.y-Math.sin(pitch)*20,camera.position.z-Math.cos(input.yaw)*20*Math.cos(pitch));
      s.combat.player.position=p;
    }
    const lens=48+(prefs.reducedMotion?0:body.current.running?4:0)-(prefs.aimCamera?6*ads.current:0);
    if('fov' in camera&&Math.abs(camera.fov-lens)>.01){
      camera.fov+=(lens-camera.fov)*(1-Math.exp(-delta*9));
      camera.updateProjectionMatrix();
    }
    camera.lookAt(target);
    if(online&&input.fire&&!traversing&&alive&&s.mode==='combat'&&realtime.canFire()){
      camera.getWorldDirection(shot);
      realtime.fire(aimDirection(s.combat,camera.position.toArray(),shot.toArray(),walls,
        body.current.crouched,arena?realtime.snapshot?.players:undefined,realtime.userId));
    }
    clock.current+=delta;if(clock.current>.08){if(s.mode==='learning'||online)s.updatePosition([...p]);clock.current=0;}
    facing.heading=body.current.heading;
    gl.domElement.dataset.player=JSON.stringify({position:p,traversal:body.current.traversal?.kind,progress:body.current.traversal?.progress,heading:body.current.heading,velocity:[body.current.velocityX??0,body.current.velocityZ??0],grounded:body.current.grounded,moving:body.current.moving,running:body.current.running,status:s.mode==='combat'?s.combat.player.status:'alive'});
  },-1); // Advance the body before combat and skeleton sampling.
  return dead?null:<><Character body={body} avatar={avatar}/>{!nexusRoom(realtime.room)&&<CombatWorld body={body}/>}</>;
}
function LobbyWorld(){
  const world=useGame(s=>s.world),accent=WORLDS[world].color;
  const avatar=useMultiplayer(s=>s.profile?.avatar);
  useFrame(({camera,clock,size})=>{
    const t=useCameraPreferences.getState().reducedMotion?0:clock.elapsedTime;
    const phone=size.width<=800&&size.height>size.width;
    const x=phone?.77:1;
    camera.position.set(x+Math.sin(t*.25)*.14,1.56,phone?6.2:4.95);
    camera.lookAt(phone?1-Math.min(.98,size.width/size.height*1.55):1,phone?1.1:1.02,0);
  });
  return <>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.2,0]} receiveShadow><planeGeometry args={[200,200]}/><meshStandardMaterial color="#112536" metalness={.45} roughness={.6}/></mesh>
    <group position={[1,0,0]}>
      <mesh position={[0,-.09,0]} receiveShadow><cylinderGeometry args={[1.7,1.9,.18,64]}/><meshStandardMaterial color="#31454a" metalness={.65} roughness={.3}/></mesh>
      <mesh position={[0,.015,0]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[1.62,1.67,64]}/><meshBasicMaterial color={accent} side={2}/></mesh>
      <mesh position={[0,.02,0]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[1.15,1.16,64]}/><meshBasicMaterial color="#647d74" side={2}/></mesh>
      <Character lobby avatar={avatar}/>
    </group>
    <LaunchGate world={world}/>
    <LobbyTeammates/><Skyline lobby/>
    <Sparkles count={35} size={1.7} scale={[20,9,18]} position={[0,3,-5]} color="#c7e9bc" speed={.15}/>
  </>;
}
export function GameScene(){
  const arena=useMultiplayer(s=>s.room?.mode==='arena');
  const nexus=useMultiplayer(s=>nexusRoom(s.room));
  const story=useGame(s=>s.adventureSession);const screen=useGame(s=>s.screen),world=useGame(s=>s.world);
  const session = useGame(s => s.session);
  const quality = useGraphics(s => s.quality);
  const sky=screen!=='lobby'&&!arena&&profiles[quality].sky;
  const city=world==='dbms'&&screen!=='lobby'&&!arena&&!nexus;
  const preference = useGraphics(s => s.preference);
  const auto = preference === 'auto';
  const blurEnabled = useGraphics(s => s.blur);
  const quiet = useCameraPreferences(s => s.reducedMotion);
  const scene = arena ? 'Arena' : nexus ? 'Nexus' : WORLDS[world].name;
  // MSAA is fixed when WebGL creates its context. Keep the canvas and its
  // controls alive while changing DPR, shadow maps and scene detail in place.
  const [renderer] = useState(() => ({antialias: false, powerPreference: 'high-performance' as const}));
  const [lost,setLost]=useState(false);
  // Keep automatic tier transitions in the sample. A different route or
  // manual graphics change needs a new run. Suspense can hide FrameMonitor.
  useLayoutEffect(() => () => performanceCheck.cancel(true),
    [scene, screen, session, lost, preference, blurEnabled, quiet]);
  useEffect(()=>{
    const blur=()=>{input.reset();if(useGame.getState().screen==='playing')useGame.getState().setPaused(true);};
    const visibility=()=>{if(document.hidden)blur();};
    const keydown=(e:KeyboardEvent)=>{
      if((e.target as HTMLElement)?.closest('input,textarea,select'))return;
      if(useRescue.getState().open){
        if(e.code==='Escape')useRescue.setState(useRescue.getState().view?.phase==='done'?{view:null,open:false}:{open:false});
        return;
      }
      if(useLearning.getState().open||useChampionship.getState().open||useChampionship.getState().terminal||useAdventure.getState().board||useAdventure.getState().terminal)return;
      const s=useGame.getState();if(useMultiplayer.getState().panel){if(e.code==='Escape')useMultiplayer.getState().open(null);return;}if(s.screen==='lobby'&&e.code==='Escape'&&s.panel){s.setPanel(null);return;}if(s.screen!=='playing')return;
      if(useGame.getState().panel!=='map'&&['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
      if(e.code==='Escape'&&!e.repeat&&(useArenaView.getState().terminal||useArenaView.getState().lobby)){useArenaView.setState({terminal:null,lobby:false});input.reset();return;}
      if (s.panel === 'map') {
        if (e.code === 'KeyM' || e.code === 'Escape') {
          e.preventDefault();
          if (!e.repeat) s.setPanel(null);
        }
        return;
      }
      if (e.code === 'KeyP' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !gameplayBlocked(s)) {
        e.preventDefault();
        togglePerformanceHud();
        return;
      }
      if (e.code === 'KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !gameplayBlocked(s)) {
        e.preventDefault();
        input.reset();
        s.setPanel('map');
        return;
      }
      if(e.code==='Escape'&&!e.repeat){input.reset();if(s.mode==='combat'&&s.combat.player.status!=='alive')return;if(s.activePuzzle)s.closePuzzle();else if(s.activeChallenge)s.closeChallenge();else if(s.panel)s.setPanel(null);else s.setPaused(!s.paused);return;}
      if(useArenaView.getState().terminal||useArenaView.getState().lobby||s.activeChallenge||s.activePuzzle)return;
      if(s.panel==='hub')return;
      if(e.code==='KeyI'&&!e.repeat){s.setPanel(s.panel==='inventory'?null:'inventory');input.reset();return;}
      if(e.code==='KeyN'&&!e.repeat){s.setPanel(s.panel==='guide'?null:'guide');input.reset();return;}
      if(s.paused||s.panel||s.activeChallenge||s.activePuzzle)return;
      if(s.mode==='combat'&&!e.repeat){if(e.code==='KeyR')s.reload();if(e.code==='KeyQ')s.special();if(e.code==='KeyF')s.defense();if(e.code==='Digit1')s.equip('blaster');if(e.code==='Digit2')s.equip('plasma');if(e.code==='Digit3')s.equip('logic');}
      input.keys.add(e.code);if(e.code==='KeyX'&&!e.repeat)input.slide=true;if(e.code==='Space'&&!e.repeat)input.jump=true;if(e.code==='KeyE'&&!e.repeat)s.interact();
    };
    const keyup=(e:KeyboardEvent)=>{input.keys.delete(e.code);};
    window.addEventListener('keydown',keydown);window.addEventListener('keyup',keyup);window.addEventListener('blur',blur);document.addEventListener('visibilitychange',visibility);
    const unsub=useGame.subscribe((s,prev)=>{if(s.collected.length>prev.collected.length)playTone('pickup',s.muted);if(s.mode==='learning'&&s.solved.length>prev.solved.length)playTone('success',s.muted);});
    return()=>{window.removeEventListener('keydown',keydown);window.removeEventListener('keyup',keyup);window.removeEventListener('blur',blur);document.removeEventListener('visibilitychange',visibility);unsub();};
  },[]);
  return <div className={`scene ${screen==='lobby'?'lobby-scene':''}`}>
    <SceneBoundary><Canvas shadows={profiles[quality].shadows?'soft':false} dpr={renderDpr(quality, globalThis.devicePixelRatio)} camera={{position:[4.4,2.8,7.8],fov:48,near:.1,far:160}} gl={renderer} onCreated={({gl})=>{gl.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();input.reset();useGame.getState().setPaused(true);});gl.domElement.setAttribute('aria-label','CodeVerse interactive 3D world');gl.domElement.addEventListener('webglcontextlost',()=>setLost(true));gl.domElement.addEventListener('webglcontextrestored',()=>setLost(false));}}>
      {sky?<Sky world={nexus?'nexus':world}/>:<color attach="background" args={[nexus?'#0c1427':world==='os'?'#070d21':world==='dsa'?'#102723':'#15252d']}/>}<fog attach="fog" args={[nexus?'#0c1427':world==='os'?'#070d21':world==='dsa'?'#102723':city?'#abbbc6':'#315468',city?13:22,city?81:92]}/>
      {!sky&&!nexus&&!arena&&<Atmosphere world={world}/>}<Daylight key={city?'street':'zone'} city={city}/>
      <Suspense fallback={null}>{screen==='lobby'?<LobbyWorld/>:<>{nexus?<NexusWorld/>:arena?<ArenaWorld/>:world==='dbms'?<City adventure={story}/>:world==='dsa'?<DSAForest/>:<OSStation/>}{!nexus&&<>{!realtime.snapshot?.championship&&<LearningWorld/>}<ChampionshipWorld/><AdventureWorld/></>}<Player/><NetworkWorld/>
        {!arena&&<><Particles city={city}/><Grade city={city}/></>}
        {!lost && <FrameMonitor scene={scene} key={`${session}-${world}-${auto}`}/>}</>}</Suspense>
    </Canvas></SceneBoundary><Loading/>
    {lost&&<div className="graphics-error"><h2>Graphics paused</h2><p>Your browser lost its 3D context. Reload to continue from your saved progress.</p><button className="primary-button" onClick={()=>location.reload()}>Reload game</button></div>}
  </div>;
}
