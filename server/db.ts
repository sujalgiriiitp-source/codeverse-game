import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {PGlite} from '@electric-sql/pglite';
import pg from 'pg';
export interface SQL {query<T extends Record<string,unknown>=Record<string,unknown>>(text:string,values?:unknown[]):Promise<{rows:T[]}>}
export interface Database extends SQL {transaction<T>(fn:(sql:SQL)=>Promise<T>):Promise<T>;close():Promise<void>}
export async function openDatabase(url?:string,dataDir?:string):Promise<Database>{
 if(process.env.NODE_ENV==='production'&&!url)throw Error('Production requires DATABASE_URL for PostgreSQL.');
 const migration=await readFile(resolve('server/migrations/001_init.sql'),'utf8');
 if(url){const pool=new pg.Pool({connectionString:url,max:8});await pool.query(migration);
  return {query:async(text,values)=>pool.query(text,values),transaction:async fn=>{const client=await pool.connect();try{await client.query('BEGIN');const result=await fn(client);await client.query('COMMIT');return result;}catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}},close:()=>pool.end()};}
 const db=new PGlite(dataDir??resolve('.codeverse-data'));await db.waitReady;await db.exec(migration);
 return {query:(text,values)=>db.query(text,values),transaction:fn=>db.transaction(tx=>fn(tx as SQL)),close:()=>db.close()};
}
export class DomainError extends Error {constructor(public status:number,message:string){super(message);}}
export function requireCondition(condition:unknown,message:string,status=400):asserts condition {if(!condition)throw new DomainError(status,message);}
export const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
