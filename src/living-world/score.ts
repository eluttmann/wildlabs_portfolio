/**
 * Scores and the keep-or-revert rule for the search loop. A grader scores each captured frame against the rubric
 * (docs/living-world/rubric.md); a run's score is the weighted mean across its frames. A candidate is kept only if it
 * beats the best so far by more than the noise margin, measured by re-scoring the calibration anchors.
 */

export const CRITERIA = ["fidelity", "coherence", "quality", "aliveness", "control", "direction"] as const;
export type Criterion = (typeof CRITERIA)[number];

/** Fidelity and coherence lead: Claude scores craft well by default, so the rubric weights what it tends to miss. */
export const WEIGHTS: Record<Criterion, number> = {
  fidelity: 0.3,
  coherence: 0.2,
  quality: 0.15,
  aliveness: 0.15,
  control: 0.1,
  direction: 0.1,
};

/** One frame's grades, 1 to 10. A criterion that can't be judged from the frame (aliveness on a still) is null. */
export type FrameScore = Record<Criterion, number | null>;

export function frameScore(grades: FrameScore): number {
  let total = 0;
  let weight = 0;
  for (const criterion of CRITERIA) {
    const grade = grades[criterion];
    if (grade === null) continue;
    if (grade < 1 || grade > 10) throw new RangeError(`${criterion} grade ${grade} is outside 1 to 10`);
    total += grade * WEIGHTS[criterion];
    weight += WEIGHTS[criterion];
  }
  if (weight === 0) throw new RangeError("no criterion was graded");
  return total / weight;
}

export function runScore(frames: readonly FrameScore[]): number {
  if (frames.length === 0) throw new RangeError("a run needs at least one graded frame");
  return frames.reduce((sum, frame) => sum + frameScore(frame), 0) / frames.length;
}

export type Verdict = "keep" | "revert";

/** Keep the candidate only if it clears the best so far by more than the noise margin. Ties and noise revert. */
export function decide(best: number | null, candidate: number, noise: number): Verdict {
  if (best === null) return "keep";
  return candidate > best + noise ? "keep" : "revert";
}

/** Stop the search when the target is met, or when the last `patience` rounds produced no keep. */
export function shouldStop(history: readonly Verdict[], best: number | null, target: number, patience = 2): boolean {
  if (best !== null && best >= target) return true;
  const recent = history.slice(-patience);
  return recent.length === patience && recent.every((verdict) => verdict === "revert");
}
