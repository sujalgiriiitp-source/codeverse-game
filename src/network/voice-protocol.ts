export interface VoiceMember {id:string;session:string}
export interface VoiceRoster {room:string;session:string;request:string;members:VoiceMember[]}
export type VoiceSignal =
  | {kind:'offer'|'answer';sdp:string}
  | {kind:'ice';candidate:string;sdpMid:string|null;sdpMLineIndex:number|null;usernameFragment?:string};
export interface VoiceMessage {room:string;session:string;from:VoiceMember;signal:VoiceSignal}
