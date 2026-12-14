# Failed approaches

Don't retry these without new information. One line each: what, why it failed, where the evidence is.

- **Two benchmark visits in one Chrome.** The second heavy WebGL visit crashed the browser 2.6 s in. Each visit now
  launches its own Chrome. Evidence: Stage 0 smoke test, Dec 13.
- **Chrome DevTools network emulation as the throttle.** Not tried: it may not cover fetches from Spark's web workers,
  so the benchmark throttles at its own proxy instead.
- **Comparing arrival screenshots with the cards in them.** The cards bob and play video, so their pose depends on when
  they appeared: candidate 1 brought the photo 5.9 s sooner, left the world pixel-identical, and failed similarity
  (0.938) on the cards alone. The benchmark now hides the cards before its screenshot and re-baselined. Evidence:
  `scores.jsonl` line "lighter-backdrop" (Dec 13), diff in the results PR.
- **Parallel downloads (backdrop with the splats).** On a fixed pipe the first 3D frame came 4.0 s later (10.67 to
  14.62 s) and `ready` only 0.6 s sooner (15.52 to 14.90 s, inside the 1 s noise). It would lose even with `ready` as
  the main score. Evidence: `scores.jsonl` "parallel-downloads" (Dec 13), reverted.
