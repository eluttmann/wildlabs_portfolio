# Grading rubric

The grader is a fresh subagent that has not seen the build. It scores each captured frame 1 to 10 on six criteria,
against the reference photos in `~/build/wildlabs-assets/references/yosemite/`. The weighted mean is computed by
`frameScore` in `src/living-world/score.ts`; criteria that can't be judged (aliveness on a single still) are graded
`null` and left out.

Be skeptical. A generous grader makes the loop keep changes that aren't better. When unsure between two grades, give
the lower one and say why.

| Criterion | Weight | 10 looks like | 4 looks like |
|---|---|---|---|
| **Fidelity** | 0.30 | El Capitan, Cathedral Rocks and the meadow match the references: shape, size, position and the line of the valley | A generic granite valley; El Capitan doubled, squashed or in the wrong place |
| **Coherence** | 0.20 | Across frames it stays the same place; things don't change identity as the camera moves | Landmarks morph or vanish between frames; the valley turns into somewhere else |
| **Quality** | 0.15 | Clean and stable: no warping, smears, floaters, melting trees or seams | Obvious warping, smeared foliage, broken geometry |
| **Aliveness** | 0.15 | Between frames, light, water, grass or trees move naturally | Frozen, or moving in a way that looks wrong |
| **Control** | 0.10 | The camera did what the input asked: forward progress on W, a right turn on the right arrow, the light changed after the prompt | Inputs ignored or reversed |
| **Direction** | 0.10 | The brief's look: quiet haze, natural late light, muted colour; no people, cars, text or fantasy | Oversaturated, dramatic, fantasy elements, people or text |

## How to grade

1. Look at the references first, then the frames in capture order.
2. Grade each frame. For aliveness and coherence, compare each frame with the one before it.
3. Return JSON: one object per frame with the six grades and a one-line reason for any grade of 6 or lower.

## Calibration anchors

Before each search round, re-grade the anchors in `evals/living-world/calibration.jsonl`. Real photos should score
highest, the current meadow world in the middle, Marble draft 1 lowest. If an anchor's score moves by more than the
noise margin (0.3), the grader has drifted: fix the prompt before trusting the round.
