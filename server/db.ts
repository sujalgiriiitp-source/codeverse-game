import {seedAccountSnapshot} from './account-seed';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {PGlite} from '@electric-sql/pglite';
import pg from 'pg';
import {PHASE9_SCHEMA,isGuardedStagingSchema,prepareStagingSchema} from './phase9-schema';
export interface SQL {query<T extends Record<string,unknown>=Record<string,unknown>>(text:string,values?:unknown[]):Promise<{rows:T[]}>}
export interface Database extends SQL {transaction<T>(fn:(sql:SQL)=>Promise<T>):Promise<T>;close():Promise<void>}
export async function openDatabase(url?:string,dataDir?:string,options:{schema?:string;seedAccountSchema?:string}={}):Promise<Database>{
 if(process.env.NODE_ENV==='production'&&!url)throw Error('Production requires DATABASE_URL for PostgreSQL.');
 const migration=await readFile(resolve('server/migrations/001_init.sql'),'utf8'),arenaMigration=await readFile(resolve('server/migrations/002_algoarena.sql'),'utf8'),learningMigration=await readFile(resolve('server/migrations/003_learning_engine.sql'),'utf8'),adventureMigration=await readFile(resolve('server/migrations/004_adventure.sql'),'utf8'),championshipMigration=await readFile(resolve('server/migrations/005_championships.sql'),'utf8'),bridgeMigration=await readFile(resolve('server/migrations/006_browser_bridge.sql'),'utf8');
 const {schema,seedAccountSchema}=options;
 if(schema&&!/^[a-z][a-z0-9_]{0,49}$/.test(schema))throw Error('Invalid database schema.');
 if(seedAccountSchema&&(!schema||schema===seedAccountSchema||!/^[a-z][a-z0-9_]{0,49}$/.test(seedAccountSchema)))throw Error('Account seed requires a distinct validated target schema.');
 const classroomMigration=await readFile(resolve('server/migrations/007_classroom.sql'),'utf8');
 const migrations=[[1,migration],[2,arenaMigration],[3,learningMigration],[4,adventureMigration],[5,championshipMigration],[6,bridgeMigration],[7,classroomMigration]] as const;
 if(url){
  const guarded=isGuardedStagingSchema(schema);
  if(guarded&&(seedAccountSchema||new URL(url).searchParams.has('options')))throw Error((schema===PHASE9_SCHEMA?'Phase 9':'Phase 10')+' staging forbids account seeding and PostgreSQL option overrides.');
  const pool=new pg.Pool({connectionString:url,max:8,...(schema?{options:'-c search_path='+schema}:{})});
  const transaction:Database['transaction']=async fn=>{const client=await pool.connect();try{await client.query('BEGIN');const result=await fn(client);await client.query('COMMIT');return result;}catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}};
  const migrate=async(sql:SQL)=>{
   await sql.query('CREATE TABLE IF NOT EXISTS codeverse_migrations(version INTEGER PRIMARY KEY,applied_at TIMESTAMPTZ NOT NULL DEFAULT now())');
   for(const [version,source] of migrations){
    if((await sql.query('SELECT 1 FROM codeverse_migrations WHERE version=$1',[version])).rows.length)continue;
    // Staging already wraps the namespace creation and all migrations in one transaction.
    await sql.query(guarded?source.replace(/^BEGIN;\s*|\s*COMMIT;\s*$/g,''):source);
    await sql.query('INSERT INTO codeverse_migrations(version) VALUES($1) ON CONFLICT DO NOTHING',[version]);
   }
  };
  try{
   if(guarded){await transaction(async sql=>{await prepareStagingSchema(sql,schema);await migrate(sql);});}
   else{
    if(schema)await pool.query('CREATE SCHEMA IF NOT EXISTS "'+schema+'"');
    await migrate(pool);
    if(seedAccountSchema)await transaction(sql=>seedAccountSnapshot(sql,seedAccountSchema));
   }
  }catch(error){await pool.end();throw error;}
  return {query:async(text,values)=>pool.query(text,values),transaction,close:()=>pool.end()};
 }
 if(schema||seedAccountSchema)throw Error('Schema isolation requires external PostgreSQL.');
 const db=new PGlite(dataDir??resolve('.codeverse-data'));await db.waitReady;await db.exec('CREATE TABLE IF NOT EXISTS codeverse_migrations(version INTEGER PRIMARY KEY,applied_at TIMESTAMPTZ NOT NULL DEFAULT now())');for(const [version,source] of migrations)if(!(await db.query('SELECT 1 FROM codeverse_migrations WHERE version=$1',[version])).rows.length){await db.exec(source);await db.query('INSERT INTO codeverse_migrations(version) VALUES($1) ON CONFLICT DO NOTHING',[version]);}
 return {query:(text,values)=>db.query(text,values),transaction:fn=>db.transaction(tx=>fn(tx as SQL)),close:()=>db.close()};
}
export class DomainError extends Error {constructor(public status:number,message:string){super(message);}}
export function requireCondition(condition:unknown,message:string,status=400):asserts condition {if(!condition)throw new DomainError(status,message);}
export const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
