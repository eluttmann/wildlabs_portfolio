# Progress

Newest first. Each entry: what's done, what broke, what's next (2 to 4 lines). Evidence and reasoning live in the PRs,
not here: Stage 0 (benchmark, baselines, what they mean) is PR #37 (`gh pr view 37`).

## Dec 13, 2026 · Candidate 2: photo first, from the HTML
- Hypothesis: a still of the arrival view in the server-rendered page (300-byte blurred placeholder inline, 187 KB
  sharp WebP at high priority) puts a photo on screen in about 0.8 s on Fast 4G (one hand run: 789 ms) instead of
  15.5 s, with no JavaScript; it fades into the live world at `ready`. First 3D frame should hold (187 KB more on the
  pipe, about 0.2 s, inside the 0.5 s noise). Kept on the photo clause.

## Dec 13, 2026 · Candidate 1 kept: lighter backdrop
- WebP q85 backdrop (4.25 MB, was 9.9 MB JPEG), `6622b2d`. Local: photo 22.15 to 15.52 s, full 101.7 to 92.8 s, first
  3D frame held (10.67 s), similarity 0.998. Network confirmed: photo 3.43 s, full 7.86 s. Shipped ahead of the loop as
  PR #39. Re-baseline before it: 11.00 s / 22.15 s / 101.7 s (one run timed out, one disturbed and repeated).
- Next: candidate 2, photo first from the HTML.

## Dec 13, 2026 · Accidental A/A test: noise floors raised
- The `scores.jsonl` line labelled "lighter-backdrop" at sha `105eeee` is the baseline code, not candidate 1: the
  re-apply step failed (`git revert -q` isn't an option). Same build, 20 minutes later: first 3D frame 0.32 s slower,
  photo 0.72 s, full world 3.4 s, all beyond the old floors, so the rule reverted a no-op (and could keep one).
- Floors raised above that drift (first 3D frame 0.5 s, photo and ready 1 s, full 5 s); re-baselined; candidate 1
  re-applied with a check that the change is really in the code before benchmarking.

## Dec 13, 2026 · Referee fix and re-baseline
- Candidate 1 (backdrop as WebP q85, 4.25 MB) took the photo from 21.35 s to 15.46 s with the first 3D frame unchanged,
  then was reverted by the arrival-view guardrail: every changed pixel was on the bobbing, video-playing cards. The
  benchmark now hides the cards before its screenshot (frame rate still measured with them) and judges each mode from
  its latest baseline. Both baselines re-run; candidate 1 runs again on the fixed referee.

## Dec 13, 2026 · What the baseline means (read before proposing a candidate)
- All bandwidth, one file after another: each milestone gap equals one file's Fast 4G download (500K 7.8 s, backdrop
  9.8 s, full resolution 67.8 s). Win with fewer bytes and priority, not parallelism alone: on a fixed pipe, parallel
  downloads move the photo earlier but the first splat later, which the main-score guardrail may revert.
- About 2.8 s passes before any splat matters, mostly 1.46 MB of JavaScript before the first frame. A 3 s first 3D
  frame needs less JavaScript up front too, or a small first `.rad` chunk; 100K splats alone would land around 4 s.
- A photo under 1 s must come from the server-rendered HTML (5 KB), not from three.js, which waits for the JavaScript.
- The cards wait for the backdrop (`ready` = `photo`), so they appear at 21 s while the splats are up at 10.6 s.

## Dec 13, 2026 · Stage 0 baseline
- Local (throttled Fast 4G, 5 runs): first 3D frame 10.64 s, photo 21.35 s, full world 97.9 s, 79 fps, arrival
  similarity 0.992. Very steady: the main score's runs span 53 ms, so the noise margin sits at its 200 ms floor.
- Network (this build on the Mac, world files from the World Labs CDN and Blob, 3 runs): first 3D frame 2.05 s, photo
  4.09 s, full world 8.05 s. On today's connection the full world already meets its 10 s target; Fast 4G is the bar.
- Watch: frame rate swings 44 to 93 fps between identical runs (a 120 Hz display, cards' videos), so its noise margin
  is wide (28 fps). Network similarity (0.93) sits below the local reference because the real CDN files differ by a
  frame or two of card video; it's logged, not used to decide.
- Next: Eric merges Stage 0. Then the search, candidate 1: parallel downloads.

## Dec 13, 2026 · Stage 0 build
- Done: timing marks, `?assets=local`, the Fast 4G proxy, the benchmark, the rules (16 tests), this program.
- Broke and fixed: Chrome crashed on a second heavy visit in one browser (fresh Chrome per visit); the display slept
  mid-run and Chrome stopped drawing (caffeinate while running); input over the window turned the camera in one run
  (a `world:moved` mark; such runs are discarded and repeated). Vercel previews sit behind Vercel login, so network
  runs serve this build locally and fetch the world over the real internet.
- Tools: Rust 1.100.1 (Homebrew rustup, `/opt/homebrew/opt/rustup/bin`), Spark v2.3.1's `build-lod` built in
  `~/build/wildlabs-assets/tools/spark-2.3.1/rust/target/release/`. 500K splats to chunked `.rad` in 4.6 s.
