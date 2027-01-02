import type {ArenaChallenge} from '../game/arena/protocol';
import {create} from 'zustand';
import {realtime,type LinkStatus} from './client';
import {initialRealtimeEndpoint} from './endpoint';
import type {ChatEntry,PartyInfo,Ping,PublicProfile,RoomInfo,RoomSnapshot} from './protocol';
import type {PuzzleState} from '../game/universe/puzzles';
import type {WorldId} from '../game/universe/worlds';
export type OnlineTab='profile'|'friends'|'squad'|'community'|'rooms'|'chat'|'mission'|'practice'|'nexus'|'study'|'voice';
export interface PlayerProfile extends PublicProfile {allowRequests:boolean;showOnline:boolean}
export interface Bootstrap {profile:PlayerProfile;learning:{topic:string;state:PuzzleState|{correct:boolean};completed:boolean}[];history:{reward_key:string;xp:number;detail:Record<string,unknown>}[];achievements:{badge:string}[]}
interface MPState {
 panel:OnlineTab|null;endpoint:string;status:LinkStatus;profile:PlayerProfile|null;error:string;notice:string;party:PartyInfo|null;
 room:RoomInfo|null;snapshot:RoomSnapshot|null;revision:number;socialRevision:number;chat:ChatEntry[];pings:Ping[];muted:string[];rooms:RoomInfo[];
 arenaCatalog:ArenaChallenge[];bootstrap:Bootstrap|null;codeResult:{output:string;correct:boolean;explanation:string}|null;
 studyWorld:WorldId|null;
 open:(panel:OnlineTab|null)=>void;setEndpoint:(endpoint:string)=>void;setError:(text:string)=>void;
 refreshSocial:()=>Promise<void>;refreshRooms:()=>Promise<void>;signIn:(username:string,password:string,signup:boolean)=>Promise<void>;logout:()=>Promise<void>;request:<T=unknown>(path:string,payload?:unknown,method?:string)=>Promise<T>;
}
function savedEndpoint(){try{return typeof localStorage!=='undefined'?localStorage.getItem('codeverse-realtime-origin')??'':'';}catch{return '';}}
let socialEpoch=0;
const configured=(import.meta as ImportMeta&{env?:Record<string,string|boolean>}).env?.VITE_REALTIME_URL;
export const useMultiplayer=create<MPState>((set,get)=>({panel:null,endpoint:initialRealtimeEndpoint(configured,savedEndpoint()),status:'offline',profile:null,error:'',notice:'',party:null,room:null,snapshot:null,revision:0,socialRevision:0,chat:[],pings:[],muted:[],rooms:[],arenaCatalog:[],bootstrap:null,codeResult:null,studyWorld:null,
 open:panel=>set({panel,error:''}),setError:error=>set({error}),setEndpoint:endpoint=>{realtime.setEndpoint(endpoint);set({endpoint:realtime.endpoint});try{localStorage.setItem('codeverse-realtime-origin',realtime.endpoint);}catch{}},
 request:async<T,>(path:string,payload?:unknown,method?:string)=>{try{return await realtime.api<T>(path,payload,method);}catch(e){set({error:e instanceof Error?e.message:'Request failed.'});throw e;}},
 refreshSocial:async()=>{const id=get().profile?.id,epoch=++socialEpoch;if(!id)return;const result=await get().request<{party:PartyInfo|null}>('/api/party');if(epoch===socialEpoch&&get().profile?.id===id)set({party:result.party});},
 refreshRooms:async()=>{if(!get().profile)return;set({rooms:await get().request<RoomInfo[]>('/api/rooms')});},
 signIn:async(username,password,signup)=>{const current=get();if(!realtime.endpoint){if(!current.endpoint)throw Error('Set the backend address. The public Phase 3 game is offline until a backend is connected.');realtime.setEndpoint(current.endpoint);}const result=await current.request<{access:string;profile:PlayerProfile}>(signup?'/api/register':'/api/login',{username,password});set({profile:result.profile,error:''});await realtime.connect(result.access);},
 logout:async()=>{try{await get().request('/api/logout',{});}finally{realtime.disconnect();set({profile:null,party:null,room:null,snapshot:null,chat:[],bootstrap:null});}},
}));
realtime.on((type,payload)=>{const s=useMultiplayer.getState();
 if(type==='arenaCatalog')useMultiplayer.setState({arenaCatalog:payload as ArenaChallenge[]});
 if(type==='status')useMultiplayer.setState({status:payload as LinkStatus,...(payload==='signed-out'?{profile:null,bootstrap:null,party:null}:{})});
 if(type==='error')useMultiplayer.setState({error:(payload as {message:string}).message});
 if(type==='notice')useMultiplayer.setState({notice:String(payload)});
 if(type==='bootstrap'){const b=payload as Bootstrap;useMultiplayer.setState({profile:b.profile,bootstrap:b});}
 if(type==='roomJoined')useMultiplayer.setState({room:payload as RoomInfo,panel:null,chat:[],codeResult:null});
 if(type==='leftRoom')useMultiplayer.setState({room:null,snapshot:null,panel:null});
 if(type==='snapshot')useMultiplayer.setState({room:(payload as RoomSnapshot).room,snapshot:payload as RoomSnapshot,revision:s.revision+1});
 if(type==='socialChanged'){useMultiplayer.setState({socialRevision:s.socialRevision+1});void s.refreshSocial().catch(()=>{});}
 if(type==='chat'){const message=payload as ChatEntry;if(!s.muted.includes(message.userId))useMultiplayer.setState({chat:[...s.chat,message].slice(-100)});}
 if(type==='chatHistory')useMultiplayer.setState({chat:(payload as ChatEntry[]).filter(m=>!s.muted.includes(m.userId)).slice(-100)});
 if(type==='teamPing')useMultiplayer.setState({pings:[...s.pings.filter(p=>p.until>Date.now()),payload as Ping]});
 if(type==='codeResult')useMultiplayer.setState({codeResult:payload as MPState['codeResult']});
 if(type==='missionComplete')useMultiplayer.setState({notice:'Database Restoration complete. Server-validated team rewards earned.'});
});
