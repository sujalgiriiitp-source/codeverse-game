import {create} from 'zustand';
import {guidedRescue,reviewQueue} from '../../game/curriculum/retrieval';
import {curriculum} from '../../game/curriculum';
import {openNotebook} from '../../game/curriculum/cards';

export const book=openNotebook(curriculum,()=>localStorage);
export const useCards=create(()=>book.current);

export async function rescueTopics() {
  return reviewQueue(curriculum,book.current.cards).slice(0,10).map(x=>x.entry.node.id);
}
export async function recordTransfer(id:string) {
  const entry=curriculum.get(id);
  if(!entry)return;
  const cards=guidedRescue(book.current.cards,entry,Date.now());
  if(cards!==book.current.cards)useCards.setState(book.save(cards));
}
