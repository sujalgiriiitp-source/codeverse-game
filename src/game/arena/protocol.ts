import type {ArenaLoot} from './map';
export type ArenaPhase='waiting'|'countdown'|'landing'|'active'|'final'|'complete'|'cancelled';
export type ArenaDuration='quick'|'standard'|'championship';
export const ARENA_DURATIONS:Record<ArenaDuration,number>={quick:600,standard:1080,championship:1800};
export interface ArenaSettings {partySize:1|2|3|4;duration:ArenaDuration;topic:'all'|'dbms'|'dsa'|'os';difficulty:'beginner'|'intermediate';startsAt:number;autoStart:boolean}
export interface ArenaScore {id:string;username:string;team:string;status:'alive'|'knocked'|'dead'|'left';kills:number;correct:number;objectives:number;placement:number|null;xp:number;survivalSeconds:number;concepts:string[]}
export interface ArenaChallenge {id:string;title:string;topic:string;description:string;language:string;hint:string}
export interface ArenaSnapshot {phase:ArenaPhase;settings:ArenaSettings;countdown:number;elapsed:number;duration:number;storm:{x:number;z:number;radius:number;nextRadius:number;damage:number;phase:number};teamsRemaining:number;playersRemaining:number;winner:string|null;reason:string;leaderboard:ArenaScore[];loot:ArenaLoot[];claims:Record<string,string>;challengeIds:string[];spectating:string|null}
