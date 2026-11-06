import type {SQL} from './db';
// Caller owns the target transaction/search_path. This is a one-time durable
// snapshot, never replication of sessions, live parties or active encounters.
export async function seedAccountSnapshot(tx:SQL,schema:string){
 if(!/^[a-z][a-z0-9_]{0,49}$/.test(schema))throw Error('Invalid account seed schema.');
 const source='"'+schema+'".';
 const exists=async(table:string)=>!!(await tx.query('SELECT to_regclass($1) AS name',[schema+'.'+table])).rows[0]?.name;
 for(const table of ['users','player_profiles','player_inventory','learning_progress','achievements','mission_results','friend_requests','friendships','blocks'])await tx.query('INSERT INTO '+table+' SELECT * FROM '+source+table+' ON CONFLICT DO NOTHING');
 await tx.query("INSERT INTO game_rooms(id,owner,name,world,topic,mode,privacy,capacity,invite_code,status,created_at) SELECT id,owner,name,world,topic,mode,privacy,capacity,invite_code,'closed',created_at FROM "+source+'game_rooms ON CONFLICT DO NOTHING');
 if(await exists('arena_matches')){
  for(const table of ['arena_matches','arena_participants','arena_objectives','arena_submissions'])await tx.query('INSERT INTO '+table+' SELECT * FROM '+source+table+' ON CONFLICT DO NOTHING');
  await tx.query("UPDATE arena_matches SET status='cancelled',winner=NULL,ended_at=now(),result=jsonb_build_object('reason','Archived during one-time schema snapshot; no new placement') WHERE status IN ('active','waiting')");
 }
 if(await exists('lab_mastery')){
  for(const table of ['lab_mastery','lab_daily','lab_attempts','lab_events','lab_expeditions','lab_arena_evidence'])await tx.query('INSERT INTO '+table+' SELECT * FROM '+source+table+' ON CONFLICT DO NOTHING');
  await tx.query('UPDATE lab_attempts SET submitted=true WHERE submitted=false');
  await tx.query("UPDATE lab_expeditions SET status='cancelled',completed_at=now() WHERE status='active'");
 }
 if(await exists('adventure_runs')){
  await tx.query("INSERT INTO adventure_runs(id,room_id,owner,mission,state,status,created_at,updated_at) SELECT id,room_id,owner,mission,state,CASE WHEN status='active' THEN 'suspended' ELSE status END,created_at,updated_at FROM "+source+'adventure_runs ON CONFLICT DO NOTHING');
  for(const table of ['adventure_clears','adventure_actions','adventure_learning_evidence'])await tx.query('INSERT INTO '+table+' SELECT * FROM '+source+table+' ON CONFLICT DO NOTHING');
 }
}
