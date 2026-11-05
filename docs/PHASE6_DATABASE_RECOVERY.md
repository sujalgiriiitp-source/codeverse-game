# Phase 6 database isolation and recovery plan

Status checked 5 November 2026: Render PostgreSQL 17, free plan, Singapore, available; expiry **5 December 2026 at 03:44:45 UTC**. External IP allowlist is empty, preserving private-network-only access. No database export, restore, upgrade or destructive migration has been performed.

## Isolated staging migration

The Phase 6 backend must use DATABASE_SCHEMA=codeverse_phase6, one process and the existing private connection. Startup validates identifiers, creates only that distinct schema if absent and applies 001_init.sql, 002_algoarena.sql and additive 003_learning_engine.sql. Production refuses absent/public schema configuration. Keep Phase 4 public and Phase 5 codeverse_phase5 unchanged.

SEED_ACCOUNT_SCHEMA=codeverse_phase5 may be set once. It copies UUIDs and salted password hashes, public profiles/privacy settings, personal inventory, learning progress, achievements, deduplicated reward history, friendships and blocks using INSERT ON CONFLICT DO NOTHING. It also copies only completed/cancelled arena match records and their participants/objectives/submissions into closed historical rooms. It skips this history graph if the source schema has no arena tables. It does not copy sessions, active rooms/parties, live expeditions or chat. No source rows are changed. Disable seeding immediately after verifying logins, XP, equipment and history. This remains a staging snapshot.

Local PGlite tests validate additive tables, transactions, duplicate reward protection and disk reopen. Hosted PostgreSQL schema-isolation/seeding remains pending until the separate service is deployed. Do not infer that it passed from local tests.

## Before expiry

1. By 28 November, choose a durable PostgreSQL destination. Obtain approval for any paid plan or new paid resource.
2. On a trusted host on Render's private network, use pg_dump custom format with --no-owner for all current application schemas: public, codeverse_phase5 and codeverse_phase6 if created. Do not widen the database external allowlist. Supply credentials via protected PostgreSQL environment/passfile configuration, never command-line text, logs, Git, chat or the source package. Encrypt the archive and restrict access.
3. Restore into an isolated disposable database using pg_restore --no-owner. Verify schema migrations, users/UUIDs/password login, inventory, friendships, old XP/reward keys, completed arena history, lab mastery/attempt metadata/dailies/expeditions and foreign-key counts. Verify a duplicate reward rejection and a new learning completion. Record export/restore hashes, times and actual results privately.
4. Before cutover, pause new account/progression writes and matches, perform a final export, restore and repeat verification. Configure the intended schema and private gate on the new host, test exact-origin CORS, health, authentication and real WebSockets, then switch the separate preview. Preserve rollback until validation is complete.
5. For durable production, use least-privilege runtime and migration roles, encrypted automatic backups with retention and regular restore drills. Deliberately reconcile diverged staging identities by UUID; do not merge merely by username or overwrite either source blindly.

The plan is prepared. Backup bytes, recovery credentials, restore proof and a paid upgrade do not exist as deliverables in this release.
