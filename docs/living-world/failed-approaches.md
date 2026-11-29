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
- **Reading Atlas depth EXRs through ffmpeg as `grayf32le`.** Every value clamps to 1. Decode `grayf16le` and convert
  the half floats yourself (`readDepth` in `scripts/living-world/atlas-ride.mts`). Evidence: s1-hero, Nov 27.
- **Atlas's y = 0 floor as the meadow's ground.** For the hero seed it sits 13.2 units below the camera while the
  grass is 2.5 below, so eye height from y = 0 buries the ride. Measure ground from the depth. Evidence: s1-hero.
- **Raising Atlas eye height 1.5 to 1.7 to stop the grass smear.** 7.00 against 7.25; the smear stays and El Capitan
  is cropped harder at the top. Evidence: `runs/atlas/s2-c2/draft-1/`, scores.jsonl round 2.
