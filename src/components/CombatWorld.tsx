import {adventureBridge} from '../game/adventure/bridge';
import {useAdventure} from '../network/adventure-state';
import {useLearning} from '../network/learning-state';
import {useMemo,useRef} from 'react';
import {useFrame,useThree} from '@react-three/fiber';
import {Color,Group,InstancedMesh,Mesh,MeshBasicMaterial,Object3D,Vector3} from 'three';
import {worldColliders} from '../game/universe/worlds';
import {input} from '../game/input';
import {onlineBridge} from '../network/bridge';
import {Sign} from './World';
import {useGame} from '../game/store';
import {playTone} from '../game/audio';
import {aimDirection,firePlayer,stepCombat} from '../game/combat/engine';
import {IMPACT_CAPACITY,PROJECTILE_CAPACITY,WEAPONS} from '../game/combat/config';
import type {Body} from '../game/physics';
import type {Enemy} from '../game/combat/types';

export function Sentinel({enemy}:{enemy:Enemy}){
  const root=useRef<Group>(null),hull=useRef<Group>(null),bar=useRef<Group>(null),health=useRef<Mesh>(null),glow=useRef<MeshBasicMaterial>(null);
  useFrame(({camera})=>{
    if(!root.current)return;const s=useGame.getState().combat,e=enemy;
    root.current.visible=e.active&&e.state!=='dead';root.current.position.set(e.position[0],e.position[1]+1.15+Math.sin(s.time*3+e.home[0])*.12,e.position[2]);
    if(hull.current){hull.current.rotation.y=e.heading;hull.current.rotation.z=e.state==='disabled'?Math.sin(s.time*8)*.15:0;}
    if(bar.current)bar.current.quaternion.copy(camera.quaternion);
    if(health.current){const ratio=e.health/e.maxHealth;health.current.scale.x=ratio;health.current.position.x=(ratio-1)*.5;}
    if(glow.current)glow.current.color.set(e.state==='disabled'?'#8cbaff':s.time-e.hurtAt<.15?'#ffffff':e.state==='attack'?'#ff5877':e.state==='retreat'||e.state==='cover'?'#ffbd88':'#bc9cff');
  });
  return <group ref={root}>
    {enemy.archetype&&<Sign text={enemy.archetype} position={[0,1.4,0]} scale={.35} color="#d6d2ff"/>}
    <group ref={hull}>
      <mesh castShadow><icosahedronGeometry args={[.58,1]}/><meshStandardMaterial color="#243044" roughness={.4} metalness={.7}/></mesh>
      <mesh position={[0,.05,.47]}><boxGeometry args={[.5,.16,.18]}/><meshBasicMaterial ref={glow} color="#ff5877"/></mesh>
      {[-1,1].map(side=><group key={side} position={[side*.62,0,0]}><mesh><boxGeometry args={[.33,.2,.72]}/><meshStandardMaterial color="#344d59" metalness={.7} roughness={.3}/></mesh><mesh position={[0,-.12,0]}><cylinderGeometry args={[.24,.16,.07,12]}/><meshBasicMaterial color="#7fa9bd"/></mesh></group>)}
      <mesh position={[0,-.45,0]}><coneGeometry args={[.13,.6,6]}/><meshStandardMaterial color="#566a78"/></mesh>
    </group>
    <group ref={bar} position={[0,1,0]}><mesh><planeGeometry args={[1.05,.13]}/><meshBasicMaterial color="#1b242d" depthTest={false}/></mesh><mesh ref={health} position={[0,0,.01]}><planeGeometry args={[1,.08]}/><meshBasicMaterial color="#ff8197" depthTest={false}/></mesh></group>
  </group>;
}
export function ProjectilePool(){
  const shots=useRef<InstancedMesh>(null),impacts=useRef<InstancedMesh>(null);
  const scratch=useMemo(()=>new Object3D(),[]),color=useMemo(()=>new Color(),[]);
  useFrame(()=>{
    const s=useGame.getState().combat;
    if(shots.current){for(let i=0;i<s.projectiles.length;i++){
      const p=s.projectiles[i];scratch.position.set(...p.position);scratch.scale.setScalar(p.active?(p.weapon==='logic'?.32:.10):0);scratch.updateMatrix();shots.current.setMatrixAt(i,scratch.matrix);
      shots.current.setColorAt(i,color.set(p.weapon==='enemy'?'#ff5877':WEAPONS[p.weapon].color));
    }shots.current.instanceMatrix.needsUpdate=true;if(shots.current.instanceColor)shots.current.instanceColor.needsUpdate=true;}
    if(impacts.current){for(let i=0;i<s.impacts.length;i++){
      const fx=s.impacts[i];scratch.position.set(...fx.position);scratch.scale.setScalar(fx.active?fx.size*(1-(fx.until-s.time)/.3):0);scratch.updateMatrix();impacts.current.setMatrixAt(i,scratch.matrix);impacts.current.setColorAt(i,color.set(fx.color));
    }impacts.current.instanceMatrix.needsUpdate=true;if(impacts.current.instanceColor)impacts.current.instanceColor.needsUpdate=true;}
  });
  return <>
    <instancedMesh ref={shots} args={[undefined,undefined,PROJECTILE_CAPACITY]} frustumCulled={false}><sphereGeometry args={[1,6,4]}/><meshBasicMaterial toneMapped={false}/></instancedMesh>
    <instancedMesh ref={impacts} args={[undefined,undefined,IMPACT_CAPACITY]} frustumCulled={false}><icosahedronGeometry args={[1,0]}/><meshBasicMaterial wireframe toneMapped={false}/></instancedMesh>
  </>;
}
export function AbilityEffects(){
  const shield=useRef<Mesh>(null),emp=useRef<Mesh>(null),terminal=useRef<Mesh>(null),shieldMat=useRef<MeshBasicMaterial>(null);
  useFrame(()=>{
    const c=useGame.getState().combat,p=c.player;
    if(shield.current){shield.current.visible=p.status==='alive'&&(p.shield>0||p.invulnerableUntil>c.time);shield.current.position.set(p.position[0],p.position[1]+1,p.position[2]);}
    if(shieldMat.current)shieldMat.current.color.set(p.invulnerableUntil>c.time?'#d7ff7f':'#8cbaff');
    if(emp.current){const age=c.time-p.empAt;emp.current.visible=age>=0&&age<1;emp.current.position.set(p.position[0],.12,p.position[2]);emp.current.scale.setScalar(Math.max(.01,age*11));}
    if(terminal.current){terminal.current.visible=c.operations[0].status==='active';terminal.current.scale.x=c.terminalHealth/100;}
  });
  return <>
    <mesh ref={shield}><sphereGeometry args={[1.08,12,8]}/><meshBasicMaterial ref={shieldMat} color="#8cbaff" wireframe transparent opacity={.18} depthWrite={false}/></mesh>
    <mesh ref={emp} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[.9,1,48]}/><meshBasicMaterial color="#a5cfff" transparent opacity={.8} side={2}/></mesh>
    <mesh ref={terminal} position={[0,2.4,5.5]}><boxGeometry args={[2,.14,.14]}/><meshBasicMaterial color="#d7ff7f"/></mesh>
  </>;
}
type CombatProps = {body:React.RefObject<Body>};
function CombatRuntime({body}:CombatProps){
  const {camera,gl}=useThree();const direction=useMemo(()=>new Vector3(),[]),publish=useRef(0),savedAt=useRef(0),audio=useRef(useGame.getState().combat.eventId);
  const world=useGame(s=>s.world),solved=useGame(s=>Object.values(s.universe.puzzles).filter(p=>p?.done).map(p=>p!.id).join(','));
  const legacyColliders=useMemo(()=>worldColliders(world,solved.split(','),true),[world,solved]);useGame(s=>s.adventureSession?s.combat.enemies.map(e=>e.id).join(','):'');const enemies=useGame.getState().combat.enemies;
  useFrame((_,dt)=>{
    const s=useGame.getState();if(s.screen!=='playing'||s.paused||s.panel||s.activeChallenge||s.activePuzzle||useLearning.getState().open||useAdventure.getState().board||useAdventure.getState().terminal)return;
    const c=s.combat,colliders=adventureBridge.walls()??legacyColliders;
    if(body.current.traversal)c.player.reloadUntil=0;
    if(input.fire&&!body.current.traversal&&c.player.nextShot<=c.time&&c.player.reloadUntil<=c.time){
      const crouched=body.current.crouched;
      camera.getWorldDirection(direction);
      firePlayer(c,aimDirection(c,camera.position.toArray(),direction.toArray(),colliders,crouched),crouched,colliders);
    }
    stepCombat(c,dt,colliders);if(adventureBridge.active())adventureBridge.tick(c,dt);if(c.time-savedAt.current>8){savedAt.current=c.time;s.save();}
    for(const ev of c.events)if(ev.id>audio.current){if(ev.type!=='notice')playTone(ev.type,s.muted);audio.current=ev.id;}
    publish.current+=dt;if(publish.current>=.1){publish.current=0;s.publishCombat();}
    gl.domElement.dataset.combat=JSON.stringify({time:Math.round(c.time*10)/10,life:c.player.status,health:c.player.health,shield:c.player.shield,kills:c.kills,activeBolts:c.projectiles.filter(p=>p.active).length,operations:c.operations.map(o=>({id:o.id,status:o.status}))});
  },-.5); // Commit shots and reloads before sampling the character.
  return <>{enemies.filter(e=>!e.boss).map(e=><Sentinel key={e.id} enemy={e}/>)}<ProjectilePool/><AbilityEffects/></>;
}
export function CombatWorld({body}:CombatProps){const mode=useGame(s=>s.mode),session=useGame(s=>s.session);return mode==='combat'&&!onlineBridge.isActive()?<CombatRuntime key={session} body={body}/>:null;}
