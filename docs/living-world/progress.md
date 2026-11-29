# Progress

Newest first. Each entry: what's done, what broke, what's next (2 to 4 lines).

## Nov 29, 2026 · Stage 2 search and Stage 3 handoff, Track A (Genie), $7.56 spent
- Done: grader re-calibrated (calibration-2: anchor order holds, noise margin 0.4, spread 0.2). Three live eval
  rides, graded by a fresh grader: baseline 7.08 (kept, fidelity at least 6 on every frame), world prompt naming the
  real geography 6.53 (reverted), concrete sunset mid-ride prompt 6.80 (reverted). First frame 6.7 to 7.2 s, so A-7
  passes; A-8 fails (7.08 is short of 7.5). The `--ride-prompt` flag on `genie-eval.mts` is committed.
- Broke: nothing in the code. Genie keeps El Capitan for the first frames, then invents a generic right-hand wall
  after the turn (fidelity 5 to 6); mid-ride light prompts barely register (control 4 to 5); motion is camera only
  (aliveness 5 to 6). The $10 eval pot ran out after 3 rides, so candidates 4 and 5 (a real-photo seed) and the
  Stage 3 handoff ride (seeded from the Atlas clip's last frame) were refused by the budget check with $0 spent.
- Next: Eric decides whether to raise `EVAL_CAPS.monthUsd` (about $13 buys one more ride, $18 three) or wait for the
  December reset. Then run `s2-c4-seed-photo` and `s3-atlas-handoff`; both seeds are ready in their run folders.

### Spend reconciliation (Track A)
Our ledger is a conservative estimate kept beside the providers' own billing, which stays authoritative. It bills
each ride by our server's clock from grant to close, so it should read at or a little above Google's figure.

| | Our log | Check on the provider |
|---|---|---|
| Genie (Google) | 3 rides, 75.0 s, $7.56 (`~/build/wildlabs-assets/living-world/genie-eval-ledger.json`) | Google AI Studio spend page, project "world portfolio" |
| Atlas (World Labs) | $0 from this track (Stage 3 reused the Atlas track's existing clip) | World Labs credits page; Atlas spend is in `runs/atlas/spend.json` |

Provider figures lag (Google's by about ten minutes, sometimes longer), so compare a day later. If Google shows
more than $7.56 for Nov 29, our clock is under-billing and the caps need more headroom.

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

## Nov 29, 2026 · Responsiveness test (after Eric's ride felt sluggish)
- Changed: live frames shown without the browser's call-style buffering (jitterBufferTarget 0 via the SDK's
  onPeerConnection), a brisk-pace world prompt in place of "Calm", WebRTC stats in the eval (`rtc` in meta.json).
- Ride s4-responsive-1 ($2.56): round trip 27–32 ms, frame buffering 25–75 ms, 24 fps, no drops or freezes. Forward
  motion while holding W about 10% more than the calm baseline. Our side adds about 0.1 s; the rest is Genie's own
  0.2–0.5 s response to keys (Google's figure) and its pacing.
- Eval budget raised from $10 to $13 for this one ride; ledger now about $10.12 of it.
- Next: Eric re-rides to judge the feel; consider instant local feedback on key press to mask Genie's lag.
