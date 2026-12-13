# Loading loop: program

The plan for the loop that makes the 3D home load faster, in the builder-loops style: a script owns the loop and
applies the rules; an agent only proposes and builds the next candidate; one change per candidate; keep it only if
it's clearly better and nothing else got worse; write everything down. Tracker: phase "Now · Loading speed" in
https://claude.ai/artifact/HagmDRP3qLPdJYgAC9DoVR.

## The problem

The meadow took 20 to 30 s to appear. About 18 MB downloaded one file after another before anything showed: the 500K
splats (7.9 MB, World Labs CDN), then a 30-frame wait and an environment-map render, then the 8K backdrop (9.9 MB).
Full resolution (69 MB) follows on desktop. The order is ours (`SplatWorldScene.tsx`), not Spark's.

## Score

| Metric | Mark | Role | Target |
|---|---|---|---|
| First 3D frame | `world:first-splat` | **Main score** | under 3 s on throttled Fast 4G |
| Photo on screen | `world:photo` | Guardrail, and a secondary win while above target | under 1 s on throttled Fast 4G |
| Full world | `world:full` | Guardrail; target judged on the real network | under 10 s on a real connection |
| Frame rate | 3 s of `requestAnimationFrame` after `full` | Guardrail | at least 55 fps on the MacBook |
| Arrival view | SSIM against the baseline's reference screenshot | Guardrail | no lower than the baseline's median less its noise |

Times are milliseconds from navigation start. Rules: `src/loading/decide.ts` (tested by `pnpm test`).

- **Keep** when every guardrail holds and either the first 3D frame improves by more than the noise, or it holds while
  the photo or full-world time (still above target) improves by more than the noise.
- **Noise** per metric: twice the median absolute deviation of the runs, never below a floor (200 ms for the main
  score). The margin between two results is the larger of their noises.
- **Stop** when the local target is met, after 12 candidates, or after 4 reverts in a row.

## Two kinds of run

- **Local, decides keep or revert.** `pnpm build`, then `node scripts/perf/load-bench.mts --label <candidate>`. A
  production build behind `scripts/perf/throttle-proxy.mts`, which slows everything (page, scripts, splats, backdrop)
  to Chrome's Fast 4G profile (9 Mbit/s × 0.9, 165 ms per request) and serves the world from
  `~/build/wildlabs-assets/worlds/` via `?assets=local` (localhost only). 5 runs, a fresh Chrome each.
- **Network, confirms every keep.** `node scripts/perf/load-bench.mts --mode network --label <candidate>`: the same
  build served on the Mac without the throttle, the splats and backdrop fetched from their real hosts (World Labs CDN,
  Vercel Blob) over the real internet, 3 runs. The world files are about 87 MB of the 89 MB a visit downloads, so this
  is where the network matters. Vercel previews sit behind Vercel login; `--url <deployment>` works once a protection
  bypass exists (Eric's call). A keep that is clearly worse on the network than the best confirmed result is flagged in
  `progress.md` and judged by Eric at the results PR; it is not reverted automatically, because the real network is
  too noisy to choose by.

Both run Google Chrome in a visible window on the Mac's GPU (headless Chrome draws splats in software) and block
PostHog so benchmark visits stay out of analytics. The Mac must stay awake.

## What may change (the candidates, in order)

One per candidate. Each is a commit on the loop branch; the loop runs the benchmark, then keeps the commit or reverts it.

Ordered by what the baseline showed (PR #37): loading is pure download time, one file after another, so fewer bytes
and priority come first and parallelism last.

1. **Lighter backdrop.** WebP instead of the 9.9 MB JPEG (the photo waits for it in full).
2. **Photo first, from the HTML.** A tiny blurred panorama in the server-rendered page (CSS or `<img>`, before any
   JavaScript), handing over to WebGL; cards lit from the photo, splats fading in, then the 8K.
3. **Smaller first download.** Start at 150K (2.4 MB) instead of 500K, then 500K, then full.
4. **Trimmed splats.** Drop splats beyond about 26 m from the files (they're downloaded, then hidden):
   `build-lod --within-dist=0,0,0,<26 / metricScale> --spz` on each resolution.
5. **Level of detail in the browser.** `SplatMesh({ lod: true })` on today's `.spz`; no new files.
6. **Paged `.rad` streaming.** `build-lod --quality --rad-chunked full_res.spz`, served from `/__assets/` locally and
   from Blob `candidates/` for network runs, loaded with `paged: true`.
7. **Parallel downloads.** Start the backdrop with the page instead of after the splats and the env-map wait. On a fixed
   pipe this moves the photo earlier and the first splat later, so it's last.

The 3 s first-3D-frame target on Fast 4G is a stretch goal (about 2.8 s passes before any splat matters, mostly
1.46 MB of JavaScript); the loop keeps the best result it reaches.

The agent may change `src/components/world/*`, `src/app/world/*`, `public/` and new files those need, and add
candidate assets under `~/build/wildlabs-assets/worlds/<world>/` or Blob `worlds/<world>/candidates/`.

## What stays fixed

- `scripts/perf/load-bench.mts`, `scripts/perf/throttle-proxy.mts` and `src/loading/decide.ts`. Every log line
  carries a hash of the three; a run whose hash differs from the baseline's is logged `invalid`.
- The marks in `src/components/world/loadMarks.ts` mean the same moments for every candidate.
- The reference screenshot (`~/build/wildlabs-assets/perf/loading/reference.png`), the viewport (1728 × 1117 at 2×)
  and the throttle profile.
- The `evals/loading/scores.jsonl` log: the benchmark appends; nobody edits it.

## Loop

1. Read `progress.md`, `failed-approaches.md` and the last lines of `scores.jsonl`.
2. Take the next candidate. Write its hypothesis in `progress.md` first.
3. Build it as one commit. `pnpm verify` must pass (tests, typecheck, lint, build).
4. Run the local benchmark. Exit 0 keeps the commit; exit 1 reverts it (`git revert --no-edit HEAD`) and adds a line to
   `failed-approaches.md`; exit 2 (invalid or broken) stops the loop and reports.
5. For a keep: push, run the network benchmark on the preview, note the result in `progress.md`.
6. Stop when the benchmark's `stop` field says so. Then re-run the best commit twice locally to rule out a lucky run,
   and open the results PR (scores table, before and after timings, arrival screenshots, failed approaches). Ready if
   the target is met, draft if not. Never merge.

## Sign-offs

Eric merges Stage 0 (this benchmark, the rules and the candidate list), then reviews the results PR. The look of the
photo-first reveal is his call there; the loop only scores its speed.

## Log line

```json
{"ts":"…","label":"parallel-downloads","mode":"local","baseline":false,"sha":"abc1234","dirty":false,"benchHash":"…","url":"http://127.0.0.1:3411/?assets=local","runs":[{"photoMs":9800,"firstSplatMs":9100,"readyMs":9800,"fullMs":82000,"fps":60,"similarity":0.97}],"summary":{"runs":5,"median":{},"noise":{}},"verdict":"keep","reasons":["photoMs improved, main score held"],"similarityMin":0.95,"stop":null}
```
