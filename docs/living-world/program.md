# Search plan (Stage 2)

The research plan for the search loop, in the autoresearch style: change one thing, score it the same way every
time, keep it only if it's clearly better, write everything down.

## Objective

Highest run score (`runScore` in `src/living-world/score.ts`) for each engine, graded with `rubric.md`. Target 7.5.

## What may change

| Atlas | Genie |
|---|---|
| Seed image (meadow still, a cleaned photo, a panorama crop) | Seed image (same choices, resized to 1280×720 JPEG, under 48 KB for WebRTC) |
| Camera path: waypoints along the bike path, eye height (1.2 to 1.7 m), speed, look-ahead | World prompt wording |
| Clip length (8 to 10 seconds) | Mid-ride prompt wording |

One change per candidate, so a score change has one cause.

## What stays fixed

- **Atlas:** the same 5 frame positions along the path (10%, 30%, 50%, 70%, 90%).
- **Genie:** the scripted ride in `src/living-world/eval-ride.ts` (same keys, timings, prompt and capture moments).
- The rubric, the grader prompt and the references.

## Loop

1. Re-grade the calibration anchors. If they drift past 0.3, stop and fix the grader.
2. Propose a candidate (one change from the best so far). Log the hypothesis first.
3. Run it, capture frames, grade them.
4. `decide(best, candidate, 0.3)`: keep or revert. Append to `evals/living-world/scores.jsonl`.
5. Stop when `shouldStop` says so, or the budget is spent.

## Budget

Genie: `EVAL_CAPS`, $10 in total. Atlas: $5 in total, every operation (pose, draft, final,
failed) logged before and after in `runs/atlas/spend.json` and refused if the logged total plus its worst case passes
$5 (`src/living-world/atlas-spend.ts`). Atlas exposes no balance to the CLI or API, so estimates are reconciled
against the platform's Usage page with `scripts/living-world/atlas-spend.mts reconcile`.

## Log line

```json
{"ts":"2026-11-28T10:00:00Z","engine":"genie","round":1,"candidate":"seed=meadow-still","change":"baseline","frames":["…"],"grades":[{}],"score":6.4,"best":null,"verdict":"keep","usd":2.02,"notes":"El Capitan held; turn read as a pan"}
```
