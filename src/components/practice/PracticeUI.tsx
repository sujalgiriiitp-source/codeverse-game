import {useEffect, useState, type FormEvent} from 'react';
import {Dialog} from '../Dialog';
import {useGame} from '../../game/store';
import {input} from '../../game/input';
import {adventureMission} from '../../game/adventure/catalog';
import {WORLDS} from '../../game/universe/worlds';
import {useAdventure} from '../../network/adventure-state';
import {useMultiplayer} from '../../network/state';
import {realtime} from '../../network/client';
import {
  BRIDGE, PLATFORMS, TOPICS, practiceRoute, problemFromUrl, problemLabel, suggestedTopic,
  type PracticeRecord, type PracticeSummary, type PracticeTopic,
} from '../../game/practice/protocol';

const web = BRIDGE+'/web/';
const errorMessage = (error: unknown) => error instanceof Error ? error.message : 'Practice bridge unavailable.';
const topicOptions = Object.entries(TOPICS);
const competing = (mode: string | undefined) => mode === 'arena' || mode === 'championship';

function TopicSelect({value, onChange, label = 'Topic'}: {value: string; onChange: (value: string) => void; label?: string}) {
  return <label>{label}<select value={value} onChange={event=>onChange(event.target.value)}>
    <option value="">Unmapped</option>
    {topicOptions.map(([id,topic])=><option key={id} value={id}>{topic.label}</option>)}
  </select></label>;
}

function openMission(topic: PracticeTopic, close: () => void) {
  const game = useGame.getState();
  if (game.screen !== 'lobby' || realtime.room) return;
  const route = TOPICS[topic];
  close();
  input.reset();
  game.selectWorld(route.world);
  const mission = adventureMission(route.mission);
  if (mission) {
    useAdventure.setState({board:true,terminal:false,preferredMission:mission.id});
  } else {
    game.startWorld(false,'learning');
    game.notify('Nex · Follow the learning beacon for '+route.name+'.');
  }
}

function MissionButton({topic, close}: {topic: PracticeTopic; close: () => void}) {
  const lobby = useGame(state=>state.screen==='lobby');
  const inRoom = useMultiplayer(state=>!!state.room);
  const route = TOPICS[topic];
  return <div className="practice-mission">
    <span>{WORLDS[route.world].name} · {route.name}</span>
    <button type="button" disabled={!lobby||inRoom} onClick={()=>openMission(topic,close)}>
      {adventureMission(route.mission)?'Open mission board':'Enter learning world'}
    </button>
    {(!lobby||inRoom)&&<small>Return to the lobby to switch learning worlds.</small>}
  </div>;
}

