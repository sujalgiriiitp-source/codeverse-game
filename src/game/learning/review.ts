import {REVIEW_DAYS} from './protocol';

/** All intervals are elapsed 24-hour days. Each caller supplies its evidence
 * policy and clock. Only the server can schedule verified account reviews. */
export function scheduleReview(now:number,step:number,intervals:readonly number[]=REVIEW_DAYS) {
  const interval=intervals[Math.min(Math.max(0,step),intervals.length-1)];
  const due=now+interval*86_400_000;
  if(!Number.isSafeInteger(now)||!Number.isSafeInteger(interval)||interval<1||
     !Number.isSafeInteger(due)||Math.abs(due)>8.64e15)throw new Error('Invalid review time or interval.');
  return {interval,due};
}
