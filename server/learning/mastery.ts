import type {Mastery} from '../../src/game/learning/protocol';
export const REVIEW_DAYS=[1,3,7,14,30];
export function masteryView(row:Record<string,unknown>|undefined,concept:string,now:number):Mastery{
 const n=(key:string)=>Number(row?.[key]??0),variants=(row?.variants??[]) as number[],days=(row?.review_days??[]) as string[],due=row?.due?new Date(String(row.due)).toISOString():null;
 const state=!row?'Not Started':n('successes')===0?'Exploring':due&&Date.parse(due)<=now?'Needs Review':n('independent')>=3&&variants.length>=3&&days.length>=2?'Mastered':n('independent')>=2&&variants.length>=2?'Competent':'Practicing';
 return {concept,encounters:n('encounters'),successes:n('successes'),mistakes:n('mistakes'),hints:n('hints'),independent:n('independent'),variants:variants.length,reviewDays:days.length,interval:n('interval_days'),firstEncounter:row?.first_encounter?new Date(String(row.first_encounter)).toISOString():null,lastReview:row?.last_review?new Date(String(row.last_review)).toISOString():null,due,state};
}
export function reviewAfter(row:Record<string,unknown>,variant:number,independent:boolean,now:number,intervals=REVIEW_DAYS){
 const day=new Date(now).toISOString().slice(0,10),variants=[...new Set([...(row.variants as number[]),...(independent?[variant]:[])])],days=[...new Set([...(row.review_days as string[]),...(independent?[day]:[])])];
 const interval=independent?intervals[Math.min(Math.max(0,days.length-1),intervals.length-1)]:intervals[0];
 return {variants,days,interval,due:new Date(now+interval*86400000).toISOString()};
}
