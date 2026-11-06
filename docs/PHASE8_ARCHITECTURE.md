# Championship architecture and scoring

Phase 8 extends the verified Phase 7 tree 154aa6acce8fa313338f933b2231adc1cc9b4171. React/TypeScript/Vite, Three.js/R3F, the existing Node WebSocket server and PostgreSQL/PGlite remain the stack. No new runtime dependency or arbitrary-code executor was added.

## Boundaries

The in-game hub calls authenticated `/api/championships` HTTP endpoints on the persistent backend. ChampionshipEngine serializes its event commands and publishes state only after durable writes. Actual RoomSimulation/ChampionshipRoom instances carry existing authoritative input movement and player snapshots. Coding movement prediction, reconciliation and camera clipping use the same shortcut colliders as the server. ChampionshipSurvivalRoom extends the existing ArenaSimulation and denies client-forced early starts. Existing chat, privacy, account and reconnect infrastructure is reused.

Each match has exactly two registered complete teams, with capacity twice the event team size (2–8). Four-team events create two semifinals, then one final; maximum event roster is 16. Only frozen registered IDs can enter; knowing a room ID/code does not grant roster admission. No player is inserted as a proxy. One unfinished event registration per account is supported. Server room budget remains 100; this is a safety bound, not a tested concurrent service capacity.

## Lifecycle and authorization

| Operation | Actor and validation |
| --- | --- |
| create | Authenticated account; bounded title/settings; three created events per organizer per UTC day |
| public scheduled/ranked create | Additionally needs backend-granted organizer UUID |
| open / close / start / cancel | Exact event organizer; legal lifecycle and real roster checks |
| register / withdraw | Solo or complete ready online existing party captain; frozen actual roster; duplicate/conflict/capacity/block checks |
| invite | Actual private code, returning public event fields only |
| join | Current registered participant in their assigned waiting/live match |
| action | Own active Coding Arena task, connected assigned room, physical terminal proximity, nonce and bounded evaluator |
| finalize | Organizer; completed validated final only; repeated finalization is idempotent |

Lifecycle: DRAFT → REGISTRATION_OPEN → REGISTRATION_CLOSED → WAITING_LOBBY → READY_CHECK → LIVE; semifinal winners return to READY_CHECK, then LIVE for the final. A validated final becomes COMPLETED → RESULTS_FINALIZED. Cancellation/void paths produce no fabricated champion or championship Elo.

Explicit timezone timestamps normalize to UTC, within seven days; UI displays the browser's local timezone. Scheduled events cannot start early. A single global event deadline covers all rounds. It can be 5/10/20/30/60 minutes at API level; the initial UI chooses 20. There is no mandatory per-question timer. If a ready window expires or a Coding Arena deadline leaves equal progress, the affected match is void and the championship cancels. Unequal validated coding progress at deadline determines the advancing team. Server acceptance order breaks near-simultaneous complete submissions.

## Grading and participation

Coding Arena gives each player three sequential owned tasks. Opposing roster positions receive equivalent concept/variant/seed inputs. Accepted first tasks open a real central shortcut; later task acceptance is still individually gated, so another person's work never completes your role. Existing curriculum/sample and hidden SQL/Safe Flow validators and physical DSA/OS simulations are used. UI offers sample runs/submissions or physical decision nodes. Hidden expected outputs, evaluator seeds, saved work and source are excluded from public events/snapshots; only the participant's current public prompt and sample are sent. Database submissions retain a SHA-256 fingerprint, not submitted source.

An authenticated account is limited to 12 championship mutations/second, 360 saved championship operations/UTC day and 60 bounded SQL/Flow executions shared with labs/adventures. Inputs cap source at 4,000 characters. The shared cross-engine budget uses database counts, not a distributed reservation lock; simultaneous cross-mode requests can race near its boundary. SQL is parsed over isolated in-memory task tables, not executed against account PostgreSQL. No arbitrary Python/JavaScript is run.

Each accepted owned stage writes unique evidence, compatible Phase 6 mastery and duplicate-safe learning progress. Learning XP: 25 per concept per UTC day. Final championship participation: 10 per UTC day; champion bonus: 50 per UTC day and a season/mode cosmetic badge. These bonuses require at least one own accepted learning action, including AlgoArena; an idle surviving winner gets no learning XP or badge. Existing AlgoArena correctly validated objective rewards remain in the original engine. Competitive gear starts fresh and persist() cannot overwrite personal inventory.

AlgoArena results come from actual inherited survival placement, not Coding Arena task counts. Objective claims and placements are copied into the durable championship result. Draws void the championship. The integration preserves inherited combat, storm, knock/revive and eliminated-player spectating. Public outside-roster tournament spectating is not implemented.

## Ratings and durability

Authorized ranked events alone update Elo after every round has a validated result and the event finalizes. Initial rating is 1000, K=24, expected score `1 / (1 + 10^((opponentMean-ownMean)/400))`; the first team's rounded delta is applied oppositely to the equal-size teams. Team strength is the mean of its members' current season/mode ratings. Later rounds use the results of earlier rounds in that transaction. Floor is zero, which can absorb a loss at the boundary. Unique `(match_id,user_id)` rating changes and transaction-scoped reward keys prevent duplicate updates. Unrated private/practice/scheduled events do not change Elo. No anti-collusion or skill-calibration claim is made.

Divisions: Bronze <1000, Silver <1200, Gold <1400, Platinum <1600, Diamond <1800, Master <2200, Champion ≥2200. Seasons are actual UTC quarters, explicitly labelled staging; previous rows stay durable, current UI ratings show the current quarter. Squad ratings are member means, not a separate persistent squad rank. There is no MMR matchmaking or guaranteed skill fairness yet.

Migration 005 adds championship seasons/events/teams/roster/matches/submissions/ratings/changes/learning evidence and a championship room mode. Existing room capacity limit of eight remains. Foreign keys, frozen roster uniqueness, submission nonce uniqueness and rating/evidence uniqueness are enforced. Database access remains backend-only; sessions/passwords use the existing secure account implementation. Production requires external PostgreSQL and an isolated schema.

Reconnect preserves transient room identity within the existing 30-second grace. Coding participants absent after grace forfeit without task auto-completion. Process restarts cancel unfinished transient championships, close/void their durable match rows and preserve actual accepted learning and finalized results. Active battles are not crash-resumable. Event discovery/history initially loads the latest 200 event states; archives need future pagination. Some runtime room transitions span separate writes; this is a single-process staging implementation, not a distributed tournament coordinator.
