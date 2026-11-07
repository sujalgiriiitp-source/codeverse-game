# CodeVerse Practice Bridge privacy disclosure

CodeVerse Practice Bridge helps a player save coding practice in their CodeVerse account and find a relevant learning mission.

Opening the popup gives temporary access to the active tab URL. The extension recognizes ordinary LeetCode and CodeChef practice paths and removes query strings and fragments from the URL it saves. It does not read page contents, cookies, source code, credentials, submission history, or other browsing activity.

Saving requires explicit consent. CodeVerse stores the canonical problem URL and ID, platform, selected topic and difficulty, outcome, source, and timestamp with the player's account. A self-reported record does not certify a solve or affect XP, competitive rank, or mastery. The server keeps up to 500 records per account. The player can view, correct and delete records in CodeVerse Profile.

A user approves connection from the CodeVerse account page. A single-use pairing code expires after five minutes. A separate extension token lasts up to twelve hours and remains in browser session storage. The backend stores token hashes. The optional CodeVerse preview key is also session-only. Disconnecting in Settings or revoking access in CodeVerse Profile ends the associated extension sessions while keeping the player's history.

The manifest requests temporary active-tab access and storage. It offers one optional host permission for the configured CodeVerse backend, which receives the requested account and practice operations. The extension includes all executable code in its own package and sends no telemetry or practice data to advertising services or AI providers.
