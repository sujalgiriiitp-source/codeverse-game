import {Component,Suspense,useEffect,useMemo,useRef,useState} from 'react';
import type {ReactNode} from 'react';
import {Canvas,useFrame,useThree} from '@react-three/fiber';
import {Sparkles, useProgress} from '@react-three/drei';
import {Box3,Ray,Vector3} from 'three';
import {input} from '../game/input';
import {stepBody,type Body} from '../game/physics';
import {useGame} from '../game/store';
import {availableColliders,SPAWN} from '../game/world';
import {Character} from './Character';
import {City,Skyline,Sign} from './World';
import {playTone} from '../game/audio';

class SceneBoundary extends Component<{children:ReactNode},{failed:boolean}>{
  state={failed:false};
  static getDerivedStateFromError(){return{failed:true};}
  render(){return this.state.failed?<div className="graphics-error"><h2>3D graphics could not start</h2><p>Enable hardware acceleration and WebGL in your browser, then reload CodeVerse.</p><button className="primary-button" onClick={()=>location.reload()}>Try again</button></div>:this.props.children;}
}
function Loading(){
  const {active,progress}=useProgress();
  return active?<div className="loading"><div className="loading-orbit"/><span>INITIALIZING YOUR WORLD</span><strong>{Math.round(progress)}%</strong></div>:null;
}
function Player(){
  const session=useGame(s=>s.session);
  const body=useRef<Body>({position:[...SPAWN],velocityY:0,grounded:true,heading:Math.PI,moving:false,running:false});
  const {camera,gl}=useThree();
  const clock=useRef(0);
  const target=useMemo(()=>new Vector3(),[]),desired=useMemo(()=>new Vector3(),[]),direction=useMemo(()=>new Vector3(),[]),hit=useMemo(()=>new Vector3(),[]),ray=useMemo(()=>new Ray(),[]);
  const boxes=useMemo(()=>availableColliders([]).map(c=>({id:c.id,box:new Box3(new Vector3(c.x-c.w/2-.2,0,c.z-c.d/2-.2),new Vector3(c.x+c.w/2+.2,c.h+.2,c.z+c.d/2+.2))})),[]);
  useEffect(()=>{
    body.current={position:[...SPAWN],velocityY:0,grounded:true,heading:Math.PI,moving:false,running:false};input.reset();input.yaw=0;input.pitch=.25;input.zoom=6;
    camera.position.set(0,4,23);
  },[session,camera]);
  useEffect(()=>{
    const canvas=gl.domElement;let lastX=0,lastY=0,active:number|null=null;
    const down=(e:PointerEvent)=>{if(e.button!==0&&e.button!==2)return;active=e.pointerId;lastX=e.clientX;lastY=e.clientY;input.dragging=true;canvas.setPointerCapture(e.pointerId);};
    const move=(e:PointerEvent)=>{if(active!==e.pointerId)return;input.yaw-=(e.clientX-lastX)*.005;input.pitch=Math.max(-.13,Math.min(.9,input.pitch+(e.clientY-lastY)*.004));lastX=e.clientX;lastY=e.clientY;};
    const up=(e:PointerEvent)=>{if(e.pointerId===active){active=null;input.dragging=false;}if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);};
    const wheel=(e:WheelEvent)=>{e.preventDefault();input.zoom=Math.max(3,Math.min(9,input.zoom+e.deltaY*.007));};
    const context=(e:Event)=>e.preventDefault();
    canvas.addEventListener('pointerdown',down);canvas.addEventListener('pointermove',move);canvas.addEventListener('pointerup',up);canvas.addEventListener('pointercancel',up);canvas.addEventListener('wheel',wheel,{passive:false});canvas.addEventListener('contextmenu',context);
    return()=>{canvas.removeEventListener('pointerdown',down);canvas.removeEventListener('pointermove',move);canvas.removeEventListener('pointerup',up);canvas.removeEventListener('pointercancel',up);canvas.removeEventListener('wheel',wheel);canvas.removeEventListener('contextmenu',context);};
  },[gl]);
  useFrame((_,delta)=>{
    const s=useGame.getState(),stopped=s.screen!=='playing'||s.paused||!!s.panel||!!s.activeChallenge;
    if(stopped){body.current.moving=false;body.current.running=false;input.jump=false;return;}
    const x=(Number(input.keys.has('KeyD')||input.keys.has('ArrowRight'))-Number(input.keys.has('KeyA')||input.keys.has('ArrowLeft')))+input.stick.x;
    const z=(Number(input.keys.has('KeyS')||input.keys.has('ArrowDown'))-Number(input.keys.has('KeyW')||input.keys.has('ArrowUp')))+input.stick.z;
    body.current=stepBody(body.current,{x,z,yaw:input.yaw,run:input.run||input.keys.has('ShiftLeft')||input.keys.has('ShiftRight'),jump:input.jump,boost:s.boostUntil>Date.now()},delta,availableColliders(s.solved));
    input.jump=false;
    const p=body.current.position;target.set(p[0],p[1]+1.45,p[2]);
    desired.set(p[0]+Math.sin(input.yaw)*input.zoom*Math.cos(input.pitch),p[1]+2.35+Math.sin(input.pitch)*input.zoom,p[2]+Math.cos(input.yaw)*input.zoom*Math.cos(input.pitch));
    direction.copy(desired).sub(target);let distance=direction.length();direction.normalize();ray.set(target,direction);
    boxes.forEach(({id,box})=>{if(id==='primary-door'&&s.solved.includes('primary'))return;if(ray.intersectBox(box,hit))distance=Math.min(distance,Math.max(.7,target.distanceTo(hit)-.25));});
    desired.copy(target).addScaledVector(direction,distance);camera.position.lerp(desired,1-Math.exp(-delta*12));camera.position.y=Math.max(.5,camera.position.y);camera.lookAt(target);
    clock.current+=delta;if(clock.current>.08){s.updatePosition([...p]);clock.current=0;}
    gl.domElement.dataset.player=JSON.stringify({position:p,grounded:body.current.grounded,moving:body.current.moving,running:body.current.running});
  });
  return <Character body={body}/>;
}
function LobbyWorld(){
  useFrame(({camera,clock,size})=>{
    const t=clock.elapsedTime;
    const targetX=size.width<800&&size.height>size.width ? 0.18 : 0.9;
    camera.position.set(3.5+Math.sin(t*.07)*.2,2.3,5.7);
    camera.lookAt(targetX,1.05,0);
  });
  return <>
    <mesh rotation={[-Math.PI/2,0,0]} position={[0,-.2,0]} receiveShadow><planeGeometry args={[200,200]}/><meshStandardMaterial color="#16272e" metalness={.45} roughness={.6}/></mesh>
    <group position={[1,0,0]}>
      <mesh position={[0,-.09,0]} receiveShadow><cylinderGeometry args={[1.7,1.9,.18,64]}/><meshStandardMaterial color="#31454a" metalness={.65} roughness={.3}/></mesh>
      <mesh position={[0,.015,0]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[1.62,1.67,64]}/><meshBasicMaterial color="#d7ff7f" side={2}/></mesh>
      <mesh position={[0,.02,0]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[1.15,1.16,64]}/><meshBasicMaterial color="#647d74" side={2}/></mesh>
      <Character lobby/>
    </group>
    <group position={[-5,6,-19]} rotation={[0,.25,0]}>
      <mesh><ringGeometry args={[6.6,6.65,96]}/><meshBasicMaterial color="#b4dca1" transparent opacity={.65} side={2}/></mesh>
      <mesh position={[0,0,-.05]}><circleGeometry args={[6.6,96]}/><meshBasicMaterial color="#356263" transparent opacity={.18} side={2}/></mesh>
    </group>
    <Skyline lobby/>
    <Sign text="C O D E V E R S E    /    D B M S   C I T Y" position={[-2,5.5,-12]} color="#a1c6ba" scale={1.3}/>
    <Sparkles count={35} size={1.7} scale={[20,9,18]} position={[0,3,-5]} color="#c7e9bc" speed={.15}/>
  </>;
}
export function GameScene(){
  const screen=useGame(s=>s.screen),quality=useGame(s=>s.quality);
  const [lost,setLost]=useState(false);
  useEffect(()=>{
    const blur=()=>{input.reset();if(useGame.getState().screen==='playing')useGame.getState().setPaused(true);};
    const visibility=()=>{if(document.hidden)blur();};
    const keydown=(e:KeyboardEvent)=>{
      if((e.target as HTMLElement)?.closest('input,textarea,select'))return;
      const s=useGame.getState();if(s.screen!=='playing')return;
      if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
      if(e.code==='Escape'&&!e.repeat){input.reset();if(s.activeChallenge)s.closeChallenge();else if(s.panel)s.setPanel(null);else s.setPaused(!s.paused);return;}
      if(s.activeChallenge)return;
      if(e.code==='KeyI'&&!e.repeat){s.setPanel(s.panel==='inventory'?null:'inventory');input.reset();return;}
      if(e.code==='KeyN'&&!e.repeat){s.setPanel(s.panel==='guide'?null:'guide');input.reset();return;}
      if(s.paused||s.panel||s.activeChallenge)return;
      input.keys.add(e.code);if(e.code==='Space'&&!e.repeat)input.jump=true;if(e.code==='KeyE'&&!e.repeat)s.interact();
    };
    const keyup=(e:KeyboardEvent)=>{input.keys.delete(e.code);};
    window.addEventListener('keydown',keydown);window.addEventListener('keyup',keyup);window.addEventListener('blur',blur);document.addEventListener('visibilitychange',visibility);
    const unsub=useGame.subscribe((s,prev)=>{if(s.collected.length>prev.collected.length)playTone('pickup',s.muted);if(s.solved.length>prev.solved.length)playTone('success',s.muted);});
    return()=>{window.removeEventListener('keydown',keydown);window.removeEventListener('keyup',keyup);window.removeEventListener('blur',blur);document.removeEventListener('visibilitychange',visibility);unsub();};
  },[]);
  return <div className={`scene ${screen==='lobby'?'lobby-scene':''}`}>
    <SceneBoundary><Canvas shadows={quality==='high'} dpr={quality==='high'?[1,1.5]:1} camera={{position:[4.4,2.8,7.8],fov:48,near:.1,far:160}} gl={{antialias:quality==='high',powerPreference:'high-performance'}} onCreated={({gl})=>{gl.domElement.setAttribute('aria-label','CodeVerse interactive 3D world');gl.domElement.addEventListener('webglcontextlost',()=>setLost(true));gl.domElement.addEventListener('webglcontextrestored',()=>setLost(false));}}>
      <color attach="background" args={['#15252d']}/><fog attach="fog" args={['#15252d',25,100]}/>
      <hemisphereLight args={['#c3e2ed','#23352e',1.7]}/>
      <directionalLight position={[15,24,14]} intensity={2.9} color="#e8edcf" castShadow={quality==='high'} shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-camera-left={-32} shadow-camera-right={32} shadow-camera-top={32} shadow-camera-bottom={-32} shadow-bias={-.0008}/>
      <directionalLight position={[-12,8,-15]} intensity={2.3} color="#78bfc4"/>
      <Suspense fallback={null}>{screen==='lobby'?<LobbyWorld/>:<><City/><Player/></>}</Suspense>
    </Canvas></SceneBoundary><Loading/>
    {lost&&<div className="graphics-error"><h2>Graphics paused</h2><p>Your browser lost its 3D context. Reload to continue from your saved progress.</p><button className="primary-button" onClick={()=>location.reload()}>Reload game</button></div>}
  </div>;
}
