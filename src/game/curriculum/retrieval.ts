import {scheduleReview} from '../learning/review';
import {checkAnswer,type Entry,type compileCurriculum} from './schema';
import type {Card,Cards} from './cards';

export interface Revision {
  readonly at:number;
  readonly item:string;
  readonly step:number;
  readonly due:number;
  readonly outcome:'collected'|'independent'|'guided'|'missed'|'rescue';
  // A hint for the pending question survives closing the dialog or reloading.
  readonly pendingHint:boolean;
}

export function initialRevision(entry:Entry,card:Card):Revision {
  return {at:card.at,item:card.item,step:0,due:scheduleReview(card.at,0,entry.intervals).due,
    outcome:'collected',pendingHint:false};
}

export function restoreRevision(entry:Entry,card:Card,value:unknown):Revision|undefined {
  if(!value||typeof value!=='object')return;
  const {at,item,step,due,outcome,pendingHint}=value as Revision;
  if(!Number.isInteger(step)||step<0||step>=entry.intervals.length||typeof pendingHint!=='boolean'||
     !Number.isSafeInteger(at)||!entry.node.items.some(q=>q.id===item))return;
  if(outcome==='collected') {
    if(at!==card.at||item!==card.item||step!==0)return;
  } else {
    if(at<initialRevision(entry,card).due)return;
    if(outcome==='independent') {
      if(step===0)return;
    }else if((outcome!=='guided'&&outcome!=='missed'&&outcome!=='rescue')||step!==0)return;
  }
  if(!Number.isSafeInteger(due)||due>8.64e15||at>=due)return;
  try {
    if(due!==scheduleReview(at,step,entry.intervals).due)return;
  }catch{return;}
  return {at,item,step,due,outcome,pendingHint};
}

export function offer(entry:Entry,card:Card) {
  if(card.id!==entry.node.id||card.landmark!==entry.node.landmark||card.version!==entry.pack.version)
    throw new Error('This card needs a new landmark visit.');
  const revision=card.review??initialRevision(entry,card);
  const items=entry.node.items,index=items.findIndex(q=>q.id===revision.item);
  if(index<0)throw new Error('This question has changed.');
  return {entry,revision,question:items[(index+1)%items.length]};
}
export type Offer=ReturnType<typeof offer>;

export function reviewQueue(catalog:ReturnType<typeof compileCurriculum>,cards:Cards) {
  const queue:Offer[]=[];
  for(const card of cards.values()) {
    const entry=catalog.get(card.id);
    if(entry)queue.push(offer(entry,card));
  }
  return queue.sort((a,b)=>a.revision.due-b.revision.due||a.entry.node.id.localeCompare(b.entry.node.id,'en'));
}

export function reviewAction(cards:Cards,shown:Offer,action:'hint'|number,now:number) {
  const {entry}=shown,id=entry.node.id,card=cards.get(id);
  if(!card)throw new Error('Collect this card first.');
  const {revision,question}=offer(entry,card);
  if(shown.revision.due!==revision.due||shown.question.id!==question.id)
    throw new Error('This review has already changed. Open the current schedule.');
  if(!Number.isSafeInteger(now)||now<revision.due)throw new Error('This card is not due yet. Check the device clock.');
  const replace=(review:Revision)=>new Map(cards).set(id,{...card,review});
  if(action==='hint')return {cards:replace({...revision,pendingHint:true}),feedback:null};
  const result=checkAnswer(entry.node,question.id,action);
  const outcome=!result.correct?'missed':revision.pendingHint?'guided':'independent';
  const step=outcome==='independent'?Math.min(revision.step+1,entry.intervals.length-1):0;
  const {due,interval}=scheduleReview(now,step,entry.intervals);
  const review:Revision={at:now,item:question.id,step,due,outcome,pendingHint:false};
  return {cards:replace(review),feedback:{...result,interval,review}};
}

// A transfer question is distinct from every local item. Only an already-due
// card moves. Never mint a card or advance an independent interval here.
export function guidedRescue(cards:Cards,entry:Entry,now:number):Cards {
  const card=cards.get(entry.node.id);
  if(!card)return cards;
  const {revision,question}=offer(entry,card);
  if(!Number.isSafeInteger(now)||now<revision.due)return cards;
  const due=scheduleReview(now,0,entry.intervals).due;
  const review:Revision={at:now,item:revision.pendingHint?question.id:revision.item,step:0,
    due,outcome:'rescue',pendingHint:false};
  return new Map(cards).set(card.id,{...card,review});
}
