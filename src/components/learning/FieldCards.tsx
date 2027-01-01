import {useState} from 'react';
import {book,useCards} from './notebook';
import {offer} from '../../game/curriculum/retrieval';
import {curriculum} from '../../game/curriculum';
import {collect,missing} from '../../game/curriculum/cards';
import {canVisit,inField} from '../../game/curriculum/visit';
import type {Entry} from '../../game/curriculum/schema';
import {useGame} from '../../game/store';
import {useLearning} from '../../network/learning-state';
import {useMultiplayer} from '../../network/state';
import {useField} from './field';


export function Shelf({select}:{select:(e:Entry)=>void}) {
  const {cards,notice}=useCards();
  return <>
    {notice&&<p role="alert">{notice}</p>}
    <details className="card-shelf">
      <summary>Concept cards · {cards.size} / {curriculum.ordered.length} on this device</summary>
      <small>Find a landmark in solo Learning World and solve its question. Cards stay in this browser across expeditions.</small>
      <div className="concept-links">{curriculum.ordered.filter(e=>cards.has(e.node.id)).map(e=>
        <button key={e.node.id} onClick={()=>select(e)}>{e.landmark.name} · {e.node.title}</button>)}</div>
    </details>
  </>;
}

export function LandmarkCard({entry,testing,onTest}:{entry:Entry;testing:boolean;onTest:(active:boolean)=>void}) {
  const game=useGame(),online=useMultiplayer(s=>!!s.room),target=useField(s=>s.target);
  const {cards}=useCards();
  const [error,setError]=useState('');
  const [index,setIndex]=useState(1);
  const [feedback,setFeedback]=useState('');
  const {node,landmark}=entry,item=node.items[index];
  const card=cards.get(node.id),required=missing(entry,cards);
  const here=canVisit(game,online,entry);
  function answer(choice:number) {
    try {
      const attempt=collect(book.current.cards,entry,useGame.getState(),!!useMultiplayer.getState().room,item.id,choice,Date.now());
      setError('');
      setFeedback(attempt.result.explanation);
      if(!attempt.result.correct)return;
      useCards.setState(book.save(attempt.cards));
      if(useField.getState().target===entry)useField.setState({target:null});
      onTest(false);
    }catch(e){setError(e instanceof Error?e.message:'Could not record the visit.');}
  }
  if(card)return <section className="field-card earned" role="status">
    <span className="concept-label">Card collected · {new Date(card.at).toLocaleDateString()}</span>
    <h4>{landmark.name}</h4>
    {feedback&&<p>Correct. {feedback}</p>}
    <strong>Memory cue</strong> {node.objectives[0]}
    <small>Review cards · {new Date(offer(entry,card).revision.due).toLocaleString()}</small>
  </section>;
  if(required.length)return <p>Collect first · {required.map(id=>curriculum.get(id)!.node.title).join(' · ')}</p>;
  if(!inField(game,online,entry))return <p>Enter solo Learning World in this zone to collect the {landmark.name} card.</p>;
  return <section className="field-card" aria-label="Landmark challenge">
    <span className="concept-label">{here?'At the landmark':'Field visit'} · {landmark.name}</span>
    {error&&<p role="alert">{error}</p>}
    {testing?<><h4>{item.prompt}</h4>
      {feedback?<><p role="status">Try another example. {feedback}</p>
        <button onClick={()=>{setIndex((index+1)%node.items.length);setFeedback('');}}>Try another</button></>:
        <div className="concept-options">{item.choices.map((text,i)=>
          <button key={i} onClick={()=>answer(i)}>{text}</button>)}</div>}
      <button onClick={()=>{setFeedback('');onTest(false);}}>Back to lesson</button>
    </>:<>
      <p>{here?'Recall the idea to collect this card.':'Walk into the cyan ring, then select Study here. Follow city missions to open locked gates.'}</p>
      {here&&<button onClick={()=>onTest(true)}>Lock in this landmark</button>}
      {target===entry?<button onClick={()=>useField.setState({target:null})}>Stop tracking</button>:
        !here&&<button onClick={()=>{useField.setState({target:entry});useLearning.setState({open:false});}}>Track landmark</button>}
    </>}
  </section>;
}
