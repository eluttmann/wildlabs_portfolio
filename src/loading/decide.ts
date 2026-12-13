/**
 * The loading loop's rules, in code so no agent can bend them (docs/loading/program.md).
 *
 * One benchmark run measures the 3D home from a cold cache. A candidate is run several times and summarized by the
 * median of each metric, with a noise margin from the spread of its runs. `decide` keeps a candidate only when it
 * beats the best so far by more than the noise and every guardrail holds; `shouldStop` ends the loop.
 */

/** One cold-cache visit. Times are milliseconds from navigation start; `photoMs` is null when no photo was shown. */
export interface Run {
  photoMs: number | null;
  firstSplatMs: number;
  readyMs: number;
  fullMs: number;
  /** Frames per second over a few seconds once the full world is on screen. */
  fps: number;
  /** Structural similarity (0 to 1) of the settled arrival view to the baseline's reference screenshot. */
  similarity: number;
}

export type Metric = keyof Run;

export interface Summary {
  runs: number;
  median: Run;
  noise: Record<Metric, number>;
}

/**
 * The phase's exit criteria (tracker, "Now · Loading speed"). First 3D frame is the main score. The full-world time
 * is judged on the real network (`confirmed`): on throttled Fast 4G (about 1 MB/s) today's 69 MB full-resolution file
 * alone takes over a minute, so there it is a guardrail that must not get worse.
 */
export const TARGET = { firstSplatMs: 3000, photoMs: 1000, fullMs: 10000, fps: 55 } as const;

/**
 * The smallest change that counts, whatever the runs' spread. Runs within one session agree to tens of milliseconds,
 * but the same build measured 20 minutes apart drifted 0.32 s (first 3D frame), 0.72 s (photo) and 3.4 s (full world)
 * on Dec 13 (an accidental A/A test), so the floors sit above that drift.
 */
export const FLOOR: Record<Metric, number> = {
  photoMs: 1000,
  firstSplatMs: 500,
  readyMs: 1000,
  fullMs: 5000,
  fps: 3,
  similarity: 0.01,
};

/** The loop stops after this many candidates, or this many reverts in a row. */
export const MAX_TRIES = 12;
export const MAX_REVERTS_IN_A_ROW = 4;

export function median(xs: number[]): number {
  if (!xs.length) throw new RangeError("median of nothing");
  const s = [...xs].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Median absolute deviation: a spread that one stray run can't blow up. */
export function mad(xs: number[]): number {
  const m = median(xs);
  return median(xs.map((x) => Math.abs(x - m)));
}

const METRICS: Metric[] = ["photoMs", "firstSplatMs", "readyMs", "fullMs", "fps", "similarity"];

export function summarize(runs: Run[]): Summary {
  if (!runs.length) throw new RangeError("no runs to summarize");
  const med = {} as Run;
  const noise = {} as Record<Metric, number>;
  for (const k of METRICS) {
    const xs = runs.map((r) => r[k]);
    if (k === "photoMs" && xs.some((x) => x === null)) {
      // A photo that didn't show in every run didn't reliably show.
      med.photoMs = null;
      noise.photoMs = FLOOR.photoMs;
      continue;
    }
    const nums = xs as number[];
    (med as unknown as Record<Metric, number>)[k] = median(nums);
    noise[k] = Math.max(FLOOR[k], 2 * mad(nums));
  }
  return { runs: runs.length, median: med, noise };
}

export interface Verdict {
  verdict: "keep" | "revert";
  reasons: string[];
}

const margin = (a: Summary, b: Summary, k: Metric) => Math.max(a.noise[k], b.noise[k]);

/** Lower is better for times; higher for fps and similarity. */
function better(best: Summary, cand: Summary, k: Metric): boolean {
  const b = best.median[k];
  const c = cand.median[k];
  if (c === null) return false;
  if (b === null) return true; // A photo now shows where none did.
  return k === "fps" || k === "similarity" ? c > b + margin(best, cand, k) : c < b - margin(best, cand, k);
}

function worse(best: Summary, cand: Summary, k: Metric): boolean {
  const b = best.median[k];
  const c = cand.median[k];
  if (b === null) return false;
  if (c === null) return true; // The photo stopped showing.
  return k === "fps" || k === "similarity" ? c < b - margin(best, cand, k) : c > b + margin(best, cand, k);
}

/**
 * Keep when every guardrail holds and either the main score (first 3D frame) improves beyond the noise, or it holds
 * steady while a timing still above its target (photo, full world) improves beyond the noise. The second clause lets
 * a photo-first arrival win on what the visitor sees first. `similarityMin` comes from the baseline's own spread.
 */
export function decide(best: Summary | null, cand: Summary, similarityMin: number): Verdict {
  if (!best) return { verdict: "keep", reasons: ["baseline"] };
  const reasons: string[] = [];

  if (cand.median.similarity < similarityMin) {
    reasons.push(`arrival view changed: similarity ${cand.median.similarity.toFixed(3)} < ${similarityMin.toFixed(3)}`);
  }
  for (const k of ["photoMs", "fullMs", "fps"] as const) {
    if (worse(best, cand, k)) reasons.push(`guardrail ${k} got worse`);
  }
  if (worse(best, cand, "firstSplatMs")) reasons.push("main score firstSplatMs got worse");
  if (reasons.length) return { verdict: "revert", reasons };

  if (better(best, cand, "firstSplatMs")) return { verdict: "keep", reasons: ["firstSplatMs improved"] };

  const behind = (k: "photoMs" | "fullMs") => best.median[k] === null || (best.median[k] as number) > TARGET[k];
  for (const k of ["photoMs", "fullMs"] as const) {
    if (behind(k) && better(best, cand, k)) return { verdict: "keep", reasons: [`${k} improved, main score held`] };
  }
  return { verdict: "revert", reasons: ["no improvement beyond the noise"] };
}

/** The throttled (local) target. The full-world target is checked on the real network by `meetsNetworkTarget`. */
export function meetsTarget(s: Summary, similarityMin: number): boolean {
  const m = s.median;
  return (
    m.firstSplatMs < TARGET.firstSplatMs &&
    m.photoMs !== null &&
    m.photoMs < TARGET.photoMs &&
    m.fps >= TARGET.fps &&
    m.similarity >= similarityMin
  );
}

/** The full world on a real connection. */
export function meetsNetworkTarget(s: Summary): boolean {
  return s.median.fullMs < TARGET.fullMs;
}

/**
 * A network run confirms a local keep when the real network isn't worse than the best real-network result by more
 * than the noise. Real networks are too noisy to choose by; they only catch a local win that doesn't survive them.
 */
export function confirmed(bestNetwork: Summary | null, candNetwork: Summary): boolean {
  if (!bestNetwork) return true;
  return !worse(bestNetwork, candNetwork, "firstSplatMs") && !worse(bestNetwork, candNetwork, "fullMs");
}

export type StopReason = "target" | "tries" | "stalled";

/** `verdicts` are the candidates' verdicts in order, baseline excluded; `best` is the best kept summary. */
export function shouldStop(verdicts: Verdict["verdict"][], best: Summary, similarityMin: number): StopReason | null {
  if (meetsTarget(best, similarityMin)) return "target";
  if (verdicts.length >= MAX_TRIES) return "tries";
  const tail = verdicts.slice(-MAX_REVERTS_IN_A_ROW);
  if (tail.length === MAX_REVERTS_IN_A_ROW && tail.every((v) => v === "revert")) return "stalled";
  return null;
}
