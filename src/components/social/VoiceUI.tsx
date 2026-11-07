import {useEffect,useRef,useState,useSyncExternalStore} from 'react';
import {privateRoomVoice} from '../../game/nexus';
import {roomVoice} from '../../network/voice-client';
import {useMultiplayer} from '../../network/state';

export const useRoomVoice=()=>useSyncExternalStore(roomVoice.subscribe,roomVoice.snapshot);

export function VoiceAudio(){
  const {participants}=useRoomVoice();
  return <div aria-hidden="true" className="voice-audio">
    {participants.filter(peer=>peer.stream).map(peer=><PeerAudio key={peer.id} stream={peer.stream!} muted={peer.muted} volume={peer.volume}/>)}
  </div>;
}
function PeerAudio({stream,muted,volume}:{stream:MediaStream;muted:boolean;volume:number}){
  const ref=useRef<HTMLAudioElement>(null);
  useEffect(()=>{
    const audio=ref.current;
    if(!audio)return;
    audio.srcObject=stream;
    void audio.play().catch(()=>{});
    return()=>{audio.srcObject=null;};
  },[stream]);
  useEffect(()=>{if(ref.current)ref.current.volume=volume;},[volume]);
  return <audio ref={ref} autoPlay muted={muted}/>;
}

function Speaking({stream,muted}:{stream?:MediaStream;muted:boolean}){
  const [talking,setTalking]=useState(false);
  useEffect(()=>{
    const context=roomVoice.audioContext();
    if(!context||!stream||muted)return;
    const source=context.createMediaStreamSource(stream),meter=context.createAnalyser();
    meter.fftSize=256;
    source.connect(meter);
    const samples=new Float32Array(meter.fftSize);
    const timer=setInterval(()=>{
      meter.getFloatTimeDomainData(samples);
      setTalking(samples.some(value=>Math.abs(value)>.045));
    },180);
    return()=>{clearInterval(timer);source.disconnect();meter.disconnect();};
  },[stream,muted]);
  return talking&&!muted?<span className="voice-speaking">Speaking</span>:null;
}

export function VoicePanel(){
  const room=useMultiplayer(state=>state.room),roster=useMultiplayer(state=>state.snapshot?.players),voice=useRoomVoice();
  const [devices,setDevices]=useState<MediaDeviceInfo[]>([]),[device,setDevice]=useState(''),[deviceMessage,setDeviceMessage]=useState('');
  const [speaker,setSpeaker]=useState('');
  async function listDevices(){
    try{setDevices(await navigator.mediaDevices.enumerateDevices());setDeviceMessage('');}
    catch{setDeviceMessage('This browser could not list audio devices.');}
  }
  async function enableSpeakers(id=speaker){
    const outputs=[...document.querySelectorAll<HTMLAudioElement>('.voice-audio audio')];
    const results=await Promise.allSettled(outputs.map(async audio=>{
      const sink=(audio as HTMLAudioElement&{setSinkId?:(id:string)=>Promise<void>}).setSinkId;
      if(sink)await sink.call(audio,id);
      await audio.play();
    }));
    setDeviceMessage(results.some(result=>result.status==='rejected')?'Audio playback is restricted by this browser or output device.':'');
  }
  const supportsOutput=typeof HTMLMediaElement!=='undefined'&&'setSinkId' in HTMLMediaElement.prototype;
  if(!privateRoomVoice(room))return <p>Group voice is available in private learning and cooperative rooms. Use text chat and quick commands in the Nexus and competitions.</p>;
  return <section className="voice-panel" aria-label="Private group voice">
    <p>Voice is off until you join. Your browser will ask to use your microphone. Audio travels directly to eligible group members and can reveal connection information to those peers. CodeVerse does not record or transcribe it.</p>
    {voice.status==='off'?<div className="online-actions">
      <button className="primary-button" onClick={()=>void roomVoice.join(device)}>Join voice · enable microphone</button>
      <button onClick={()=>void listDevices()}>List audio devices</button>
    </div>:<div className="online-actions">
      <button onClick={()=>roomVoice.leave()}>Leave voice</button>
      {voice.status==='joined'&&<button aria-pressed={voice.micMuted} onClick={()=>roomVoice.muteMicrophone(!voice.micMuted)}>
        {voice.micMuted?'Unmute microphone':'Mute microphone'}
      </button>}
      {voice.participants.length>0&&<button onClick={()=>void enableSpeakers()}>Enable speakers</button>}
    </div>}
    {voice.status==='off'&&devices.some(d=>d.kind==='audioinput')&&<label>Microphone
      <select value={device} onChange={event=>setDevice(event.target.value)}>
        <option value="">Browser default</option>{devices.filter(d=>d.kind==='audioinput'&&d.deviceId).map((d,i)=>
          <option key={d.deviceId} value={d.deviceId}>{d.label||`Microphone ${i+1}`}</option>)}
      </select>
    </label>}
    {supportsOutput&&voice.status==='joined'&&<><button onClick={()=>void listDevices()}>List audio outputs</button>
      {devices.some(d=>d.kind==='audiooutput'&&d.deviceId)&&<label>Speaker output
        <select value={speaker} onChange={event=>{setSpeaker(event.target.value);void enableSpeakers(event.target.value);}}>
          <option value="">Browser default</option>{devices.filter(d=>d.kind==='audiooutput'&&d.deviceId).map((d,i)=>
            <option key={d.deviceId} value={d.deviceId}>{d.label||`Speaker ${i+1}`}</option>)}
        </select>
      </label>}</>}
    <p role="status">{voice.status==='requesting'?'Waiting for microphone permission…':voice.status==='joining'?'Joining voice…':voice.status==='joined'?'Voice joined. Other teammates must opt in.':'Voice off.'}</p>
    {voice.message&&<p role="alert">{voice.message}</p>}{deviceMessage&&<p role="alert">{deviceMessage}</p>}
    {voice.participants.map(peer=><article key={peer.id} className="online-row">
      <span><strong>{roster?.find(player=>player.id===peer.id)?.username??'Teammate'}</strong>
        <small>{peer.state==='failed'?'Direct audio failed. Leave and rejoin to retry.':peer.state}</small>
        <Speaking stream={peer.stream} muted={peer.muted}/></span>
      <button aria-pressed={peer.muted} onClick={()=>roomVoice.participantAudio(peer.id,{muted:!peer.muted})}>
        {peer.muted?'Unmute teammate':'Mute teammate'}
      </button>
      <label>Volume<input type="range" min="0" max="1" step=".05" value={peer.volume}
        onChange={event=>roomVoice.participantAudio(peer.id,{volume:Number(event.target.value)})}/></label>
    </article>)}
  </section>;
}
