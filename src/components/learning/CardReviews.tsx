import {optedIn,setPriority} from '../../network/rescue';
import {useEffect,useMemo,useRef,useState} from 'react';
import {curriculum} from '../../game/curriculum';
import {reviewAction,reviewQueue,type Offer} from '../../game/curriculum/retrieval';
import {REVIEW_DAYS} from '../../game/learning/protocol';
import {book,useCards} from './notebook';

type Feedback=NonNullable<ReturnType<typeof reviewAction>['feedback']>;
function When({due}:{due:number}) {
  const date=new Date(due);
  return <time dateTime={date.toISOString()}>{date.toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'})}</time>;
}

export function CardReviews() {
  const [priority,setOpt]=useState(optedIn);
  const {cards,notice}=useCards();
  const [now,tick]=useState(Date.now);
  const [selected,select]=useState<Offer>();
  const [feedback,setFeedback]=useState<Feedback>();
  const [error,setError]=useState('');
  const heading=useRef<HTMLHeadingElement>(null);
  const queue=useMemo(()=>reviewQueue(curriculum,cards),[cards]);
  const ready=queue.filter(x=>x.revision.due<=now);
  const next=queue[ready.length]?.revision.due;
  // One wake-up for the next due boundary, bounded to re-check clock changes.
  useEffect(()=>{
    const refresh=()=>tick(Date.now());
    const timer=setTimeout(refresh,Math.min(60_000,Math.max(1,(next??now+60_000)-Date.now())));
    window.addEventListener('focus',refresh);
    return ()=>{clearTimeout(timer);window.removeEventListener('focus',refresh);};
  },[next,now]);
  useEffect(()=>{heading.current?.focus();},[selected,feedback]);

  function start(value?:Offer) {
    setError('');setFeedback(undefined);select(value);tick(Date.now());
  }
  function respond(action:'hint'|number) {
    if(!selected||feedback)return;
    try {
      const time=Date.now(),attempt=reviewAction(book.current.cards,selected,action,time);
      useCards.setState(book.save(attempt.cards));
      setError('');tick(time);
      if(attempt.feedback)setFeedback(attempt.feedback);
    }catch(e){setError(e instanceof Error?e.message:'Review could not be recorded.');}
  }
  const hinted=selected&&cards.get(selected.entry.node.id)?.review?.pendingHint;
  return <section className="concepts reviews" aria-label="Card reviews">
    <h3 ref={heading} tabIndex={-1}>{selected?selected.entry.node.title:'Recall your landmarks'}</h3>
    <small>On this device · {ready.length} due · {queue.length} collected</small>
    {notice&&<p role="alert">{notice}</p>}
    {error&&<p role="alert">{error}</p>}
    {!selected?<><p>Recall from memory before checking the lesson. Independent answers extend the gap through {REVIEW_DAYS.join(', ')} days. Using a hint or missing a question brings it back in one day.</p>
      {!queue.length?<p>Open Concepts in solo Learning World and collect a card to start a review schedule.</p>:
        <><p role="status">{ready.length?'Choose a landmark to review. Oldest due first.':'All caught up. Your next review is '}{
          !ready.length&&next&&<When due={next}/>}</p>
          <ol className="review-list">{queue.map(x=><li key={x.entry.node.id}>
            <div><strong>{x.entry.node.title}</strong><small>{x.entry.landmark.name} · <When due={x.revision.due}/></small></div>
            {x.revision.due<=now&&<button aria-label={'Review '+x.entry.node.title} onClick={()=>start(x)}>Review now</button>}
          </li>)}</ol></>}
      </>:<section className="concept-check" aria-label="Recall question">
        <span className="concept-label">{selected.entry.landmark.name} · {selected.entry.pack.subject}</span>
        <h4>{selected.question.prompt}</h4>
        {feedback?<><div role="status">
          <strong>{feedback.correct?feedback.review.outcome==='guided'?'Correct with a hint.':'Correct.':'Revisit this.'} {feedback.solution}</strong>
          <p>{feedback.explanation}</p>
          <p>Next review in {feedback.interval} {feedback.interval===1?'day':'days'} · <When due={feedback.review.due}/></p>
        </div>
        {ready.length>0&&<button onClick={()=>start(ready[0])}>Next due card</button>}</>:
        <><div className="concept-options">{selected.question.choices.map((choice,i)=>
          <button key={i} onClick={()=>respond(i)}>{choice}</button>)}</div>
          {hinted?<p role="status">Guided attempt · {selected.question.hint}</p>:
            <button onClick={()=>respond('hint')}>Show hint · review in 1 day</button>}</>}
        <button onClick={()=>start()}>Back to schedule</button>
      </section>}
    {!selected&&<label className="rescue-priority"><input type="checkbox" checked={priority} onChange={e=>{
      if(setPriority(e.target.checked)){setOpt(e.target.checked);setError('');}
      else setError('Allow local storage to change rescue preferences.');
    }}/> Prefer my cards for team rescues. Share up to ten concept IDs in review order with the game server. A completed transfer reschedules a due card as guided practice.</label>}
    <small>Local practice only. Server-validated labs have their own review history and mastery.</small>
  </section>;
}
