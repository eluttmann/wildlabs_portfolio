# Living home world: spec

The 3D home becomes a ride through El Capitan Meadow that feels alive. Two engines, tested in parallel and joined at
the end:

- **Atlas (on-rails flythrough).** World Labs Atlas renders a camera path we design along the meadow's bike path.
  Visitors watch it; it costs nothing per visit. It's the default background.
- **Genie 4 (free-roam).** Google's live world model, started from the meadow. Visitors steer with W/A/S/D and the
  arrow keys, or by tilting their phone, and type prompts that change the light or weather. About 10 cents a second,
  so it sits behind a capped "take the handlebars" button.

The handoff joins them: the last Atlas frame seeds the Genie session, so the world comes alive where the visitor is.

Research behind this: `~/build/wildlabs-assets/research/reports/Drivable world models for web.md` (section
"Refresh, Nov 26, 2026"). Process: Eric's Agent Build Playbook and the Nov 27 loops and graphs notes.

## The graph

```
Stage 0  spec, rubric, eval harness, calibration                      (this PR, no API spend)
Stage 1  A. Genie page   ∥   B. Atlas path tool                       build, done = pnpm verify, grader, ≤ 3 rounds
Stage 2  A. Genie search ∥   B. Atlas search                          score, keep or revert, capped spend
Stage 3  C. handoff: Atlas last frame seeds Genie                     continuity score, then ship
```

Eric signs off between stages; Stage 2 is the first that spends money.

## State on disk

| What | File |
|---|---|
| Acceptance criteria and their status | `docs/living-world/feature_list.json` |
| What happened, what's next | `docs/living-world/progress.md` |
| Approaches that failed, so no one retries them | `docs/living-world/failed-approaches.md` |
| How frames are graded | `docs/living-world/rubric.md` |
| The search loop's plan | `docs/living-world/program.md` |
| Every graded run | `evals/living-world/scores.jsonl` |
| Grader calibration | `evals/living-world/calibration.jsonl` |
| Reference photos and videos (outside git) | `~/build/wildlabs-assets/references/yosemite/` |
| Cost guard, tilt mapping, scripted ride, keep-or-revert | `src/living-world/*.ts`, tested by `pnpm test` |

## Definition of done

- `pnpm verify` exits 0 (unit tests, typecheck, lint, build).
- Every `feature_list.json` item passes, with evidence: the command run, its output, screenshots or frames.
- No API key in the browser, in logs or in git. Spikes stay off production.
- Spend stays inside the caps below, logged per run.

## Budgets

| Pot | Cap | Where it's enforced |
|---|---|---|
| Genie evals (Stages 2 and 3) | $10 in total, 20-second scripted rides | `EVAL_CAPS` in `src/living-world/cost.ts` |
| Atlas evals | $5 in total | Spend log `runs/atlas/spend.json` and `decideAtlasOperation` in `src/living-world/atlas-spend.ts`; reconciled against the Atlas Usage page (no balance API) |
| Visitor rides (after launch) | $90 a month, one 30-second ride a day, 30 seconds per ride | `VISITOR_CAPS`, plus Google's $100 project cap |

## Stop rules

- A track passes when its acceptance criteria pass and its search score reaches the target (7.5).
- Build: at most 3 fix rounds, then stop and report what was tried.
- Search: stop at the target, after 2 rounds with no keep, or when the budget is spent.
