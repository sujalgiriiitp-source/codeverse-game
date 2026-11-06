import {useMultiplayer} from '../../network/state';
import {useChampionship,openChampionshipTerminal} from '../../network/championship-state';
import {championshipAction} from '../../network/championship-state';
import {CHAMPIONSHIP_TERMINALS} from '../../game/championships/protocol';
import {CHAMPIONSHIP_GATE} from '../../game/championships/map';
import {Sign} from '../World';
export function ChampionshipWorld(){const v=useMultiplayer(s=>s.snapshot?.championship),busy=useChampionship(s=>s.busy);if(!v||v.mode!=='coding')return null;return <group>
 <Sign text="CODEVERSE / CHAMPIONSHIP DISTRICT" position={[0,6,3]} color="#a4c9ff" scale={.8}/>
 <mesh position={[0,0.03,17]} rotation={[-Math.PI/2,0,0]}><ringGeometry args={[6.7,7,48]}/><meshBasicMaterial color="#7bafff" transparent opacity={.35}/></mesh>
 {[-1,1].map(side=><group key={side} position={[side*3,0,20]}><mesh position={[0,.05,0]}><cylinderGeometry args={[1.4,1.6,.1,12]}/><meshStandardMaterial color={side<0?'#224956':'#49355c'} emissive="#25374f" emissiveIntensity={.4}/></mesh><Sign text={side<0?'TEAM WAITING AREA A':'TEAM WAITING AREA B'} position={[0,1.8,0]} scale={.28} color="#adc5e9"/></group>)}
 {CHAMPIONSHIP_TERMINALS.map((p,i)=><group key={i} position={p}><mesh rotation={[Math.PI/2,0,0]} position={[0,1.7,0]} onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();openChampionshipTerminal();}}><torusGeometry args={[1.1,.1,8,32]}/><meshStandardMaterial color={v.stage===i?'#c8f28a':'#668ac0'} emissive={v.stage===i?'#83af54':'#213451'} emissiveIntensity={.8}/></mesh><Sign text={'TERMINAL '+(i+1)+(v.stage===i?' / YOUR ACTIVE TASK':'')} position={[0,3.3,0]} scale={.32} color="#c6dbff"/>
 {v.stage===i&&v.attempt?.view?.nodes.map((n,index)=><group key={n.id} position={[(index%4-1.5)*1.15,.45,Math.floor(index/4)*1.2]}><mesh onPointerDown={e=>e.stopPropagation()} onClick={e=>{e.stopPropagation();if(!busy)void championshipAction('action',{event:v.event,match:v.match,kind:'step',operation:n.id,nonce:crypto.randomUUID()});}}><boxGeometry args={[.85,.8,.7]}/><meshStandardMaterial color={n.visited?'#49686e':n.active?'#b5d991':'#6884ad'} emissive="#182637" emissiveIntensity={.4}/></mesh><Sign text={n.label} position={[0,.95,0]} scale={.25}/></group>)}
 </group>)}
 {!v.routeOpen&&<mesh position={[CHAMPIONSHIP_GATE.x,1.5,CHAMPIONSHIP_GATE.z]}><boxGeometry args={[CHAMPIONSHIP_GATE.w,3,.35]}/><meshStandardMaterial color="#6b8bb3" emissive="#304f84" emissiveIntensity={.6} transparent opacity={.65}/></mesh>}
 <Sign text={v.routeOpen?'VALIDATED LEARNING / CENTRAL SHORTCUT OPEN':'RESTORE YOUR FIRST TASK / OPEN THE CENTRAL SHORTCUT'} position={[0,3.7,11]} scale={.35} color="#b7d79a"/>
 {v.status==='complete'&&<group position={[0,0,20]}><mesh position={[0,.3,0]}><cylinderGeometry args={[1.6,2,.6,8]}/><meshStandardMaterial color="#a9bd78" metalness={.4}/></mesh><Sign text={v.winner===v.team?'VALIDATED MATCH VICTORY':'MATCH COMPLETE / REVIEW & LEARN'} position={[0,3,0]} color="#d4ecab" scale={.55}/></group>}
 </group>;}
