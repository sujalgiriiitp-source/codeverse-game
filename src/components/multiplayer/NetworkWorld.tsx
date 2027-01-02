import {useRef} from 'react';
import {useFrame} from '@react-three/fiber';
import type {Body} from '../../game/physics';
import {useMultiplayer} from '../../network/state';
import {realtime} from '../../network/client';
import type {NetworkPlayer,PublicProfile} from '../../network/protocol';
import {Character} from '../Character';
import {Sign} from '../World';
import {ProjectilePool,Sentinel,AbilityEffects} from '../CombatWorld';
function RemoteExplorer({id,initial}:{id:string;initial:NetworkPlayer}){
 const body=useRef<Body>(structuredClone(initial.body)),info=useRef<NetworkPlayer|null>(initial);
 useFrame(()=>{const player=realtime.remote(id);if(player){body.current=player.body;info.current=player;}});
 return <><Character body={body} network={info} avatar={initial.avatar}/><RemoteLabel body={body} name={initial.username}/></>;
}
function RemoteLabel({body,name}:{body:React.RefObject<Body>;name:string}){const ref=useRef<import('three').Group>(null);useFrame(()=>{if(ref.current)ref.current.position.set(body.current.position[0],body.current.position[1]+2.4,body.current.position[2]);});return <group ref={ref}><Sign text={name} position={[0,0,0]} color="#c9fff0" scale={.4}/></group>;}
export function NetworkWorld(){const s=useMultiplayer();if(!s.room||!s.snapshot)return null;return <>{s.snapshot.players.filter(p=>p.id!==realtime.userId).map(p=><RemoteExplorer key={p.id} id={p.id} initial={p}/>)}{s.snapshot.enemies.filter(e=>!e.boss).map(e=><Sentinel key={e.id} enemy={e}/>)}<ProjectilePool/><AbilityEffects/>{s.pings.filter(p=>p.until>Date.now()).map(p=><Sign key={p.id} text={p.text} position={[p.position[0],p.position[1]+3,p.position[2]]} color="#ffea96" scale={.65}/>)}</>;}
function LobbyMate({profile,index}:{profile:PublicProfile;index:number}){return <group position={[[-.95,.95,-1.72][index]??-.95,0,-.55-index*.15]}><Character lobby avatar={profile.avatar} networkProfile/><Sign text={profile.username} position={[0,2.4,0]} color="#c9fff0" scale={.4}/></group>;}
export function LobbyTeammates(){const s=useMultiplayer();return <>{s.party?.members.filter(p=>p.id!==s.profile?.id&&p.online).slice(0,3).map((p,i)=><LobbyMate key={p.id} profile={p} index={i}/>)}</>;}
