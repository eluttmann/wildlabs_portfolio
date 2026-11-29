# Progress

Newest first. Each entry: what's done, what broke, what's next (2 to 4 lines).

## Nov 29, 2026 · Stage 2, Track B (Atlas drafts, round 1 to 3)
- Done: three 22-camera drafts on the hero seed, each changing one thing, pose reused from s1-hero (no new pose
  charge). Scores (`score.ts`, noise margin 0.4 from calibration-2): s2-c1 baseline 7.25 keep; s2-c2 `--height 1.7`
  7.00 revert; s2-c3 straight waypoints `[[0,0],[0,14],[0,28]]` 7.76 keep, fidelity 8 on every frame. B-4 passes on
  the draft. Frames: `~/build/wildlabs-assets/living-world/runs/atlas/s2-c{1,2,3}/draft-1/`.
- Broke: the graders disagree on s2-c3. The run's in-session grader gave it 7.25 (fidelity 7 throughout), above the
  noise margin from the 7.76 recorded here. Both agree the foreground grass smears (quality 6 to 7), the light is
  flat midday haze, not late light, and Cathedral Rocks barely read. The Marble balance did not move (6,880 before
  and after s2-c1), so Atlas does not draw on it.
- Not done: B-3 needs the 216-camera 9-second final (at least $2.16 worst case) and reconciliation. Spend below.
- Next: Eric reconciles the five Atlas operations on the Usage page, then a final render of s2-c3, re-scored by a
  fresh grader. If it holds, try a start offset right (`[[2,0],[2,14],[-2,28]]`) or `--look-ahead 8` for the crop.

### Spend reconciliation
We keep our own ledger beside each provider's, because neither provider reports a cost per operation to us.
Our figures are worst-case estimates; the provider's page is the bill. Provider figures lag by minutes to hours,
so check them after a gap, not right after a run.

| Track | Our log | Logged | Where to check |
| --- | --- | --- | --- |
| Atlas (this branch) | `runs/atlas/spend.json` | $1.75 of $5, all estimated: poses s1-hero, s1-meadow at $0.125 each; drafts s2-c1, s2-c2, s2-c3 at $0.50 each | World Labs platform, Settings → Usage (credits page). Not the Marble balance. |
| Genie (feat/living-world-genie) | Genie ride ledger, `runs/genie/` | Kept on that branch | Google AI Studio, spend page, project "world portfolio" |

To reconcile an Atlas entry: `node scripts/living-world/atlas-spend.mts reconcile <entry> <usd> "<note>"`, one per
operation id in spend.json (s1-hero/pose, s1-meadow/pose, s2-c1/draft-1, s2-c2/draft-1, s2-c3/draft-1). If the Usage
page total is above $1.75, raise the draft estimate before the final.

## Nov 29, 2026 · Stage 2 prep, Track B (spend guard fixes)
- Done: the guard refuses a worst case of 0 or below a floor, which is the larger of $0.125 and $0.01 a frame (a draft
  $0.22, a final $2.16). program.md, Budget, says where these figures come from. A lock file stops two runs from
  both passing the guard. A missing spend.json fails closed when run folders show spend. Credits are read only from
  explicit cost fields, never from a balance. The $0.125 pose figure is now labelled an assumption.
- Found: the Marble World API balance (`GET /marble/v1/credits`, free) reads 6,880 credits. That is the same as after
  the last Marble generation on Oct 30 (docs/renders/LOG.md), even though both Atlas poses ran since then. Atlas
  operations are typed `wlt.marble.v2` with surface `DEVELOPER_API`. So either Atlas draws on a separate balance
  (billing.md puts it under Settings → Developer Platform) or the poses cost nothing. Not settled. `runTracked` now
  logs `marbleCreditsBefore`/`After` on every operation when `WORLD_LABS_API_KEY` is loaded, so the first draft settles
  it. If the balance drops by the draft's cost, use it for reconciliation in place of the Usage page.
- Not done: reconciling the two s1 poses against the Usage page needs a browser sign-in, which an unattended run
  can't do. Both still count at the $0.125 assumption.
- Flag for Eric: `next build` stopped with a SecurityFatalError saying Next 16.4.2 has a known vulnerability, twice so far. The
  re-run passed both times. Upgrading the framework needs your sign-off, so it is out of scope for this branch.
- Next: Eric reads the pose and atlasGenerate rates in Settings → Usage, reconciles s1-hero/pose and s1-meadow/pose,
  then runs a `--draft` with `--usd-estimate` from the rate card (at least $0.22).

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
