import type {SQL} from './db';

export const PHASE9_SCHEMA = 'codeverse_phase9';
const stagingMarker = 'CodeVerse Phase 9 browser bridge staging v1';

// Call inside the same transaction as the staging migrations.
export async function preparePhase9Schema(sql: SQL) {
  const {rows: [settings]} = await sql.query<{search_path: string}>('SHOW search_path');
  if (settings?.search_path !== PHASE9_SCHEMA) {
    throw Error('Phase 9 staging requires an exclusive PostgreSQL search path.');
  }
  await sql.query('SELECT pg_catalog.pg_advisory_xact_lock(927469, 9)');
  const {rows: [existing]} = await sql.query<{marker: string | null}>(
    "SELECT pg_catalog.obj_description(oid, 'pg_namespace') AS marker FROM pg_catalog.pg_namespace WHERE nspname=$1",
    [PHASE9_SCHEMA],
  );
  if (existing) {
    if (existing.marker !== stagingMarker) throw Error('Refusing to migrate an existing, unrecognized Phase 9 schema.');
    return;
  }
  await sql.query(`CREATE SCHEMA ${PHASE9_SCHEMA}`);
  await sql.query(`COMMENT ON SCHEMA ${PHASE9_SCHEMA} IS '${stagingMarker}'`);
}
