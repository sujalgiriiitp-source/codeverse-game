import type {SQL} from './db';

export const PHASE9_SCHEMA = 'codeverse_phase9';
export const PHASE10_SCHEMA = 'codeverse_phase10';
const markers = {
  [PHASE9_SCHEMA]:'CodeVerse Phase 9 browser bridge staging v1',
  [PHASE10_SCHEMA]:'CodeVerse Phase 10 social universe staging v1',
};
export const isGuardedStagingSchema=(schema:string|undefined):schema is keyof typeof markers =>
  schema===PHASE9_SCHEMA||schema===PHASE10_SCHEMA;

// Call inside the same transaction as the staging migrations.
export async function prepareStagingSchema(sql:SQL,schema:keyof typeof markers) {
  const phase=schema===PHASE9_SCHEMA?'Phase 9':'Phase 10',marker=markers[schema];
  const {rows: [settings]} = await sql.query<{search_path: string}>('SHOW search_path');
  if (settings?.search_path !== schema) {
    throw Error(phase+' staging requires an exclusive PostgreSQL search path.');
  }
  await sql.query('SELECT pg_catalog.pg_advisory_xact_lock(927469, $1)',[schema===PHASE9_SCHEMA?9:10]);
  const {rows: [existing]} = await sql.query<{marker: string | null}>(
    "SELECT pg_catalog.obj_description(oid, 'pg_namespace') AS marker FROM pg_catalog.pg_namespace WHERE nspname=$1",
    [schema],
  );
  if (existing) {
    if (existing.marker !== marker) throw Error('Refusing to migrate an existing, unrecognized '+phase+' schema.');
    return;
  }
  await sql.query(`CREATE SCHEMA ${schema}`);
  await sql.query(`COMMENT ON SCHEMA ${schema} IS '${marker}'`);
}
