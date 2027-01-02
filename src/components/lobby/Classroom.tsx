import {useEffect,useMemo,useState,type ReactNode} from 'react';
import {ArrowRight,Award,BookOpen,ChartNoAxesColumn,Check,Compass,Copy,Crosshair,HelpCircle,Hexagon,LayoutGrid,MapPin,Settings,Users,Volume2,VolumeX} from 'lucide-react';
import {useGame} from '../../game/store';
import {WORLDS,type WorldId} from '../../game/universe/worlds';
import {curriculum} from '../../game/curriculum';
import {reviewQueue} from '../../game/curriculum/retrieval';
import {DROP_HEIGHT,dropMap,inviteKey,launchBlock,resolveDrop,type Destination} from '../../game/lobby/drop';
import {banners} from '../../game/lobby/pass';
import {useMultiplayer} from '../../network/state';
import {realtime} from '../../network/client';
import {useAdventure} from '../../network/adventure-state';
import {useArenaView} from '../../network/arena-ui';
import {Dialog} from '../Dialog';
import {CardReviews} from '../learning/CardReviews';
import {useCards} from '../learning/notebook';
import {MasteryPass,usePass} from './Pass';
import {DropPicker,lesson,Revision} from './Study';

const panels={study:'Quick recall',reviews:'Card reviews',squad:'Study squad',pass:'Mastery Pass',map:'Drop map'};
type Panel=keyof typeof panels;
const worlds=Object.keys(WORLDS) as WorldId[];

