# Failed approaches

Don't retry these without new information. Add one line each: what, why it failed, where the evidence is.

- **A wide photo sent to Marble as a single image.** Marble squeezed it into the front 60 degrees and invented the
  rest; El Capitan appeared three times. Evidence: `docs/renders/LOG.md`, draft 1.
- **Decart Oasis 3 for the Yosemite ride.** It's a road-driving simulator, reachable only from Python over gRPC; the
  browser SDK covers the Lucy models. Evidence: research report, "Updates after Oct 27".
- **Marble worlds as the living layer.** They're static: the camera moves, the world doesn't. They stay as the
  stable 3D home; aliveness comes from Genie. Evidence: research report.
- **Odyssey through its API.** Odyssey-3 is in the API but gated, with no self-serve key. The consumer site is
  excellent for a look test only.
- **`node --env-file` to start `next dev`.** Next rejects it; use `scripts/living-world/with-env.mjs` instead.
  Evidence: Stage 2 prep, Nov 29 progress entry.
- **Naming the real valley geography in the Genie world prompt.** Genie follows the seed, not the words: the wall
  revealed after the right turn stayed generic and the score fell from 7.08 to 6.53. Evidence: `s2-c2-prompt-geo`,
  scores.jsonl round 2.
- **Mid-ride prompt wording for time of day.** "Golden hour" and a concrete sunset both left control at 4 to 5 on
  frame 5: the sun stays high and the sky blue; the score fell to 6.80. Evidence: frame 5 of `s2-c1-baseline` and
  `s2-c3-ride-prompt`, scores.jsonl round 3.
