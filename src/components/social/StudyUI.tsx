import {useEffect,useState} from 'react';
import {NEXUS_NAME,nexusPortal,nexusRoom,privateRoomVoice} from '../../game/nexus';
import {SITES,WORLDS,type WorldId} from '../../game/universe/worlds';
import {useGame} from '../../game/store';
import {distanceXZ} from '../../game/world';
import {realtime} from '../../network/client';
import {useLearning} from '../../network/learning-state';
import {useMultiplayer} from '../../network/state';
import type {PublicProfile} from '../../network/protocol';

const subjects:Record<WorldId,string>={dbms:'DBMS · Databases',dsa:'DSA · Algorithms',os:'OS · Operating Systems'};
const worlds=Object.keys(subjects) as WorldId[];
const topicsFor=(world:WorldId)=>world==='dbms'
  ? ['general','sql','primary','join','index','normalization']
  : ['general',...SITES.filter(site=>site.world===world).map(site=>site.id)];
const topicName=(topic:string)=>SITES.find(site=>site.id===topic)?.name??topic.toUpperCase();
interface Invite {id:string;room:string;world:WorldId;topic:string;expiresAt:number}

export function NexusPrompt(){
  const snapshot=useMultiplayer(state=>state.snapshot);
  const position=useGame(state=>state.position);
  const portal=nexusPortal(position);
  const nearby=snapshot?.players.find(player=>player.id!==realtime.userId&&player.connected&&distanceXZ(position,player.body.position)<3);
  if(!portal&&!nearby)return null;
  return <button className="interact-prompt" onClick={()=>useGame.getState().interact()}>
    <kbd>E</kbd><span>{portal?portal.label:`Meet ${nearby?.username}`}</span>
  </button>;
}

export function NexusPanel(){
  const state=useMultiplayer(),position=useGame(game=>game.position),[busy,setBusy]=useState(false);
  const players=state.snapshot?.players.filter(p=>p.id!==state.profile?.id&&p.connected)??[];
  async function run(action:()=>Promise<unknown>){
    setBusy(true);state.setError('');
    try{await action();}catch(error){state.setError(error instanceof Error?error.message:'Nexus action failed.');}
    finally{setBusy(false);}
  }
  return <section aria-label={NEXUS_NAME}>
    <p>Meet authenticated explorers in a shared 3D campus. Walk to the DBMS, DSA or OS portal to find a study room.</p>
    {!nexusRoom(state.room)?<button className="primary-button" disabled={busy||state.status!=='connected'||!!state.room}
      onClick={()=>void run(()=>state.request('/api/social/nexus',{}))}>Enter Nexus Social Hub</button>:<>
      <h3>{players.length+1} connected {players.length===0?'explorer':'explorers'}</h3>
      {players.map(p=><article className="online-row" key={p.id}>
        <span><strong>{p.username}</strong><small>{Math.round(distanceXZ(position,p.body.position))} m away</small></span>
        <button disabled={busy||distanceXZ(position,p.body.position)>=3}
          onClick={()=>void run(async()=>{await state.request('/api/friends/request',{target:p.id});useMultiplayer.setState({notice:'Friend request sent.'});})}>Send friend request</button>
      </article>)}
      <div className="online-actions">
        <button onClick={()=>realtime.send('emote',{emote:'wave'})}>Wave</button>
        <button onClick={()=>realtime.send('emote',{emote:'celebrate'})}>Celebrate</button>
        <button onClick={()=>state.open('chat')}>Hub chat</button>
        <button onClick={()=>void run(()=>realtime.leave())}>Leave Nexus</button>
      </div>
    </>}
  </section>;
}

