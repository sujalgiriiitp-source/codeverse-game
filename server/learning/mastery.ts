import {scheduleReview} from '../../src/game/learning/review';
import {REVIEW_DAYS,type Mastery} from '../../src/game/learning/protocol';
export {REVIEW_DAYS};
export function earnedMastery(row:Record<string,unknown>|undefined) {
 return !!row && Number(row.independent)>=3 && Array.isArray(row.variants) && row.variants.length>=3 &&
   Array.isArray(row.review_days) && row.review_days.length>=2;
}
export function masteryView(row:Record<string,unknown>|undefined,concept:string,now:number):Mastery{
 const n=(key:string)=>Number(row?.[key]??0),variants=(row?.variants??[]) as number[],days=(row?.review_days??[]) as string[],due=row?.due?new Date(String(row.due)).toISOString():null;
 const state=!row?'Not Started':n('successes')===0?'Exploring':due&&Date.parse(due)<=now?'Needs Review':earnedMastery(row)?'Mastered':n('independent')>=2&&variants.length>=2?'Competent':'Practicing';
 return {concept,encounters:n('encounters'),successes:n('successes'),mistakes:n('mistakes'),hints:n('hints'),independent:n('independent'),variants:variants.length,reviewDays:days.length,interval:n('interval_days'),firstEncounter:row?.first_encounter?new Date(String(row.first_encounter)).toISOString():null,lastReview:row?.last_review?new Date(String(row.last_review)).toISOString():null,due,state};
}
export function reviewAfter(row:Record<string,unknown>,variant:number,independent:boolean,now:number,intervals:readonly number[]=REVIEW_DAYS){
 const day=new Date(now).toISOString().slice(0,10),variants=[...new Set([...(row.variants as number[]),...(independent?[variant]:[])])],days=[...new Set([...(row.review_days as string[]),...(independent?[day]:[])])];
 const {interval,due}=scheduleReview(now,independent?days.length-1:0,intervals);
 return {variants,days,interval,due:new Date(due).toISOString()};
}
