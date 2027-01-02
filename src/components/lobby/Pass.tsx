import {useEffect,useState} from 'react';
import {Award,Check,Lock} from 'lucide-react';
import {useMultiplayer} from '../../network/state';
import {useGame} from '../../game/store';
import {useCards} from '../learning/notebook';
import {claimLocal, devicePass, localCount, track, type Progress} from '../../game/lobby/pass';

export function usePass() {
  const id=useMultiplayer(s=>s.profile?.id);
  const status=useMultiplayer(s=>s.status);
  const bootstrap=useMultiplayer(s=>s.bootstrap);
  const request=useMultiplayer(s=>s.request);
  const ledger=useGame(s=>s.universe.ledger);
  const cards=useCards(s=>s.cards.size);
  const [saved,setSaved]=useState<{id?:string;data:Progress}>();
  const [error,fail]=useState('');
  const [busy,setBusy]=useState(false);
  const [retry,refresh]=useState(0);
  const count=localCount(ledger,cards);
  const account=id!==undefined;
  useEffect(()=>{
    let active=true;
    fail('');
    function read(){
      try{setSaved({data:devicePass(localStorage,count)});}
      catch{fail('Device storage is unavailable. Enable it to use the pass.');}
    }
    if(account){
      if(status==='connected')void request<Progress>('/api/mastery-pass')
        .then(data=>{if(active)setSaved({id,data});})
        .catch(()=>{if(active)fail('Could not load account mastery. Retry when connected.');});
    }else{
      read();window.addEventListener('storage',read);
    }
    return ()=>{active=false;window.removeEventListener('storage',read);};
  },[id,status,account,count,bootstrap,request,retry]);

  const data=saved?.id===id?saved?.data:undefined;
  async function claim(badge:string){
    if(busy || !data)return;
    setBusy(true);fail('');
    try{
      const result=account ? await request<Progress>('/api/mastery-pass',{badge}) : claimLocal(localStorage,count,badge);
      if(useMultiplayer.getState().profile?.id===id)setSaved({id,data:result});
    }catch(e){
      fail(e instanceof Error?e.message:'Claim failed. Refresh to check your pass.');
    }finally{setBusy(false);}
  }
  return {data,progress:data&&track(data),busy,error,account,claim,refresh,offline:account&&status!=='connected'};
}

export function MasteryPass({pass}:{pass:ReturnType<typeof usePass>}) {
  const {progress,data,busy,claim,account,error,offline}=pass;
  return <section className="cv-sheet">
    <small>FREE · COSMETICS ONLY</small><h2>Mastery Pass</h2>
    <p>{account?'Account · Each distinct server-verified lesson or lab counts once.':
      'This device only · Each distinct solo lesson and collected concept card counts once. Local claims stay on this device.'}
      {' '}Your highest claimed banner is worn automatically in the classroom.</p>
    {offline&&<p role="status">Offline · Reconnect to claim account banners.</p>}
    {error&&<p role="alert">{error} <button onClick={()=>pass.refresh(v=>v+1)}>Refresh</button></p>}
    {progress && data ? <>
      <strong role="status">Tier {progress.tier} · {data.count} milestones · {progress.next?
        progress.remaining+' to '+progress.next.badge:'All tiers earned'}</strong>
      <progress aria-label="Milestones towards next banner" max={progress.next?.at??Math.max(1,data.count)} value={data.count}/>
      {progress.tiers.map((tier,i)=><article key={tier.badge} className={'cv-banner '+tier.tone}>
        <Award/><span><small>0{i+1} · {tier.at} {tier.at===1?'milestone':'milestones'}</small><strong>{tier.badge}</strong></span>
        {tier.claimed?<b><Check size={15}/>{tier===progress.worn?'Worn':'Claimed'}</b>:
          tier.earned?<button className="cv-bright" disabled={busy||offline} aria-label={'Claim '+tier.badge}
            onClick={()=>void claim(tier.badge)}>Claim</button>:<b><Lock size={15}/>Locked</b>}
      </article>)}
    </>:!error&&!offline&&<p>Loading mastery…</p>}
  </section>;
}
