import type {LabAttempt} from '../learning/protocol';
import type {V3} from '../world';
export type EventStatus='DRAFT'|'REGISTRATION_OPEN'|'REGISTRATION_CLOSED'|'WAITING_LOBBY'|'READY_CHECK'|'LIVE'|'COMPLETED'|'RESULTS_FINALIZED'|'CANCELLED';
export type EventFormat='practice'|'private'|'scheduled'|'ranked';
export type ChampionshipMode='coding'|'algoarena';
export type ChampionshipSubject='mixed'|'dbms'|'dsa'|'os';
export interface ChampionshipMember {id:string;username:string;avatar:string}
export interface ChampionshipTeam {id:string;captain:string;name:string;members:ChampionshipMember[];seed:number}
export interface MatchStanding {team:string;name:string;progress:number;total:number;incorrect:number;placement?:number}
export interface ChampionshipMatchView {id:string;room:string;round:number;teams:string[];status:'waiting'|'live'|'complete'|'void';winner?:string;standings:MatchStanding[]}
export interface ChampionshipEvent {
 id:string;organizer:string;title:string;format:EventFormat;mode:ChampionshipMode;subject:ChampionshipSubject;teamSize:number;maxTeams:number;
 startsAt:string|null;registrationClosesAt:string;windowMinutes:number;status:EventStatus;season:string;createdAt:string;
 teams:ChampionshipTeam[];matches:ChampionshipMatchView[];inviteCode?:string;myTeam?:string;champion?:string;reason?:string;
 leaderboard:{team:string;name:string;placement:number;solved:number;incorrect:number;ratingDelta:number}[];
}
export interface ChampionshipSnapshot {
 event:string;title:string;match:string;team:string;status:'waiting'|'live'|'complete'|'void';mode:ChampionshipMode;round:number;
 stage:number;stages:number;routeOpen:boolean;position:V3;attempt?:LabAttempt;ownComplete:boolean;standings:MatchStanding[];winner?:string;deadline:string|null;
}
export interface ChampionshipHub {events:ChampionshipEvent[];canOrganize:boolean;season:{id:string;name:string;startsAt:string;endsAt:string;staging:true};ratings:{mode:string;rating:number;division:string}[]}
export const CHAMPIONSHIP_TERMINALS:V3[]=[[-5,0,17],[0,0,7],[5,0,17]];
export const CHAMPIONSHIP_POOLS:Record<ChampionshipSubject,string[]>={mixed:['flow-sum','sql-join','cpu-scheduling'],dbms:['sql-select','sql-join','sql-group'],dsa:['flow-search','binary-search','graph-bfs'],os:['cpu-scheduling','page-replacement','cpu-scheduling']};
export const CHAMPIONSHIP_RULES='Opposing teams receive equivalent datasets and must complete every member’s own task at three physical terminals. The first team to finish all validated tasks advances. Server acceptance order decides near-simultaneous finishes; client clocks do not. One global event window applies, with no question countdown. At the deadline, a leading validated objective count wins; equal progress voids the event without a fabricated champion. Private/practice events do not change ratings. Unrestricted Python/JavaScript and live solution hints are unavailable.';
export const SURVIVAL_CHAMPIONSHIP_RULES='AlgoArena championships use the existing server-authoritative survival rules: fresh gear, real loot, validated combat, team revival and the Knowledge Storm. The last surviving team advances; a draw voids the event. Learning objective claims grant the existing tactical abilities but do not replace survival placement. Existing account XP gives no combat advantage. Championship bonus XP requires your own accepted learning action. The global event window and scheduled ready check apply. Private/practice events do not change ratings; there is no question countdown.';
