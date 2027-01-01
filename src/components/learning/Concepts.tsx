import {useState} from 'react';
import {curriculum} from '../../game/curriculum';
import {checkAnswer,type Entry} from '../../game/curriculum/schema';
import {WORLDS,type WorldId} from '../../game/universe/worlds';
import {useField} from './field';
import {LandmarkCard,Shelf} from './FieldCards';
import './concepts.css';
export {CardReviews} from './CardReviews';

export function Practice({entry}:{entry:Entry}) {
  const {node}=entry;
  const [index,setIndex]=useState(0);
  const [choice,setChoice]=useState<number>();
  const [hint,setHint]=useState(false);
  const item=node.items[index];
  const result=choice===undefined?null:checkAnswer(node,item.id,choice);
  return <section className="concept-check" aria-label="Practice question">
    <span className="concept-label">Practice · {index+1} / {node.items.length}</span>
    <h4>{item.prompt}</h4>
    <div className="concept-options">
      {item.choices.map((text,i)=><button key={i} disabled={!!result} aria-pressed={choice===i}
        onClick={()=>setChoice(i)}>{text}</button>)}
    </div>
    <div role="status">{result?<p><strong>{result.correct?'Correct.':'Revisit this.'} {result.solution}</strong> {result.explanation}</p>:
      hint?<p>{item.hint}</p>:null}</div>
    {result?<button onClick={()=>{setIndex((index+1)%node.items.length);setChoice(undefined);setHint(false);}}>
      {index===node.items.length-1?'Practise again':'Next question'}</button>:
      <button aria-expanded={hint} onClick={()=>setHint(!hint)}>{hint?'Hide hint':'Show hint'}</button>}
  </section>;
}

export default function Concepts({world}:{world:WorldId}) {
  const [selected,select]=useState(()=>{
    const target=useField.getState().target;
    return target?.pack.world===world?target:curriculum.ordered.find(e=>e.pack.world===world)??curriculum.ordered[0];
  });
  const {node,pack}=selected;
  return <section className="concepts" aria-label="Concept guide">
    <div className="concept-picker">
      <label>Subject and concept
        <select value={node.id} onChange={e=>select(curriculum.get(e.target.value)!)}>
          {curriculum.packs.map(p=><optgroup label={p.subject} key={p.id}>
            {curriculum.ordered.filter(e=>e.pack===p).map(e=><option key={e.node.id} value={e.node.id}>{e.node.title}</option>)}
          </optgroup>)}
        </select>
      </label>
      <small>{pack.subject} · {pack.concepts.length} concepts</small>
    </div>
    <Shelf select={select}/>
    <Lesson key={node.id} selected={selected} select={select}/>
  </section>;
}

function Lesson({selected,select}:{selected:Entry;select:(entry:Entry)=>void}) {
  const [testing,onTest]=useState(false);
  const {node,landmark,pack}=selected;
  return <article>
      <span className="concept-label">{WORLDS[pack.world as WorldId]?.name??pack.world} / {landmark.name} · {node.difficulty}</span>
      <h3>{node.title}</h3>
      <LandmarkCard entry={selected} testing={testing} onTest={onTest}/>
      {!testing&&<><ul>{node.objectives.map(text=><li key={text}>{text}</li>)}</ul>
      {node.prerequisites.length>0&&<div className="concept-links">Review first
        {node.prerequisites.map(id=><button key={id} onClick={()=>select(curriculum.get(id)!)}>{curriculum.get(id)!.node.title}</button>)}
      </div>}
      <p>{node.lesson}</p>
      <div className="concept-example"><strong>Worked example</strong><p>{node.example}</p></div>
      <p><strong>Watch for this</strong> {node.misconception}</p>
      <Practice entry={selected}/>
      <small>Self-checks are for practice. Only verified labs contribute to account mastery.</small></>}
    </article>;
}
