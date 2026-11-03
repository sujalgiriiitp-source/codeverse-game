let context:AudioContext|null=null;
export function playTone(kind:'pickup'|'success'|'click'|'blaster'|'plasma'|'logic'|'emp'|'hurt'|'knock',muted:boolean){
  if(muted)return;
  try{
    context??=new AudioContext();void context.resume();
    const now=context.currentTime;
    const frequencies=kind==='success'?[392,494,587,784]:kind==='pickup'?[660,990]:kind==='blaster'?[520]:kind==='plasma'?[280]:kind==='logic'?[180,360]:kind==='emp'?[65,130,260]:kind==='hurt'?[90]:kind==='knock'?[160,100,60]:[330];
    frequencies.forEach((freq,i)=>{
      const oscillator=context!.createOscillator(),gain=context!.createGain();
      oscillator.type=kind==='blaster'||kind==='plasma'?'triangle':'sine';oscillator.frequency.setValueAtTime(freq,now+i*.09);if(kind==='blaster'||kind==='plasma')oscillator.frequency.exponentialRampToValueAtTime(70,now+i*.09+.15);
      gain.gain.setValueAtTime(0,now+i*.09);gain.gain.linearRampToValueAtTime(.07,now+i*.09+.01);gain.gain.exponentialRampToValueAtTime(.001,now+i*.09+.21);
      oscillator.connect(gain);gain.connect(context!.destination);oscillator.start(now+i*.09);oscillator.stop(now+i*.09+.22);
    });
  }catch{/* Audio is optional; movement and learning remain available. */}
}
