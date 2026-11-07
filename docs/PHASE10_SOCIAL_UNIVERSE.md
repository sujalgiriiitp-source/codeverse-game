# CodeVerse Phase 10 Social Universe

## Run a private local session

Install dependencies with Node 24 and npm. Start the development backend with a
fresh local data directory, then run Vite in a second terminal.

```bash
npm ci
PGLITE_DATA_DIR="$(mktemp -d)" npm run dev:server
```

```bash
npm run dev
```

Open `http://localhost:5173` in two Chrome profiles. Under **Profile**, enter
`http://localhost:8080` and create separate test accounts. **Nexus** places
players in a shared four-seat instance with independent authoritative movement
and rendered avatars. Walk to a player and press **E** to interact, or walk to a
subject portal to open **Study**. Players can send friend requests, wave, and
use room chat. Squad invites use the existing friends and squad menus.

Create a DBMS, DSA or OS study room with a title, topic, privacy setting and
one to four seats. An accepted friend can join through the study inbox or the
host can share the room code privately. For a lab expedition, connect at least
two players, mark every player ready, and open **Nex labs → Expedition**. The
host starts the expedition and the server assigns personal roles. Complete
assigned labs at the physical beacons. The existing restricted workspaces and
server-validated rewards apply to each contribution.

## Group voice

Voice is off until each participant chooses **Join voice** in an eligible
private room. The client requests audio only, with microphone mute, local
participant mute, volume, speaker activity, and device controls where the
browser provides them. Leaving voice, leaving a room, losing the authenticated
socket, or closing the page stops capture. Reconnecting to the game requires
joining voice again. Audio is live and peer-to-peer. The signaling service
routes bounded audio SDP and ICE only between active, opted-in participants
in the same authorized room. Blocked users lose signaling and peer links.
CodeVerse records no audio. The public Nexus and competitive modes use text and
quick commands.

The default ICE configuration gathers host candidates. If a trusted STUN
endpoint has been reviewed, the optional public build setting
`VITE_VOICE_STUN_URL=stun:example.invalid:3478` accepts one STUN origin. STUN
does not relay audio. A separate, approved TURN design with short-lived
credentials is required for networks that need relaying. Direct connections
can disclose connection information to authorized peers. Test real microphone
permissions, audible playback, and cross-network ICE before releasing voice
to a group.

## Verification commands

```bash
node --import tsx --test tests/social-*.test.ts
node --import tsx --test --test-concurrency=2 tests/*.test.ts
npm run build:all
npm run build:extension
```

Network tests register real accounts and use independent HTTP and WebSocket
clients. They cover Nexus capacity, input-driven movement, emotes, chat,
private study invitations, ready status, SQL expedition completion and duplicate
reward rejection. The voice tests cover authenticated offer, answer and ICE
routing, session isolation, block enforcement, microphone denial and cleanup.
Device and browser acceptance is tracked separately from these tests.

The optional loopback media check sends and decodes non-silent synthetic Opus
audio between two independently authenticated clients. Install the test-only
packages outside the game dependency tree.

```bash
voice_qa_dir="$(mktemp -d)"
npm install --prefix "$voice_qa_dir" --no-save werift@0.26.0 opusscript@0.1.1
CODEVERSE_VOICE_QA_DEPS="$voice_qa_dir" node --import tsx scripts/verify-phase10-audio.mts
```

## Private backend release gate

The Phase 10 production backend requires a PostgreSQL URL, the dedicated
`codeverse_phase10` schema, exact frontend origins, and private preview
protection. The guarded initialization rejects an unexpected search path,
unrecognized existing schema, account seeding, and connection-option
overrides. Phase 10 reuses the existing migrations and social tables. Live
rooms, invitations and voice memberships are process state.

Proposed staging uses one new **Free** Render web service named
`codeverse-social-universe-staging` in Singapore, one instance, automatic
deploys off, and the `phase-10-social-universe` branch. Use the exact protected
Vercel preview origin, an independent preview verifier, and fresh test accounts.
The existing Free PostgreSQL instance expires on **5 December 2026**.
Its private connection is a candidate only after a restorable backup and
continuity plan have been verified. Keep the database allowlist closed during
planning. Verify a manual export by restoring to a disposable PostgreSQL 17
target and comparing the expected schemas and row counts. An isolated schema
shares the expiration date of its database instance. The proposed service,
database access changes, and any TURN provision require separate approval.

Scheduled study events, persistent community memberships, direct messaging,
moderator workflows and a shared editor are beyond this milestone. Existing
friends, chat, Nex labs, adventures, AlgoArena, championships and the practice
bridge remain available in their existing workflows.