export function Classroom({brand}:{brand:ReactNode}) {
  const {world,selectWorld,mode,setMode,start,hasSave,setPanel,muted,toggleMute}=useGame();
  const {party,profile,status,open,request,refreshSocial,error,setError}=useMultiplayer();
  const [panel,show]=useState<Panel>();
  const [busy,working]=useState(false);
  const [message,notify]=useState('');
  const [code,type]=useState('');
  const [now,tick]=useState(Date.now);
  const connected=status==='connected';
  const cards=useCards(s=>s.cards);
  const pass=usePass();
  const places=useMemo(()=>dropMap(world,mode).places,[world,mode]);
  const due=useMemo(()=>reviewQueue(curriculum,cards).filter(x=>x.revision.due<=now),[cards,now]);
  const date=new Date(now);
  const day=Math.floor(Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000);
  const today=places.find(p=>p.entry && p.entry===due[0]?.entry) ?? places[day%places.length];
  const host=party && profile?.id===party.leader;
  const plan=party?.plan;
  const goal=useMemo(()=>plan&&resolveDrop(plan)?.place,[plan]);
  const member=party?.members.find(m=>m.id===profile?.id);
  const reason=party&&profile?launchBlock(party,profile.id):'';
  const invite=party?.invite && party.invite.expires>now ? party.invite : undefined;
  const worn=pass.progress?.worn;
  const track=pass.progress;
  const signed=!!profile && connected;
  const squad=!!party && party.capacity>1;
  const pick=()=>switchTo('map');

  useEffect(()=>{
    const handle=setInterval(()=>tick(Date.now()),30000);
    return ()=>clearInterval(handle);
  },[]);
  useEffect(()=>{
    if(!panel)return;
    function escape(e:KeyboardEvent){
      if(e.key==='Escape'){e.stopPropagation();show(undefined);}
    }
    window.addEventListener('keydown',escape,true);
    return ()=>window.removeEventListener('keydown',escape,true);
  },[panel]);
  useEffect(()=>{
    if(plan){selectWorld(plan.world);setMode(plan.mode);}
  },[plan?.revision,selectWorld,setMode]);

  // Do not reinterpret an open squad picker as a solo launch after a disconnect.
  useEffect(()=>{if(panel==='map')show(undefined);},[party?.id,party?.leader]);

  function switchTo(next?:Panel){notify('');setError('');tick(Date.now());show(next);}
  function online(tab:'profile'|'rooms'|'friends'|'squad'){switchTo();open(tab);}
  async function action(fn:()=>Promise<void>){
    if(busy)return;
    working(true);setError('');notify('');
    try{await fn();}
    catch(e){setError(e instanceof Error?e.message:'Connection failed. Try again.');}
    finally{working(false);}
  }
  function post(path:string,data:object={}){
    return action(async()=>{
      await request('/api/party/'+path,data);
      await refreshSocial();
      tick(Date.now());
      if(path==='plan')switchTo('squad');
      if(path==='enter'||path==='leave')type('');
    });
  }
  function commit(choice:Destination){
    if(squad){void post('plan',choice);return;}
    const landing=resolveDrop(choice);
    if(!landing||choice.mode!=='learning')return;
    const [x,y,z]=landing.slots[0];
    start(false,'learning');
    useGame.setState({arrival:choice.landmark,position:[x,y+DROP_HEIGHT,z],
      toast:{message:'Dropping near '+landing.place.name,at:Date.now()}});
  }
  function solo(fresh=false){
    if(!member?.ready){start(fresh,mode);return;}
    void action(async()=>{
      await request('/api/party/ready',{ready:false});
      await refreshSocial();
      if(useGame.getState().screen==='lobby')start(fresh,mode);
    });
  }
  function launch(){
    if(squad){switchTo('squad');return;}
    start(false,mode);
  }
  const banner=<span className={'cv-name '+(worn?.tone??'')}>
    <strong>{profile?.username??'Solo explorer'}</strong>
    <small>{worn?.badge??(profile?'Level '+profile.level+' · '+profile.xp+' XP':'On this device')}</small>
  </span>;
  return <>
    <div className="classroom">
      <header>
        {brand}
        <nav aria-label="Main navigation">
          <button aria-label="Game hub" onClick={()=>setPanel('hub')}><LayoutGrid/><span>Game hub</span></button>
          <button aria-label="Progress" onClick={()=>setPanel('progress')}><ChartNoAxesColumn/><span>Progress</span></button>
          <button aria-label="Field guide" onClick={()=>setPanel('guide')}><BookOpen/><span>Field guide</span></button>
        </nav>
        <button className="online-entry" onClick={()=>online('rooms')}>{connected?'PLAY ONLINE':status==='reconnecting'?'RECONNECTING':status==='connecting'?'CONNECTING':'OFFLINE · SIGN IN'}</button>
        <button aria-label="Settings" onClick={()=>setPanel('settings')}><Settings/></button>
      </header>
      <main>
        <div className="cv-learning">
          <section className="cv-daily">
            <small>{today.entry&&today.entry===due[0]?.entry?'DUE TODAY':'TODAY’S CONCEPT'} · {world.toUpperCase()}</small>
            <h1>{lesson(today,world).title}</h1>
            <p>{lesson(today,world).goal}</p>
            <div className="cv-actions">
              <button onClick={()=>switchTo('study')}>Quick recall</button>
              <button onClick={()=>switchTo('reviews')}>Reviews · {due.length}</button>
            </div>
          </section>
          <div className="mode-switch" role="group" aria-label="Game mode">
            <button onClick={()=>useAdventure.setState({board:true})}><Compass/>STORY ADVENTURE</button>
            <button aria-pressed={mode==='learning'} onClick={()=>setMode('learning')}><BookOpen/>LEARNING WORLD</button>
            <button aria-pressed={mode==='combat'} onClick={()=>setMode('combat')}><Crosshair/>COMBAT OPERATIONS</button>
            <button onClick={()=>useArenaView.setState({lobby:true})}><Hexagon/>ALGOARENA</button>
          </div>
        </div>
        <aside>
          <button aria-label="Explorer profile" className="cv-profile" onClick={()=>online('profile')}>{banner}</button>
          <button className="cv-squad" onClick={()=>switchTo('squad')}>
            <Users/><span><strong>Study squad {party&&party.members.length+'/'+party.capacity}</strong>
            <small>{!connected?(status==='reconnecting'?'Reconnecting…':'Sign in to team up'):goal?.name??'Create or join'}</small></span>
          </button>
          {party&&<div className="cv-peers">{party.members.map(m=><span key={m.id}><strong>{m.username}{m.id===party.leader?' · Host':''}</strong>
            {!connected||!m.online?'Offline':m.ready?'Ready':'Waiting'}</span>)}</div>}
          <button className="cv-pass" onClick={()=>switchTo('pass')}>
            <Award/><span><strong>Mastery Pass</strong><small>{track?'Tier '+track.tier+(track.tiers.some(t=>t.earned&&!t.claimed)?' · Claim':' · Free'):'Free banners'}</small>
              {track&&pass.data&&<progress aria-label="Mastery Pass" max={track.next?.at??Math.max(1,pass.data.count)} value={pass.data.count}/>}</span>
          </button>
        </aside>
      </main>
      <footer>
        <div className="cv-zones" role="group" aria-label="Subject zone">{worlds.map((id,i)=>
          <button key={id} className="world-card" aria-pressed={world===id} onClick={()=>selectWorld(id)}>
            <small>0{i+1} · {id.toUpperCase()}</small><strong>{WORLDS[id].name}</strong>
          </button>)}</div>
        <div className="cv-launch">
          <button className="cv-drop" onClick={()=>squad&&!host||!squad&&mode==='combat'?switchTo('squad'):pick()}>
            <MapPin/>{squad&&!host?'Squad goal':!squad&&mode==='combat'?'Squad drop':'Drop map'}</button>
          <button className="start-button" onClick={launch}>{squad?'MY SQUAD':hasSave?'CONTINUE EXPEDITION':'START GAME'}<ArrowRight/></button>
        </div>
      </footer>
      {!panel&&error&&<div role="alert">{error}</div>}
      <div className="cv-base">
        <button onClick={toggleMute}>{muted?<VolumeX/>:<Volume2/>} Sound {muted?'off':'on'}</button>
        <button onClick={()=>setPanel('help')}><HelpCircle/> How to play</button>
        {squad&&<button disabled={busy||!!member?.ready&&!connected} onClick={()=>solo()}>Play solo</button>}
        {hasSave&&<button onClick={()=>{if(world!=='dbms'||window.confirm('Replace the current mission and inventory save?'))solo(true);}}>
          {world==='dbms'?'Restart solo':'Return to landing zone'}</button>}
      </div>
    </div>
    {panel&&<Dialog key={panel} title={panels[panel]} eyebrow={'CLASSROOM / '+panels[panel].toUpperCase()} wide={panel==='map'} onClose={()=>switchTo()}>
      {panel==='pass'&&<MasteryPass pass={pass}/>}
      {panel==='study'&&<Revision key={world} world={world} places={places} initial={today}/>}
      {panel==='reviews'&&<CardReviews/>}
      {panel==='map'&&<DropPicker key={world+mode} world={world} mode={mode} squad={squad} initial={plan?.landmark??today.id}
        busy={busy||squad&&(!signed||!host)} commit={commit}/>}
      {panel==='squad'&&<section className="cv-sheet">
        <small>{status.toUpperCase()} · {profile?.username??'SOLO'}</small>
        <h2>Study squad</h2>
        {!signed&&<><p>{status==='reconnecting'?'Reconnecting to your squad…':'Sign in to the realtime server for a shared drop. Solo study is available offline.'}</p>
          {profile&&status==='offline'?<button disabled={busy} onClick={()=>void action(()=>realtime.connect(realtime.access))}>Reconnect</button>:
            <button onClick={()=>online('profile')}>Account & connection</button>}</>}
        {signed&&!party&&<>
          <p>Invite up to three classmates. Everyone confirms the same landmark before launch.</p>
          <button className="cv-bright" disabled={busy} onClick={()=>void post('create',{capacity:4,privacy:'private',world})}>Create private squad</button>
          <form className="cv-actions" onSubmit={e=>{e.preventDefault();if(inviteKey(code))void post('enter',{code});}}>
            <label>Squad code<input value={code} autoCapitalize="characters" autoComplete="off" maxLength={8} onChange={e=>type(e.target.value)}/></label>
            <button disabled={busy||!inviteKey(code)}>Join squad</button>
          </form>
          <button onClick={()=>online('squad')}>Friends, invites & public squads</button>
        </>}
        {party&&<>
          {party.members.map(m=><div className="cv-row" key={m.id}>
            <div><strong>{m.username}{m.id===party.leader?' · Host':''}{m.id===profile?.id?' (you)':''}</strong>
              {m.banner&&<small className={'cv-insignia '+banners.find(b=>b.badge===m.banner)?.tone}>{m.banner}</small>}</div>
            <span>{!connected||!m.online?'Offline':m.ready?<><Check size={15}/> Ready</>:'Waiting'}</span>
          </div>)}
          {host&&squad&&party.privacy==='private'&&<div className="cv-actions">
            {invite&&<><code>{invite.code}</code>
              <button onClick={()=>void action(async()=>{
                try{await navigator.clipboard.writeText(invite.code);notify('Code copied.');}
                catch{notify('Copy unavailable. Select the code to copy it manually.');}
              })}><Copy size={16}/> Copy</button></>}
            <button disabled={busy||!signed} onClick={()=>void post('code')}>{invite?'Replace code':'Get invite code'} · 10 min</button>
          </div>}
          {message&&<p role="status">{message}</p>}
          {plan&&goal?<p><strong>{WORLDS[plan.world].name} · {plan.mode} · {goal.name}</strong><br/>Squad goal · {lesson(goal,plan.world).goal}</p>:
            <p>{host?'Select a zone and mode in the classroom, then pick a shared landmark.':'Waiting for the host to select a landmark.'}</p>}
          <div className="cv-actions">
            {host&&squad&&<button disabled={busy||!signed} onClick={pick}>Drop map · {world.toUpperCase()} · {mode}</button>}
            {host&&plan&&<button disabled={busy||!signed} onClick={()=>void post('plan',{clear:true})}>Clear goal</button>}
            {plan&&<button className="cv-bright" disabled={busy||!signed} onClick={()=>void post('ready',{ready:!member?.ready,revision:plan.revision})}>{member?.ready?'Unready':'Ready up'}</button>}
            {host&&squad&&<button className="cv-bright" disabled={busy||!signed||!!reason} onClick={()=>void post('drop',{revision:plan?.revision})}>Start squad drop</button>}
          </div>
          <p role="status">{squad?reason:'This party has one seat. Leave to form a larger squad.'}</p>
          <div className="cv-actions">
            <button onClick={()=>online('friends')}>Friends</button>
            <button disabled={busy||!signed} onClick={()=>void post('leave')}>Leave squad</button>
          </div>
        </>}
      </section>}
      {error&&panel!=='pass'&&<p role="alert">{error}</p>}
    </Dialog>}
  </>;
}
