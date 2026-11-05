import {create} from 'zustand';
import type {LabAttempt,LabFeedback,LearningSummary} from '../game/learning/protocol';
import {realtime} from './client';
interface LearningState {open:boolean;attempt:LabAttempt|null;summary:LearningSummary|null;feedback:LabFeedback|null;hints:{level:number;text:string}[];busy:boolean;error:string;message:string}
export const useLearning=create<LearningState>(()=>({open:false,attempt:null,summary:null,feedback:null,hints:[],busy:false,error:'',message:''}));
let generation=0;
export async function learningAction(path:string,payload?:Record<string,unknown>){
 if(useLearning.getState().busy)return;const room=realtime.room?.id,token=realtime.access,stamp=++generation;useLearning.setState({busy:true,error:''});
 try{const result=await realtime.api<any>(path,payload);if(stamp!==generation||room!==realtime.room?.id||token!==realtime.access)return;
  if(path==='/api/learning')useLearning.setState({summary:result});
  else if(path.endsWith('/start'))useLearning.setState({attempt:result,feedback:null,hints:[],message:''});
  else if(path.endsWith('/hint'))useLearning.setState(s=>({attempt:result.attempt,hints:[...s.hints,{level:result.level,text:result.text}]}));
  else if(path.endsWith('/step'))useLearning.setState({attempt:result.attempt,message:result.message});
  else if(path.endsWith('/run')||path.endsWith('/submit'))useLearning.setState({feedback:result,attempt:result.attempt});
  else useLearning.setState({summary:result});
  if(payload&&!path.endsWith('/run')){const summary=await realtime.api<LearningSummary>('/api/learning');if(stamp===generation&&room===realtime.room?.id&&token===realtime.access)useLearning.setState({summary});}
 }catch(e){if(stamp===generation)useLearning.setState({error:e instanceof Error?e.message:'Learning service unavailable.'});}finally{if(stamp===generation)useLearning.setState({busy:false});}
}
export function labStep(operation:string){const s=useLearning.getState();if(s.attempt&&!s.attempt.submitted)void learningAction('/api/learning/step',{attempt:s.attempt.id,operation});}
realtime.on((type)=>{if(type==='roomJoined'||type==='leftRoom'||type==='status'&&!realtime.access){generation++;useLearning.setState({attempt:null,feedback:null,hints:[],message:'',open:false,summary:null,busy:false});}if(type==='learningChanged'&&useLearning.getState().open&&!useLearning.getState().busy)void learningAction('/api/learning');});
