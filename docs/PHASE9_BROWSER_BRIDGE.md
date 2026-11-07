# CodeVerse Phase 9 Practice Bridge

## Run and install

1. In the source directory, run `npm ci`.
2. Start the game server with `npm run dev:server`. Development defaults to port 8080 and local PGlite.
3. In a separate terminal, run `VITE_REALTIME_URL=http://localhost:8080 npm run dev`. Open http://localhost:5173 and create or sign in to a local CodeVerse account.
4. Unzip `CodeVerse_Phase9_Chrome_Extension.zip`. In desktop Chrome, open `chrome://extensions`, enable Developer mode, and choose **Load unpacked**. Select the directory containing `manifest.json`.
5. Open the extension and choose **Connect CodeVerse**. Approve access to the configured CodeVerse backend. Compare the fingerprint shown in the popup and CodeVerse, then approve and copy the one-time code from CodeVerse. Paste it in the popup and finish pairing.
6. Open an ordinary practice problem, click the extension, choose or correct the topic, and confirm consent to save. **Sync progress** loads stored practice and relevant validated lab evidence.
7. **Open related mission** opens a CodeVerse route for that topic. From the lobby, open the highlighted Adventure mission or enter the mapped learning world. Existing story prerequisites and checkpoints govern access.
8. On mobile web, sign in and use **Profile → External Practice**. Paste a supported practice URL and use the same consent and record flow.

Build the extension locally with `npm run build:extension`. Files land in `build-extension/`. The packaged build points to the local endpoints above. For a future approved remote preview, build with `CODEVERSE_BRIDGE_APP_ORIGIN` and `CODEVERSE_BRIDGE_API_ORIGIN` set to its exact HTTPS origins. In production configure `BRIDGE_EXTENSION_ORIGINS=chrome-extension://hmbfoipnofbfomoehicjmmkfhjnigogh` alongside the exact web origin in `ALLOWED_ORIGINS`. The extension's optional host permission and CSP are derived from that build's API origin. If the API requires a private preview key, enter it in the CodeVerse sign-in page and in extension Settings for the current session.

## What the bridge supports

| Feature | Behavior |
| --- | --- |
| LeetCode | Exact ordinary problem URLs. Display label derives from the slug. A small curated set maps to existing CodeVerse topics. |
| CodeChef | Exact ordinary problem URLs. Display the problem code. Topic selection is explicit. |
| Practice | User chooses practiced or mark for review, optional difficulty, and topic. Canonical URL deduplicates per account and platform. |
| Learning | Nex uses due validated labs and multiple distinct self-reported review marks. The game keeps its own authoritative XP and mastery. |
| History | Profile shows sources, user-reported status, topic counts, records and related missions. Users can edit topics, delete records, and revoke extension sessions. |
| Competitions | Recognizable contest and submission paths are excluded. CodeVerse hides the dashboard during arena and championship rooms. The API also checks the player's server room. |

Phase 9 has zero independently verified external submission providers configured. Both integrations deliberately use active-tab URL recognition and user input. They make no requests to the platforms, inspect no page contents, and use no platform login, cookies, code or result data. External records earn zero XP, badges, ranked rewards or mastery credit. Dynamic programming remains unmapped because no dedicated existing practice route is available for that topic.

Pairing uses the existing CodeVerse sign-in and explicit approval. The server stores a hash of a five-minute one-time code bound to the requesting browser's SHA-256 verifier challenge and exact extension origin. Redemption atomically consumes the code. The extension bearer is separate from the game bearer and expires after twelve hours. It lives in Chrome session storage and is cleared by browser restart. Revocation in extension Settings or Profile ends backend access. Disconnecting retains practice records. The backend caps practice history at 500 records per account. It keeps hashed expired connection entries until opportunistic cleanup on subsequent pairing/exchange. Public extension identity data in the source is a public key.

## API and database

`/api/bridge/v1/web/` uses the existing CodeVerse web bearer. Endpoints are GET `summary`, POST `pair`, `record`, `delete`, `disconnect`, and PATCH `topic`. The pairing issuer additionally requires the configured web Origin. `/api/bridge/v1/extension/` requires an exact configured Chrome extension Origin. POST `exchange` requires code and verifier. POST `sync`, `record`, and `disconnect` require the scoped extension bearer. Scoped bearers cannot enter game HTTP routes or obtain WebSocket tickets. The existing private preview gate also covers all bridge requests.

Migration 006 adds pairing, scoped-session, and practice tables with unique keys and foreign keys. The existing users, learning, inventory, room, reward and championship tables are preserved. The extension performs at most one retry for transient sync and record failures. Records are idempotent. If the server is unreachable, the popup asks the user to retry. No offline record queue or background polling is active.

## QA and release state

- Baseline is the verified Phase 8 commit `ce868f1c204391dd755c000b20dff37a7e2c765e`. Its Git bundle was restored and checked against the prior SHA-256. Local development branch is `phase-9-browser-bridge`.
- Verified private GitHub Phase 8 branch head was `3d227bce85b0684697b95fdb271e02cfc9c9fad3` on 7 November 2026. The remote branch therefore does not contain the local Phase 8 milestone. Vercel returned no Phase 8 branch deployments and the Render inventory had Phase 4, 5 and 7 game services.
- The full automated suite passed **240/240** with the 229 prior checks and 11 bridge checks. Frontend, server and extension builds passed. See the included test logs.
- A DOM emulator ran the actual bundled popup and worker against a local Node backend with mocked Chrome APIs. It exercised pairing, explicit record consent, LeetCode and CodeChef paths, sync, route creation, restricted contest detection and disconnect. The actual React manual form saved an authenticated record at a simulated 390px viewport.
- A real Google Chrome 157 binary was downloaded and started, but the environment denied a required startup socket and Chrome aborted before any page or extension loaded. Real Chrome unpacked installation, permission prompts, visual layout, WebGL and physical Android acceptance remain pending. Public LeetCode Binary Search and CodeChef FLOW001 URLs resolved during research. This does not establish browser acceptance on either platform.
- GitHub still requires authorization for the private upload of the Phase 8 baseline, following the earlier automatic review rejection for missing destination-specific approval. Phase 9 changes are committed locally. Chrome Web Store submission and deployment have not been performed.
- Existing private Render PostgreSQL 17 was available with an empty public IP allowlist. The provider reported expiry **5 December 2026 at 09:14 IST**. A database backup and restore remain unverified. Migration 006 ran locally only.

A private release can build from the Phase 9 branch once the source upload is authorized. Use an approved isolated backend and schema, an exact protected Vercel preview origin and the extension origin above. Confirm a restorable database backup before applying the hosted migration. Verify the deployed bridge on desktop Chrome and mobile web before broader distribution. The store review materials are the manifest, bundled local assets, icon sizes and the privacy disclosure in [PHASE9_PRIVACY.md](PHASE9_PRIVACY.md).

Documentation includes [Chrome activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab), [Chrome Web Store policies](https://developer.chrome.com/docs/webstore/program-policies/policies/), [LeetCode Terms](https://leetcode.com/terms/), [CodeChef Terms](https://www.codechef.com/terms).
