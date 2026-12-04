# J.A.R.V.I.S. — Personal AI Console (Vercel)

Static HUD console for the TryFlama gateway (93 models) + a same-origin streaming
relay. The gateway sends no CORS headers, so the browser talks to this app's own
/v1 and the function forwards to the gateway.

## Structure
- public/index.html — the console. Served statically; public/ is Vercel's default.
- api/relay.js — Node function. vercel.json rewrites /v1/* to it. Streams SSE,
  forwards Authorization, passes upstream errors through unchanged.
- vercel.json — output dir, rewrite, 300s function max duration.
- package.json — metadata only. Zero dependencies, nothing to install or build.

## Deploy
1. Push this folder to a GitHub repo created by a real `git push` (repos created
   only in the GitHub web UI have come out with corrupted git storage).
   Or skip GitHub: `npx vercel --prod` from this folder uploads directly.
2. vercel.com → Add New → Project → import. Framework preset: Other.
3. Build Command: empty. Install Command: empty. Output Directory: leave default
   (vercel.json sets public). If a value was previously saved there, clear it —
   dashboard values override vercel.json.
4. Deploy. Open the URL → SYSTEMS → paste tf_sk_... key → SAVE → send "ping".

## Post-deploy check
- Page loads with boot sequence and greeting.
- SYSTEMS → Base URL already reads https://<your-domain>/v1.
- Send "ping" → tokens stream, status strip shows STREAMING then LINK READY.
- SYNC → live model list arrives.

## Troubleshooting
- 401 missing_token → key field empty. 401 invalid_token → regenerate key.
- 404 relay: no upstream path resolved → vercel.json missing from repo root; add and redeploy.
- 404 on /v1/chat/completions → rewrite not applied; confirm vercel.json at root.
- 429 → upstream rate limit; wait, RETRY.
- Deploy rejects maxDuration 300 → lower to 60 in vercel.json.
- Cloning failed → the GitHub repo's git storage is broken; recreate via git push
  or deploy with `npx vercel --prod`.
