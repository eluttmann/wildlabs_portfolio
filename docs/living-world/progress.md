# Progress

Newest first. Each entry: what's done, what broke, what's next (2 to 4 lines).

## Nov 29, 2026 · Stage 2 prep, Track B (Atlas spend log)
- Done: `src/living-world/atlas-spend.ts` (12 tests): each Atlas operation appends records to `runs/atlas/spend.json`
  before submission (at its worst case), once submitted (operation id) and after (reported credits, or the estimate
  kept and marked). Failed and pose operations count. The $5 guard refuses when the logged total plus the next worst
  case passes $5; renders go to their own `draft-N/` or `final-N/` folders. Both Stage 1 poses backfilled: $0.25 logged.
- Found: Atlas has no balance the CLI or API can read. billing.md puts balances in Settings → Developer Platform and
  spend on the Usage page (minutes late); operations report no cost; no atlasGenerate or pose rate is published.
  So there is no balance before and after: reconcile with `atlas-spend.mts reconcile <entry> <usd> "<note>"`.
- Next: read the pose and atlasGenerate rates off the platform rate card, reconcile the two poses, then `--draft`.

## Nov 27, 2026 · Stage 1 Track B (Atlas path tool)
- Done: `src/living-world/camera-path.ts` (14 tests): waypoints → one rub camera per frame at 24 fps, constant speed,
  eye height above the local ground, 4-unit look-ahead, 5 eval frames at 10–90%; a $5 Atlas pot guard in `cost.ts`.
  `scripts/living-world/atlas-ride.mts` reprojects the panorama seed to a 90° pinhole view, poses it, writes the
  request and a top-down plot; `--render`/`--draft` are built but unrun. B-1, B-2, G-1 pass.
- Found: Atlas's y = 0 floor sits 13.2 units below the hero camera, but the grass is 2.5 below it, so the path
  measures ground from the depth. Default 1.5 opens about 1 unit below the photo; `--height posed` opens on it.
  Hero beats Eric's meadow photo as a seed: same view, no people. No published atlasGenerate rate yet.
- Next: Stage 2 sets `--usd-estimate` from the platform rate card, renders a `--draft`, then the 9-second clip.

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
