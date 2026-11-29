# Progress

Newest first. Each entry: what's done, what broke, what's next (2 to 4 lines).

## Nov 29, 2026 · Stage 2 prep fix round 1, Track A (Genie), no spend
- Fixed: one deadline per ride, from its grant: 15 s first-frame allowance + granted + 5 s grace (`RIDE_OVERHEAD_SECONDS`
  = 20 s). The watchdog cancels at it, the token expires at it, the ledger bills an open ride up to it, and a
  reservation only settles after it, so a client that skips /complete can't stream frames the ledger doesn't record,
  and no second ride is granted on top of a live one. The month cap holds back the 20 s, so visitor rides still can't
  pass $90 and evals can't pass $10.
- Billing now starts at the grant (the reservation's time carries over to the interaction), so slow Google calls are
  billed. Rides the ledger settles are cancelled at Google; a restarted server puts the watchdogs back for open rides.
  The eval script reads the ledger's bill when /complete returns none, never the page's own count.
- Effect on the pots: an eval ride still bills about 25 to 30 s; the $10 pot allows 3 full eval rides.

## Nov 29, 2026 · Stage 2 prep, Track A (Genie), no spend
- Done: `scripts/living-world/with-env.mjs` loads the main checkout's `.env.local` and runs a command with it (never
  prints values, rejects a missing command, exits with the child's code); eval and secrets scripts now use it.
- Billing is the server's clock: from the grant to complete or the watchdog, capped at granted + 5 s. The client's
  seconds are ignored; its complete only ends a ride early, and the server ends the interaction too. Open rides count
  at granted + 5 s, and one past that settles at the cap on the next read (billed to the day it ran in), so a crashed
  server can't lock a pot. The month cap keeps 5 s in hand so the grace can't overshoot it. 67 unit tests,
  `pnpm verify` and 8 Playwright tests pass.
- Note: this ledger is our own conservative estimate beside Google's billing, which stays authoritative. A full eval
  ride now bills about 25 s (setup counts), so the $10 pot allows 3 full eval rides (about $7.56). Next: a live ride.

## Nov 28, 2026 · Stage 1, Track A (Genie page)
- Done: `/spikes/genie` (keys, tilt or on-screen arrows, live prompts, countdown, calm fallback on the meadow still);
  `POST /api/genie/session` and `/complete` (404 on production, ledger in `~/build/wildlabs-assets/living-world/`,
  single-use token, watchdog); `scripts/living-world/genie-eval.mts` (dry run OK: 5 frames, EVAL_RIDE played in
  order, exit 2 when the eval budget is spent). A-1..A-6, G-1, G-2 pass: 56 unit tests, 8 Playwright tests.
- Changed: the ride clock starts at the first frame, not at setup (Genie takes 5 to 9 s and bills frames), so the
  18-second scripted ride fits its 20-second grant; the watchdog allows 15 s for the first frame, then grant + 5 s.
- Watch: Next 16.4.2 stops `next dev`/`next build` once to push its security upgrade when it sees an agent; test
  servers set `WILDLABS_TEST_SERVER=1` to turn that off (next.config.ts). The 16.4.5 upgrade is still pending.
- Not yet run live: no Genie call was made (Stage 1 has no spend). Next: one live eval ride to confirm the SDK calls
  and first-frame time, then the Stage 2 search. Before launch: a shared ledger store and a scheduled watchdog.

## Nov 27, 2026 · Stage 0 calibration
- Done: 20 openly licensed reference photos and 6 videos listed in
  `~/build/wildlabs-assets/references/yosemite/web-references.json`; 6 photos plus Eric's 4 downsized for the grader;
  the live meadow captured with Playwright. A fresh grader scored 8 anchors blind (`evals/living-world/calibration.jsonl`):
  real meadow photos 8.1 to 8.3, a real photo of the wrong place 6.5, today's meadow world 4.7, Marble draft 1 3.3,
  the meadow mid-load 1.5. The order is right and the gaps are far above the 0.3 noise margin. S0-5 passes.
- Watch: the Nano Banana hero still scored highest (8.5), above real photos that lose points for people in frame.
  The grader may favour polished, on-brief AI images; re-check this anchor every round.
- Baseline: today's meadow is 4.7, mostly for its smeared splat foreground, so the 7.5 target is a real bar.
- Also: `pnpm audit` shows three moderate Next.js advisories (16.4.2, fixed in 16.4.5); left for a separate upgrade.
- Next: Eric signs off on Stage 1 (build both tracks in parallel).

## Nov 27, 2026 · Stage 0
- Done: branch `feat/living-world`; `@google/genai` and Playwright (with Chromium) added; `pnpm test` and
  `pnpm verify`; cost guard, tilt mapping, scripted eval ride and keep-or-revert rule, 22 tests passing; spec,
  rubric, search plan and feature list written.
- Found: $3 a day buys 29.8 seconds of Genie, so the visitor cap is one 30-second ride a day.
- Next: gather reference photos and videos, calibrate the grader (S0-5), then Eric signs off on Stage 1.
