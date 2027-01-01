# Feature 09 · teach-back revive

In cooperative, adventure and ordinary multiplayer combat rooms, approach a connected knocked teammate with a clear path within 2.8 m and press E or tap Revive. Keep the path clear until the 2.5-second channel completes. The teammate recovers 60 HP automatically. Solo retains the existing self-revive token and checkpoint options. Arena and championships have no teaching bonus.

A private, optional 45-second window starts with the channel. Choose a rule to explain at a curriculum landmark. A correct explanation passes the rule and a separate transfer question to the rescued player. Recovery does not wait for either answer. Minimize to keep playing, then reopen from the timer chip. The match stays live. Wrong answers show the solution and explanation. Skipping or timing out leaves normal recovery intact. A second knock, checkpoint recovery, interrupted channel or disconnect cancels outstanding bonus work.

## Authority and abuse limits

The server owns the session, roles, channel, questions, score, deadline and actual health. Prompts travel only on transitions to the two participants. Client responses contain the session ID, stage and choice. No voice recording, free text, XP, equipment or leaderboard credit is involved. Additional subject packs can register their own pairs in the [server catalog](../server/learning/rescue-catalog.ts). Every pair references a validated curriculum node. A transfer question must differ from the teaching question and the public practice items.

The server reserves offers under ordered account locks in the existing lab event ledger. Both participants have a two-minute cooldown and cannot repeat a concept for 24 hours even with a different partner or reversed roles. Offers, including abandoned ones, consume the budget. The busier participant sets the rolling hourly cap. The first three eligible offers allow 20, 10 and 5 extra HP, then standard recovery only. Health never exceeds 100. Database failures leave ordinary recovery available. A fresh account or room has no phantom teammate.

## Review and privacy

Server-due curriculum nodes are prioritized, followed by optional browser card preferences, then an available concept in the current zone or a registered cross-subject fallback. In NEX Lab → Review cards, a learner can opt in on this browser to send up to ten ordered topic IDs to the server. These preferences cannot change grading or bypass cooldowns. No local answers or dates are uploaded. The partner sees only the selected topic.

Recorded responses are assisted lab events under curriculum IDs with the next review in one elapsed day. They are listed in Daily / review and remain separate from independent lab mastery. With local prioritization enabled, an answered transfer also reschedules an already-due collected card for one day. It never creates a card. Disabling the option clears the live preference list. Clearing browser data does not delete server evidence.

## Running the tests

On Node 24.24.0 the PGlite adventure and championship tests intermittently aborted inside V8 while unregistering optimized WebAssembly code. The full suite and the two affected test commands disable WebAssembly tier-up in the test process. This keeps the same database, fixtures, concurrency, timeouts and assertions. Production builds and server processes retain normal runtime settings.
