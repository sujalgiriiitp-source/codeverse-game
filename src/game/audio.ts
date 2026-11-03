let context:AudioContext|null=null;
export function playTone(kind:'pickup'|'success'|'click',muted:boolean){
  if(muted)return;
  try{
    context??=new AudioContext();void context.resume();
    const now=context.currentTime;
    const frequencies=kind==='success'?[392,494,587,784]:kind==='pickup'?[660,990]:[330];
    frequencies.forEach((freq,i)=>{
      const oscillator=context!.createOscillator(),gain=context!.createGain();
      oscillator.type='sine';oscillator.frequency.value=freq;
      gain.gain.setValueAtTime(0,now+i*.09);gain.gain.linearRampToValueAtTime(.07,now+i*.09+.01);gain.gain.exponentialRampToValueAtTime(.001,now+i*.09+.21);
      oscillator.connect(gain);gain.connect(context!.destination);oscillator.start(now+i*.09);oscillator.stop(now+i*.09+.22);
    });
  }catch{/* Audio is optional; movement and learning remain available. */}
}
