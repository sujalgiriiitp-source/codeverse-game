# CodeVerse concept packs

In NEX Lab (L), choose **Concepts** to study a subject, follow prerequisites, work through examples and try three or more variants with feedback. The guide is lazy-loaded and unavailable in competitive rooms. The answer key ships to the browser. Practice cannot award XP, equipment, account mastery or Arena rank. Server-validated labs keep their own evidence and identifiers.

## Authoring a pack

1. Copy the structure of [DBMS](../src/game/curriculum/packs/dbms.json) into a separate JSON file. Use stable identifiers. Keep prose plain text. Do not put markup, executable logic or secrets in packs.
2. Bind each node to an existing site in [landmarks.ts](../src/game/curriculum/landmarks.ts). Add new physical anchors there when needed. Check approach paths with the real collision map. New 3D worlds still require rendering, navigation and integration work.
3. Import the JSON in [the manifest](../src/game/curriculum/index.ts) and add it to the array. No changes to validation, ordering, scoring or the concept guide are needed for another pack. The DSA fixture in [the tests](../tests/curriculum.test.ts) demonstrates references between packs in either import order.
4. Run `npm run validate:curriculum` and `npm test`. Both game and server production builds check the manifest before bundling. Resolve the reported JSON path, then rerun. Review each prompt, distractor, answer, hint and explanation independently of the validator. Add an expected answer key and executable examples where possible.

## Contract v1

[The TypeScript types and runtime parser](../src/game/curriculum/schema.ts) define the contract. Fields are required and extra fields fail validation. IDs are lowercase kebab-case starting with a letter, at most 48 characters per part. Text must be trimmed, nonempty and free of ASCII control characters. The compiler checks the whole catalog before publishing a read-only prerequisite-first view. It rejects cycles, dangling dependencies and mismatched worlds.

| Object | Required data |
| --- | --- |
| Pack | schemaVersion 1, positive integer version, unique id, subject, world and 1–256 concepts |
| Concept | id in pack.concept form, title, landmark, difficulty (foundation, intermediate or advanced), 0–24 distinct prerequisites, 1–6 objectives, lesson, example, misconception, review and 3–32 items |
| Assessment | Unique local id, unique prompt, 3–5 distinct choices, zero-based integer answer, hint and an explanation of at least 20 characters |
| Review | independent-v1 resolves to the shared 1, 3, 7, 21, 30 day intervals. Guided or corrected attempts should return to one day. |

Increment version when changing meaning, questions, keys, anchors or prerequisites. Never reuse retired IDs for different meanings. Incompatible changes require a new schema version and an explicit migration. Unknown versions fail closed.

## DBMS revision 1 review

This is an implementation-time content review. No external faculty sign-off has been obtained. All 30 solutions are checked against a separate expected-text key. SQLite runs the join and aggregate cases in memory. The remaining checks rely on reasoning under the assumptions in each prompt. Structural validation alone cannot certify factual correctness.

| Node | Reasoning checked |
| --- | --- |
| er | One-to-many cardinality, association attributes and optional participation |
| keys | Minimal composite uniqueness, nullable foreign keys and referential integrity |
| normalization | Dependency-preserving example split, partial and transitive dependencies |
| joins | Matching groups multiply, unmatched left rows survive and ON filters matches |
| aggregation | NULL elimination, HAVING after grouping and empty-input aggregate semantics |
| indexing | B+ leaf traversal, leading equality and range bounds, extra write cost |
| acid | Atomic rollback, durability of acknowledged commits and invariant preservation |
| isolation | Dirty versus non-repeatable reads and legal serial outcomes |
| recovery | WAL ordering, redo of committed changes and undo of uncommitted updates under the stated policy |
| optimization | Safe predicate pushdown, estimate versus actual runtime and sequential access for broad reads |

Reference material for maintainers includes [Database Design, 2nd ed.](https://opentextbc.ca/dbdesign01/), PostgreSQL documentation on [constraints](https://www.postgresql.org/docs/current/ddl-constraints.html), [table expressions](https://www.postgresql.org/docs/current/queries-table-expressions.html), [aggregates](https://www.postgresql.org/docs/current/functions-aggregate.html), [multicolumn indexes](https://www.postgresql.org/docs/current/indexes-multicolumn.html), [isolation](https://www.postgresql.org/docs/current/transaction-iso.html), [WAL](https://www.postgresql.org/docs/current/wal-intro.html) and [EXPLAIN](https://www.postgresql.org/docs/current/using-explain.html). Engine-specific guarantees vary.

## Feature 07 · landmark cards

Start a solo Learning World expedition. In the game hub choose NEX Lab → Concepts. Track a landmark and follow the cyan waypoint. Enter the 3 m ring on the same level with a clear line to the marker. Select **Study here** and **Lock in this landmark**. The lesson closes during recall. A mistake gives feedback and a different question. Correct answers collect a card. Look under **Concept cards** to reopen collected lessons. A card for every prerequisite is required for a dependent card. Free study is always available. Mission locks, including the Primary Key Gate, still require their ordinary missions.

The per-browser notebook is shared by users of that browser profile. Clearing site data clears it. Receipts contain a concept ID, pack version, landmark, timestamp and successful item and choice. Loading rejects stale bindings, wrong answers and orphaned dependants. A pack revision therefore requires recollection unless a migration is provided. Unreadable saves are preserved. Storage failures or a detected concurrent edit switch to temporary in-tab progress with a warning. This offline collection has no server authority and is never sent as mastery evidence.

## Feature 08 · spaced retrieval

Choose **Review cards** in NEX Lab, also available from Daily / review. Reviews can be done away from the site. The landmark name cues recall. The lesson stays out of the question view, and the next variant rotates through the pack in order. The oldest due card appears first. Each answer reveals the solution, explanation and next local date and time.

- Existing Feature 07 receipts become due one elapsed day after collection. Each day is 24 hours. A successful unaided review advances the gap to 3, 7, 21 and then 30 days. Further independent reviews maintain a 30-day gap.
- A hint persists on the pending question even across a reload. Guided answers and mistakes restart the gap at one day. Leaving a question unanswered keeps it due. Late reviews schedule from submission time. Missing a date never removes a card.
- A compact revision record stores the latest item, outcome, timestamp, step, due date and pending hint flag. Invalid schedules revert to the original one-day date. Changing the spacing policy requires a new review version and a migration that preserves existing due dates.
- [Interval calculation](../src/game/learning/review.ts) is shared with the server. Account labs still use server time and distinct independent days. Card reviews use device time and successful steps since the last reset. Practice in another tab or reading a lesson cannot be policed offline. There is no account sync, ranked credit, push notification or guarantee of long-term retention.
