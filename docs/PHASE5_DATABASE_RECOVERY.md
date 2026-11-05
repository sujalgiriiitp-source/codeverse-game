# Phase 5 staging data and database expiry

The existing free Render PostgreSQL instance expires on 5 December 2026. Competitive staging is experimental until a durable database, tested backup and restore procedure are available. Do not store irreplaceable competition records here.

## Isolation and preserved accounts

Phase 4 uses its existing schema/process. Phase 5 must use a distinct DATABASE_SCHEMA (for example codeverse_phase5) and one process only. All pool connections set search_path explicitly before migration/query work. Never point a second room registry at Phase 4 tables. Schema identifiers are validated before SQL construction; production startup refuses an absent/public schema.

SEED_ACCOUNT_SCHEMA=public optionally copies existing user IDs and salted password hashes, profiles, inventory, learning records, achievements, reward history, friendships and blocks into the isolated target, with INSERT ON CONFLICT DO NOTHING. No original row is updated or deleted. Sessions, parties, active rooms, chat and reports are not copied. Fresh authentication is required. Disable this seed setting after the first verified deployment. Data subsequently changed in Phase 4 is not continuously synchronized into Phase 5. This is a private staging fork, not a production shared-account migration.

002_algoarena.sql extends constraints and adds arena-only tables. Competitive equipment is reset per match and never overwrites personal exploration inventory. Correct educational contributions commit submission, first objective claim and deduplicated XP in one transaction. Match placement/history writes are idempotent. A process restart cancels unfinished competitions without inventing a winner; active encounter recovery is not implemented.

## Before expiry

1. By 28 November, choose a durable PostgreSQL destination/plan and obtain approval for any paid resources. No paid plan is implicitly authorized by this project.
2. From a trusted host on Render's private network, create a PostgreSQL custom-format export of BOTH schemas using pg_dump --format=custom --no-owner. Obtain the connection string from host configuration without echoing it or putting it in a command-line argument; use PostgreSQL's supported environment/passfile configuration with restricted permissions. Keep the backup encrypted and access restricted. Do not commit it, upload it with a source ZIP, or log password/session hashes.
3. Restore into an isolated disposable destination using pg_restore --no-owner, preserving UUIDs, foreign keys, unique reward keys, users, progression and arena history. Verify row counts, account/password login, friendship, an earned XP record, a duplicate submission rejection and all application migrations before switching traffic.
4. Pause new competitions and account/progression writes during the final export/cutover. Restart on the new database with the intended schema, PRIVATE_PREVIEW enabled and an exact frontend origin. Verify /health, login, WSS, existing history and one new staged match. Retain the old database read-only until rollback checks pass and before the expiry deadline.
5. For production, use a least-privilege runtime role, separate migration role, verified TLS/private networking, automated encrypted backups, retention and regularly tested restores. Unify account identity deliberately rather than merging independently changing staging snapshots by username.

No database backup, restore, paid upgrade or destructive migration is claimed by this plan. The source package intentionally excludes database dumps and credentials. The current private database blocks external IP access; do not widen it merely to download a backup.
