export const RESCUE_SECONDS=45;
export type RescueRole='teach'|'apply';
export interface RescueView {
  id:string;
  role:RescueRole;
  phase:RescueRole|'done';
  expires:number;
  concept:string;
  title:string;
  landmark:string;
  partner:string;
  prompt?:string;
  choices?:readonly string[];
  rule?:string;
  feedback?:string;
  bonus:number;
  // Only the learner's completed transfer can count as a guided local review.
  reviewed?:boolean;
}
