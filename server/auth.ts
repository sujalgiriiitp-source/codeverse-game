import {createHash,randomBytes,randomUUID,scrypt,timingSafeEqual} from 'node:crypto';
import type {SQL,Database} from './db';
import {DomainError,requireCondition} from './db';
export type Avatar='explorer'|'jade'|'violet';
export interface Profile {id:string;username:string;avatar:Avatar;xp:number;level:number;allowRequests:boolean;showOnline:boolean}
export const digest=(v:string)=>createHash('sha256').update(v).digest('hex');
export function previewKeyMatches(value:unknown,expectedHash:string){
 if(typeof value!=='string'||!value.length||value.length>256||!/^([a-f0-9]{64})$/i.test(expectedHash))return false;
 return timingSafeEqual(Buffer.from(digest(value),'hex'),Buffer.from(expectedHash,'hex'));
}
const token=()=>randomBytes(32).toString('base64url');
function derive(password:string,salt:string){return new Promise<Buffer>((resolve,reject)=>scrypt(password,salt,64,{N:32768,r:8,p:1,maxmem:64*1024*1024},(error,key)=>error?reject(error):resolve(key)));}
export async function passwordHash(password:string){const salt=randomBytes(16).toString('hex'),key=await derive(password,salt);return `scrypt$32768$${salt}$${key.toString('hex')}`;}
export async function passwordMatches(password:string,hash:string){const [kind,cost,salt,value]=hash.split('$');if(kind!=='scrypt'||cost!=='32768'||!salt||!value)return false;const key=await derive(password,salt),stored=Buffer.from(value,'hex');return stored.length===key.length&&timingSafeEqual(stored,key);}
export async function profile(db:SQL,id:string):Promise<Profile>{const row=(await db.query(`SELECT u.id,u.username,p.avatar,p.xp,p.allow_requests,p.show_online FROM users u JOIN player_profiles p ON p.user_id=u.id WHERE u.id=$1`,[id])).rows[0];if(!row)throw new DomainError(404,'Player not found.');return {id:String(row.id),username:String(row.username),avatar:row.avatar as Avatar,xp:Number(row.xp),level:1+Math.floor(Number(row.xp)/1000),allowRequests:!!row.allow_requests,showOnline:!!row.show_online};}
export interface Identity {userId:string;sessionId:string}
export async function authenticate(db:SQL,access:string):Promise<Identity>{requireCondition(access.length===43,'Sign in required.',401);const s=(await db.query('SELECT id,user_id FROM sessions WHERE access_hash=$1 AND access_expires>now() AND refresh_expires>now()',[digest(access)])).rows[0];requireCondition(s,'Session expired. Sign in again.',401);return {userId:String(s.user_id),sessionId:String(s.id)};}
export async function newSession(db:SQL,userId:string){const access=token(),refresh=token(),id=randomUUID();await db.query(`INSERT INTO sessions(id,user_id,access_hash,refresh_hash,access_expires,refresh_expires) VALUES($1,$2,$3,$4,now()+interval '1 hour',now()+interval '7 days')`,[id,userId,digest(access),digest(refresh)]);return {access,refresh,profile:await profile(db,userId)};}
export async function register(db:Database,username:unknown,password:unknown){
 requireCondition(typeof username==='string'&&/^[A-Za-z][A-Za-z0-9_]{2,19}$/.test(username),'Use a 3–20 character username, starting with a letter.');
 requireCondition(typeof password==='string'&&password.length>=12&&password.length<=128,'Use a password between 12 and 128 characters.');
 const hash=await passwordHash(password),id=randomUUID();try{return await db.transaction(async tx=>{await tx.query('INSERT INTO users(id,username,username_key,password_hash) VALUES($1,$2,$3,$4)',[id,username,username.toLowerCase(),hash]);await tx.query('INSERT INTO player_profiles(user_id) VALUES($1)',[id]);await tx.query('INSERT INTO player_inventory(user_id) VALUES($1)',[id]);return newSession(tx,id);});}catch(e){if((e as {code?:string}).code==='23505')throw new DomainError(409,'Username unavailable.');throw e;}
}
export async function login(db:Database,username:unknown,password:unknown){requireCondition(typeof username==='string'&&typeof password==='string'&&password.length<=128,'Invalid credentials.',401);const row=(await db.query('SELECT id,password_hash FROM users WHERE username_key=$1',[username.toLowerCase()])).rows[0];
 // Do comparable KDF work for an unknown account as well.
 const stored=row?String(row.password_hash):`scrypt$32768$${'0'.repeat(32)}$${'0'.repeat(128)}`;
 requireCondition(await passwordMatches(password,stored)&&row,'Invalid credentials.',401);return newSession(db,String(row.id));}
export async function refreshSession(db:Database,refresh:string){requireCondition(refresh.length===43,'Sign in required.',401);return db.transaction(async tx=>{const row=(await tx.query('SELECT id,user_id FROM sessions WHERE refresh_hash=$1 AND refresh_expires>now() FOR UPDATE',[digest(refresh)])).rows[0];requireCondition(row,'Session expired.',401);const access=token(),replacement=token();await tx.query(`UPDATE sessions SET access_hash=$1,refresh_hash=$2,access_expires=now()+interval '1 hour' WHERE id=$3`,[digest(access),digest(replacement),row.id]);return {access,refresh:replacement,profile:await profile(tx,String(row.user_id))};});}
export class Limiter {
 private entries=new Map<string,{start:number;count:number}>();
 take(key:string,max:number,windowMs=60000,now=Date.now()){let e=this.entries.get(key);if(!e||now-e.start>=windowMs){e={start:now,count:0};this.entries.set(key,e);}if(++e.count>max)throw new DomainError(429,'Too many actions. Please wait.');if(this.entries.size>10000)for(const [k,v] of this.entries)if(now-v.start>60000)this.entries.delete(k);}
}
