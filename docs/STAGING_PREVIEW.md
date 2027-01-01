# Staging game invitations

Set the existing server-only `PRIVATE_PREVIEW=true` and `PREVIEW_ACCESS_HASH` (SHA-256 hex of a high-entropy invitation). Never prefix them with `VITE_`. Keep the digest secret too. Configure the verifier independently on the Vercel Preview environment and on a private Node staging service. No credentials belong in Git, fixtures, screenshots or frontend environment variables.

On Node, run `npm run build:all` before `npm run start:server`. The protected entry and flat Vite assets come from `dist`. Include the exact staging game origin in `ALLOWED_ORIGINS`. Node requires the existing production database, schema and origin settings as before. On Vercel, routing middleware applies the same invitation check before static delivery. Vercel's own Deployment Protection can require sign-in before application middleware runs.

1. Open the staging origin at `/?preview_key=<URL-encoded invitation>` over HTTPS. An authorized document request returns the game directly and sets the host-only `cv_preview` cookie. The page removes the invitation from the current history entry before loading the client. Redact query strings in upstream access logs. The initial URL can still appear in logs and shared links.
2. Return to the clean origin on the same browser. The HttpOnly, SameSite=Lax cookie carries an expiring signature, valid for eight hours. Production and Vercel also set Secure. An explicit invalid or duplicate query is rejected even with a valid cookie. The pass does not renew on use. Rotate the verifier to revoke passes.
3. Without credentials, the existing private gate returns 401. Missing or malformed required configuration fails closed. Health and allowed preflights remain available. The header-based preview flow still works. A preview pass alone cannot authenticate an account, issue a socket ticket or grant a reward.

Cookies never cross unrelated hosts. A separate protected realtime origin still needs its own existing preview authorization. A public game without private configuration continues through the public frontend. The API server does not expose a new public document route.

Run `node --no-wasm-tier-up --import tsx --test tests/preview-access.test.ts tests/multiplayer-private-preview.test.ts` for invitation, cookie, asset, expiry, middleware and original protocol checks.