export function StudyPanel(){
  const state=useMultiplayer(),gameWorld=useGame(game=>game.world);
  const [world,setWorld]=useState(state.studyWorld??gameWorld),[topic,setTopic]=useState('general');
  const [name,setName]=useState('Study Together'),[privacy,setPrivacy]=useState<'public'|'private'|'friends'|'squad'>('private');
  const [capacity,setCapacity]=useState(4),[busy,setBusy]=useState(false),[code,setCode]=useState('');
  const [invites,setInvites]=useState<Invite[]>([]),[friends,setFriends]=useState<PublicProfile[]>([]);
  const isStudy=state.room?.activity==='study',inHub=nexusRoom(state.room),canEnter=state.status==='connected'&&(!state.room||inHub);
  const isHost=isStudy&&state.room?.owner===state.profile?.id;
  useEffect(()=>{
    let alive=true;
    void Promise.all([
      state.refreshRooms(),
      state.request<Invite[]>('/api/social/study/invites'),
      isHost?state.request<{friends:PublicProfile[]}>('/api/friends'):Promise.resolve({friends:[]}),
    ]).then(([,inbox,contacts])=>{if(alive){setInvites(inbox);setFriends(contacts.friends);}}).catch(()=>{});
    return()=>{alive=false;};
  },[state.profile?.id,state.socialRevision,isHost]);
  async function run(action:()=>Promise<unknown>){
    setBusy(true);state.setError('');
    try{await action();}catch(error){
      useMultiplayer.getState().open('study');
      state.setError(error instanceof Error?error.message:'Study request failed.');
    }finally{setBusy(false);}
  }
  async function enter(action:()=>Promise<unknown>){
    if(inHub)await realtime.leave();
    await action();
  }
  function labs(){state.open(null);useLearning.setState({open:true});}
  return <section aria-label="Study Together rooms">
    {isStudy?<><h3>{state.room?.name}</h3><p>{WORLDS[state.room!.world].name} · {topicName(state.room!.topic)} · {state.room?.privacy}</p>
      {isHost&&state.room?.inviteCode&&<p>Invite code <code>{state.room.inviteCode}</code></p>}
      <div className="online-roster">{state.snapshot?.players.map(player=><article key={player.id}>
        <strong>{player.username}</strong><small>{player.connected?(player.ready?'Ready':'Not ready'):'Reconnecting'}</small>
      </article>)}</div>
      <p>Nex suggests a lab expedition. Each teammate solves an assigned task at a physical beacon. Validated contributions unlock the shared result.</p>
      <div className="online-actions">
        <button onClick={()=>realtime.send('ready',{ready:!state.snapshot?.self.ready})}>{state.snapshot?.self.ready?'Not ready':'Mark ready'}</button>
        <button className="primary-button" onClick={labs}>Open Nex labs</button>
        <button onClick={()=>state.open('practice')}>Coding workspace</button>
        <button onClick={()=>state.open('chat')}>Study chat</button>
        {privateRoomVoice(state.room)&&<button onClick={()=>state.open('voice')}>Group voice</button>}
        <button disabled={busy} onClick={()=>void run(()=>realtime.leave())}>Leave study room</button>
      </div>
      {isHost&&<><h4>Invite accepted friends</h4>{friends.length===0&&<p>Add friends from your profile or the Nexus.</p>}
        {friends.map(friend=><article className="online-row" key={friend.id}><strong>{friend.username}</strong>
          <button disabled={busy||state.snapshot?.players.some(player=>player.id===friend.id)} onClick={()=>void run(async()=>{
            await state.request('/api/social/study/invite',{target:friend.id});
            useMultiplayer.setState({notice:'Study invitation sent. It expires in five minutes.'});
          })}>Invite to study</button>
        </article>)}</>}
    </>:<>
      <p>Choose a subject and meet in its existing learning world. {inHub?'Entering a study room leaves the Nexus instance.':''}</p>
      {state.room&&!inHub&&<p>Leave your current activity before entering a study room.</p>}
      {invites.length>0&&<h3>Friend invitations</h3>}
      {invites.map(invite=><article key={invite.id} className="online-row"><span><strong>{invite.room}</strong><small>{subjects[invite.world]} · {topicName(invite.topic)}</small></span>
        <button disabled={busy||!canEnter} onClick={()=>void run(()=>enter(()=>state.request('/api/social/study/accept',{id:invite.id})))}>Accept study invite</button>
      </article>)}
      <div className="community-worlds">{worlds.map(id=><button key={id} aria-pressed={id===world} className={id===world?'selected':''}
        onClick={()=>{setWorld(id);setTopic('general');}}>{subjects[id]}</button>)}</div>
      <form onSubmit={event=>{event.preventDefault();void run(()=>enter(()=>state.request('/api/social/study',{name,world,topic,privacy,capacity})));}}>
        <div className="online-form-grid">
          <label>Topic<select value={topic} onChange={event=>setTopic(event.target.value)}>{topicsFor(world).map(t=><option key={t} value={t}>{topicName(t)}</option>)}</select></label>
          <label>Session title<input value={name} required minLength={3} maxLength={40} onChange={event=>setName(event.target.value)}/></label>
          <label>Room access<select value={privacy} onChange={event=>setPrivacy(event.target.value as typeof privacy)}>
            <option value="private">Invite only</option><option value="public">Discoverable</option><option value="friends">Friends only</option><option value="squad">Squad only</option>
          </select></label>
          <label>Capacity<select value={capacity} onChange={event=>setCapacity(Number(event.target.value))}>
            {['Solo','Duo','Trio','Squad'].map((label,index)=><option key={label} value={index+1}>{label} · {index+1}</option>)}
          </select></label>
        </div>
        <button className="primary-button" disabled={busy||!canEnter}>Create &amp; enter study room</button>
      </form>
      <form className="inline-form" onSubmit={event=>{event.preventDefault();void run(()=>enter(()=>state.request('/api/rooms/code',{code})));}}>
        <label>Study invite code<input value={code} onChange={event=>setCode(event.target.value)} required maxLength={12}/></label>
        <button disabled={busy||!canEnter}>Join by code</button>
      </form>
      <h3>Discover {subjects[world]} study rooms</h3>
      <button disabled={busy} onClick={()=>void run(state.refreshRooms)}>Refresh study rooms</button>
      {state.rooms.filter(room=>room.activity==='study'&&room.world===world&&(topic==='general'||room.topic===topic)).map(room=><article key={room.id} className="online-row">
        <span><strong>{room.name}</strong><small>{topicName(room.topic)} · {room.count}/{room.capacity} seats · {room.privacy}</small></span>
        <button disabled={busy||!canEnter||room.count>=room.capacity} onClick={()=>void run(()=>enter(()=>state.request('/api/rooms/join',{id:room.id})))}>Enter study room</button>
      </article>)}
    </>}
  </section>;
}