export function ExternalPractice({initialTopic, close}: {initialTopic?: PracticeTopic; close: () => void}) {
  const mode = useMultiplayer(state=>state.room?.mode);
  const [summary,setSummary] = useState<PracticeSummary|null>(null);
  const [url,setUrl] = useState('');
  const [topic,setTopic] = useState<string>(initialTopic??'');
  const [difficulty,setDifficulty] = useState('');
  const [outcome,setOutcome] = useState('practiced');
  const [consent,setConsent] = useState(false);
  const [visible,setVisible] = useState(20);
  const [busy,setBusy] = useState(false);
  const [message,setMessage] = useState('');
  const [error,setError] = useState('');
  const problem = problemFromUrl(url);

  useEffect(()=>{
    if (competing(mode)) return;
    let active = true;
    void realtime.api<PracticeSummary>(web+'summary').then(value=>{if(active)setSummary(value);})
      .catch(err=>{if(active)setError(errorMessage(err));});
    return ()=>{active=false;};
  },[mode]);

  async function refresh() { setSummary(await realtime.api<PracticeSummary>(web+'summary')); }
  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    setMessage('');
    try { await action(); }
    catch (error) { setError(errorMessage(error)); }
    finally { setBusy(false); }
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!problem || !consent) return;
    void run(async()=>{
      const result = await realtime.api<{record:PracticeRecord;duplicate:boolean}>(web+'record',{
        url:problem.url, topic:topic||null, difficulty:difficulty||null, outcome, consent:true,
      });
      setConsent(false);
      setMessage(result.duplicate?'This problem is already in your history.':'Saved as user-reported practice. 0 XP.');
      await refresh();
    });
  }

  if (competing(mode)) return <section className="external-practice"><h3>External Practice</h3><p>Open this section from the lobby after the competition.</p></section>;
  const counts = new Map<PracticeTopic,number>();
  for (const record of summary?.records??[]) if(record.topic) counts.set(record.topic,(counts.get(record.topic)??0)+1);

  return <section className="external-practice" aria-label="External Practice">
    <h3>External Practice</h3>
    <p>Save ordinary LeetCode or CodeChef practice on desktop or mobile. Each record is user-reported and earns zero XP.</p>
    {initialTopic&&<MissionButton topic={initialTopic} close={close}/>}
    <form onSubmit={save} className="practice-fields">
      <label>Problem URL<input type="url" value={url} maxLength={2048} placeholder="https://leetcode.com/problems/binary-search/"
        onChange={event=>{
          const value=event.target.value;
          const detected=problemFromUrl(value);
          setUrl(value);
          setTopic(detected?suggestedTopic(detected)??'':'');
          setConsent(false);
        }} required/></label>
      {url&&<small>{problem?PLATFORMS[problem.platform]+' · '+problemLabel(problem):'Use an ordinary practice problem URL.'}</small>}
      <TopicSelect value={topic} onChange={setTopic}/>
      <label>Difficulty<select value={difficulty} onChange={event=>setDifficulty(event.target.value)}>
        <option value="">Unknown</option><option>easy</option><option>medium</option><option>hard</option>
      </select></label>
      <label>Outcome<select value={outcome} onChange={event=>setOutcome(event.target.value)}>
        <option value="practiced">Practiced</option><option value="review">Mark for review</option>
      </select></label>
      <label className="checkbox-label"><input type="checkbox" checked={consent} onChange={event=>setConsent(event.target.checked)} required/>
        Save this ordinary practice URL and my selections to my CodeVerse account.
      </label>
      <button type="submit" disabled={busy||!problem||!consent}>Record practice</button>
    </form>
    {error&&<p role="alert" className="online-error">{error}</p>}
    {message&&<p role="status">{message}</p>}
    <button type="button" disabled={busy} onClick={()=>void run(refresh)}>Refresh practice</button>
    {summary&&<>
      <p>{summary.records.length} user-reported records · {summary.extensionCount} active extension sessions.</p>
      <p>Platforms in history · {[...new Set(summary.records.map(record=>PLATFORMS[record.platform]))].join(', ')||'None yet'}</p>
      <button type="button" disabled={busy} onClick={()=>void run(async()=>{
        await realtime.api(web+'disconnect',{});
        setMessage('Extension sessions revoked. Practice history retained.');
        await refresh();
      })}>Disconnect all extensions</button>
      <h4>Nex review suggestions</h4>
      {summary.recommendations.length===0&&<p>Review suggestions use due game labs or at least two distinct problems you marked for review.</p>}
      {summary.recommendations.map(item=><article key={item.topic}><p>{item.reason}</p><MissionButton topic={item.topic} close={close}/></article>)}
      {summary.mastery.length>0&&<><h4>Validated CodeVerse mastery</h4>{summary.mastery.map((row,index)=>
        <p key={row.topic+index}>{TOPICS[row.topic].label} · {row.successes} validated lab successes</p>)}</>}
      <h4>Practice history</h4>
      <p>{[...counts].map(([id,count])=>TOPICS[id].label+' '+count).join(' · ')}</p>
      {summary.records.slice(0,visible).map(record=><article className="practice-record" key={record.id}>
        <strong>{problemLabel(record)}</strong>
        <small>{PLATFORMS[record.platform]} · user-reported · {record.source} · {record.difficulty??'difficulty unknown'} · {new Date(record.recordedAt).toLocaleDateString()}</small>
        <small>{record.outcome==='review'?'Marked for review':'Practiced'}</small>
        <TopicSelect value={record.topic??''} label="Correct topic" onChange={value=>void run(async()=>{
          await realtime.api(web+'topic',{id:record.id,topic:value||null},'PATCH');
          await refresh();
        })}/>
        {record.topic&&<MissionButton topic={record.topic} close={close}/>}
        <button type="button" disabled={busy} onClick={()=>void run(async()=>{
          await realtime.api(web+'delete',{id:record.id});
          setMessage('Practice record deleted.');
          await refresh();
        })}>Delete practice record</button>
      </article>)}
      {visible<summary.records.length&&<button type="button" onClick={()=>setVisible(n=>n+20)}>Show more records</button>}
    </>}
  </section>;
}

