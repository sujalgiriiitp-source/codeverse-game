import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {PGlite} from '@electric-sql/pglite';
import pg from 'pg';
export interface SQL {query<T extends Record<string,unknown>=Record<string,unknown>>(text:string,values?:unknown[]):Promise<{rows:T[]}>}
export interface Database extends SQL {transaction<T>(fn:(sql:SQL)=>Promise<T>):Promise<T>;close():Promise<void>}
export async function openDatabase(url?:string,dataDir?:string,options:{schema?:string;seedAccountSchema?:string}={}):Promise<Database>{
 if(process.env.NODE_ENV==='production'&&!url)throw Error('Production requires DATABASE_URL for PostgreSQL.');
 const migration=await readFile(resolve('server/migrations/001_init.sql'),'utf8'),arenaMigration=await readFile(resolve('server/migrations/002_algoarena.sql'),'utf8'),learningMigration=await readFile(resolve('server/migrations/003_learning_engine.sql'),'utf8'),adventureMigration=await readFile(resolve('server/migrations/004_adventure.sql'),'utf8');
 const {schema,seedAccountSchema}=options;
 if(schema&&!/^[a-z][a-z0-9_]{0,49}$/.test(schema))throw Error('Invalid database schema.');
 if(seedAccountSchema&&(!schema||schema===seedAccountSchema||!/^[a-z][a-z0-9_]{0,49}$/.test(seedAccountSchema)))throw Error('Account seed requires a distinct validated target schema.');
 if(url){const pool=new pg.Pool({connectionString:url,max:8,...(schema?{options:'-c search_path='+schema}:{})});if(schema)await pool.query('CREATE SCHEMA IF NOT EXISTS "'+schema+'"');await pool.query('CREATE TABLE IF NOT EXISTS codeverse_migrations(version INTEGER PRIMARY KEY,applied_at TIMESTAMPTZ NOT NULL DEFAULT now())');for(const [version,source] of [[1,migration],[2,arenaMigration],[3,learningMigration],[4,adventureMigration]] as const)if(!(await pool.query('SELECT 1 FROM codeverse_migrations WHERE version=$1',[version])).rows.length){await pool.query(source);await pool.query('INSERT INTO codeverse_migrations(version) VALUES($1) ON CONFLICT DO NOTHING',[version]);}
  if(seedAccountSchema){const source='"'+seedAccountSchema+'".';
   await pool.query('BEGIN; INSERT INTO users SELECT * FROM '+source+'users ON CONFLICT DO NOTHING; INSERT INTO player_profiles SELECT p.* FROM '+source+'player_profiles p JOIN users u ON u.id=p.user_id ON CONFLICT DO NOTHING; INSERT INTO player_inventory SELECT p.* FROM '+source+'player_inventory p JOIN users u ON u.id=p.user_id ON CONFLICT DO NOTHING; INSERT INTO learning_progress SELECT p.* FROM '+source+'learning_progress p JOIN users u ON u.id=p.user_id ON CONFLICT DO NOTHING; INSERT INTO achievements SELECT p.* FROM '+source+'achievements p JOIN users u ON u.id=p.user_id ON CONFLICT DO NOTHING; INSERT INTO mission_results SELECT p.* FROM '+source+'mission_results p JOIN users u ON u.id=p.user_id ON CONFLICT DO NOTHING; INSERT INTO friendships SELECT f.* FROM '+source+'friendships f JOIN users a ON a.id=f.a JOIN users b ON b.id=f.b ON CONFLICT DO NOTHING; INSERT INTO blocks SELECT f.* FROM '+source+'blocks f JOIN users a ON a.id=f.owner JOIN users b ON b.id=f.target ON CONFLICT DO NOTHING; COMMIT;');
   const priorArena=(await pool.query('SELECT to_regclass($1) AS name',[seedAccountSchema+'.arena_matches'])).rows[0]?.name;
   if(priorArena)await pool.query(`BEGIN;
    INSERT INTO game_rooms(id,owner,name,world,topic,mode,privacy,capacity,invite_code,status,created_at)
     SELECT r.id,r.owner,r.name,r.world,r.topic,r.mode,r.privacy,r.capacity,r.invite_code,'closed',r.created_at FROM ${source}game_rooms r JOIN ${source}arena_matches m ON m.id=r.id WHERE m.status IN ('complete','cancelled') ON CONFLICT DO NOTHING;
    INSERT INTO arena_matches SELECT m.* FROM ${source}arena_matches m WHERE m.status IN ('complete','cancelled') ON CONFLICT DO NOTHING;
    INSERT INTO arena_participants SELECT p.* FROM ${source}arena_participants p JOIN arena_matches m ON m.id=p.match_id ON CONFLICT DO NOTHING;
    INSERT INTO arena_objectives SELECT p.* FROM ${source}arena_objectives p JOIN arena_matches m ON m.id=p.match_id ON CONFLICT DO NOTHING;
    INSERT INTO arena_submissions SELECT p.* FROM ${source}arena_submissions p JOIN arena_matches m ON m.id=p.match_id ON CONFLICT DO NOTHING;
    COMMIT;`);
  }
  return {query:async(text,values)=>pool.query(text,values),transaction:async fn=>{const client=await pool.connect();try{await client.query('BEGIN');const result=await fn(client);await client.query('COMMIT');return result;}catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}},close:()=>pool.end()};}
 if(schema||seedAccountSchema)throw Error('Schema isolation requires external PostgreSQL.');
 const db=new PGlite(dataDir??resolve('.codeverse-data'));await db.waitReady;await db.exec('CREATE TABLE IF NOT EXISTS codeverse_migrations(version INTEGER PRIMARY KEY,applied_at TIMESTAMPTZ NOT NULL DEFAULT now())');for(const [version,source] of [[1,migration],[2,arenaMigration],[3,learningMigration],[4,adventureMigration]] as const)if(!(await db.query('SELECT 1 FROM codeverse_migrations WHERE version=$1',[version])).rows.length){await db.exec(source);await db.query('INSERT INTO codeverse_migrations(version) VALUES($1) ON CONFLICT DO NOTHING',[version]);}
 return {query:(text,values)=>db.query(text,values),transaction:fn=>db.transaction(tx=>fn(tx as SQL)),close:()=>db.close()};
}
export class DomainError extends Error {constructor(public status:number,message:string){super(message);}}
export function requireCondition(condition:unknown,message:string,status=400):asserts condition {if(!condition)throw new DomainError(status,message);}
export const uuid=(v:unknown):v is string=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
