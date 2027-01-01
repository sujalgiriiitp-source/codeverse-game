import {useEffect,useState} from 'react';
import type {WorldId} from '../../game/universe/worlds';

// Keep course data out of the initial game bundle. A chunk load failure
// should leave the rest of the learning dialog usable.
export function ConceptGuide({world,reviews}:{world:WorldId;reviews:boolean}) {
  const [page,setPage]=useState<typeof import('./Concepts')|null>();
  const [attempt,retry]=useState(0);
  useEffect(()=>{
    let active=true;
    import('./Concepts').then(module=>{if(active)setPage(module);},()=>{if(active)setPage(null);});
    return ()=>{active=false;};
  },[attempt]);
  if(page===undefined)return <p role="status">Loading concepts…</p>;
  if(!page)return <div role="alert">The concept guide could not load. <button onClick={()=>{setPage(undefined);retry(attempt+1);}}>Retry</button></div>;
  if(reviews)return <page.CardReviews/>;
  return <page.default world={world}/>;
}