export function PracticeEntry() {
  const [returnToBridge,setReturnToBridge] = useState(false);
  const lobby = useGame(state=>state.screen==='lobby');
  const inRoom = useMultiplayer(state=>!!state.room);
  const [route,setRoute] = useState(()=>practiceRoute(window.location.search));
  const [code,setCode] = useState('');
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const profile = useMultiplayer(state=>state.profile);
  const panel = useMultiplayer(state=>state.panel);
  const open = useMultiplayer(state=>state.open);
  useEffect(()=>{
    if (!route) return;
    const url = new URL(window.location.href);
    for (const key of ['practice','bridge','challenge','extension']) url.searchParams.delete(key);
    window.history.replaceState(null,'',url);
  },[route]);
  useEffect(()=>{setCode('');},[profile?.id]);
  useEffect(()=>{
    if (route && profile && returnToBridge && panel==='profile') {
      setReturnToBridge(false);
      open(null);
    }
  },[route,profile,returnToBridge,panel,open]);
  if (!route || panel || !lobby || inRoom) return null;
  const close = ()=>{setRoute(null);setCode('');input.reset();};
  async function issue() {
    if(route?.kind!=='pair') return;
    setBusy(true);
    setCode('');
    setError('');
    const account = realtime.access;
    try {
      const result = await realtime.api<{code:string}>(web+'pair',{challenge:route.challenge,extensionOrigin:route.extensionOrigin});
      if (account===realtime.access) setCode(result.code);
    } catch(error) { setError(errorMessage(error)); }
    finally {setBusy(false);}
  }
  return <Dialog title={route.kind==='pair'?'Connect Practice Bridge':'Continue in CodeVerse'} onClose={close} wide>
    <div className="multiplayer-panel practice-entry">
      {!profile?<><h2>Sign in to CodeVerse</h2><p>Your practice and pairing belong to your CodeVerse account.</p><button onClick={()=>{setReturnToBridge(true);open('profile');}}>Open sign-in</button></>:
      route.kind==='pair'?<>
        <h2>Connect Practice Bridge</h2><p>Pair as <strong>{profile.username}</strong>. Compare this fingerprint with the one shown in the CodeVerse extension before approving.</p>
        <p><code>{route.challenge.slice(0,12)}</code></p>
        <p>The extension can read your external practice and relevant lab progress, and save user-reported practice. The session lasts up to 12 hours.</p>
        <button disabled={busy} onClick={()=>void issue()}>{code?'Generate a new code':'Approve and generate code'}</button>
        {code&&<label>One-time pairing code · expires in 5 minutes<input value={code} readOnly onFocus={event=>event.target.select()}/></label>}
        {error&&<p role="alert">{error}</p>}
      </>:<ExternalPractice key={profile.id} initialTopic={route.topic??undefined} close={close}/>}
    </div>
  </Dialog>;
}
