# Phase 7 database and recovery plan

6 November 2026. Hosted isolated-schema migration and the initial account snapshot completed after explicit deployment approval. Database backup and restore remain unperformed.

The proposed process uses DATABASE_SCHEMA=codeverse_phase7 in the existing private Singapore PostgreSQL instance codeverse-multiplayer-staging-db. render.phase7.yaml references that instance but does not declare/manage/resize it. Keep its external allowlist empty. No connection strings, access keys, dumps or account fixtures belong in this repository/archive.

On first approved boot, migrations 001–004 run in the new schema and record versions in codeverse_migrations. Migration 004 adds adventure run/checkpoint JSON, command fingerprints, clear history and deduplicated learning evidence. Existing room mode constraints are extended only within the target schema. A disk-backed development PostgreSQL reopen test verifies recorded versions and checkpoint persistence. Actual hosted mission actions and a subsequent seed-disabled service redeploy verified the required tables and account progression. Direct external SQL inspection remained blocked by the preserved empty allowlist.

The approved one-time SEED_ACCOUNT_SCHEMA=codeverse_phase5 copies durable users/profiles, progression, social relations, gear, rewards/achievements and completed/cancelled arena history into the distinct target. It does not modify the source or copy live sessions, active room state or ongoing matches. It does not seed Phase 6 lab aggregates. Check counts and account login/inventory/progression before removing the seed setting; rollback by stopping the new process, never by deleting the old source schema. New changes after the fork do not synchronize back.

Before the current database expires on **5 December 2026 03:44:45 UTC**, make an encrypted backup from an authorized private-network client, document the snapshot time and source schemas, restore into a separate PostgreSQL database, compare table counts/constraints, authenticate a test account and verify gear/progression/checkpoint/first-clear deduplication. Keep dumps outside deliverables. Only then switch a staging connection. This document is a runbook, not evidence that those operations happened.

For a process restart, active adventure runs become suspended. The same original real roster can consume an unfinished checkpoint once to start a new run. Original evidence IDs prevent repeated mastery. Encounter HP/projectiles restart; source checkpoints are marked resumed and cannot be cloned again. Local solo checkpoints remain separate on the device.

The live service now has SEED_ACCOUNT_SCHEMA empty. Two sampled copied QA identities matched, and later four newly exercised QA accounts retained earned XP, friendship and mission history after deploy dep-dbmpd7nbf4ts73873h70. This verifies application persistence, not a disaster-recovery restore.
