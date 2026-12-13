/**
 * The loading loop's benchmark (docs/loading/program.md). Opens the 3D home in Google Chrome from a cold cache several
 * times, reads the `world:*` timing marks (src/components/world/loadMarks.ts), the frame rate once the full world is
 * up, and an arrival screenshot, then applies the loop's rules (src/loading/decide.ts) and appends one line to
 * evals/loading/scores.jsonl. The agent proposing candidates must not edit this file, throttle-proxy.mts or decide.ts:
 * every line carries a hash of them, and a mismatch with the baseline's hash makes the run invalid.
 *
 * Local (keep-or-revert): a production build (`pnpm build` first) served through the Fast 4G proxy, assets from disk.
 *   node scripts/perf/load-bench.mts --label baseline --baseline
 *   node scripts/perf/load-bench.mts --label parallel-downloads
 * Network (confirmation): this build served on the Mac unthrottled, splats and backdrop from their real hosts over the
 * real internet (Vercel previews sit behind Vercel login); or `--url` a deployment that has the world:* marks.
 *   node scripts/perf/load-bench.mts --mode network --label baseline --baseline
 *
 * Chrome runs in a visible window on the Mac's GPU (headless Chrome renders splats in software); the Mac must stay awake.
 * Exit code: 0 keep or confirmed, 1 revert or not confirmed, 2 invalid or broken run.
 */
import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import { createHash } from "node:crypto";
import { appendFile, copyFile, mkdir, readFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { chromium, type Browser } from "playwright";
import { confirmed, decide, meetsNetworkTarget, shouldStop, summarize, type Run, type Summary, type Verdict } from "../../src/loading/decide.ts";
import { startProxy } from "./throttle-proxy.mts";

const ROOT = path.resolve(import.meta.dirname, "../..");
const VIEWPORT = { width: 1728, height: 1117 }; // 16-inch MacBook Pro, the review sheet's screen
const PROTECTED = ["scripts/perf/load-bench.mts", "scripts/perf/throttle-proxy.mts", "src/loading/decide.ts"];
const MARKS = ["photo", "first-splat", "ready", "full"] as const;

const { values } = parseArgs({
  options: {
    mode: { type: "string", default: "local" },
    // Network mode: "local" serves this build on the Mac unthrottled, with splats and backdrop from their real hosts
    // over the real internet (previews sit behind Vercel login); or a deployed URL that has the world:* marks.
    url: { type: "string", default: "local" },
    label: { type: "string" },
    baseline: { type: "boolean", default: false },
    runs: { type: "string" },
    port: { type: "string", default: "3410" },
    "proxy-port": { type: "string", default: "3411" },
    out: { type: "string", default: path.join(ROOT, "evals/loading/scores.jsonl") },
    shots: { type: "string", default: path.join(homedir(), "build/wildlabs-assets/perf/loading") },
    timeout: { type: "string", default: "180" },
    headless: { type: "boolean", default: false },
    "no-log": { type: "boolean", default: false },
  },
});

const mode = values.mode === "network" ? "network" : "local";
if (!values.label) throw new Error("--label is required (baseline, or the candidate's name)");
const label = values.label;
const runCount = Number(values.runs ?? (mode === "local" ? 5 : 3));
const reference = path.join(values.shots, "reference.png");

interface Line {
  ts: string;
  label: string;
  mode: "local" | "network";
  baseline: boolean;
  sha: string;
  dirty: boolean;
  benchHash: string;
  url: string;
  runs: Run[];
  summary: Summary;
  verdict?: Verdict["verdict"] | "invalid";
  reasons?: string[];
  similarityMin?: number;
  confirmed?: boolean;
  stop?: string | null;
}

async function benchHash() {
  const h = createHash("sha256");
  for (const f of PROTECTED) h.update(await readFile(path.join(ROOT, f)));
  return h.digest("hex").slice(0, 16);
}

const git = (...args: string[]) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8" }).trim();

async function readLines(): Promise<Line[]> {
  const text = await readFile(values.out, "utf8").catch(() => "");
  return text
    .split("\n")
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Line);
}

async function waitForHttp(url: string, seconds: number) {
  for (let i = 0; i < seconds * 4; i++) {
    const ok = await fetch(url).then((r) => r.ok, () => false);
    if (ok) return;
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(`${url} didn't answer within ${seconds} s`);
}

/** Mean structural similarity (8×8 windows, grayscale, 432 px wide) of two PNG screenshots, computed in Chrome. */
async function similarity(browser: Browser, a: Buffer, b: Buffer): Promise<number> {
  const page = await browser.newPage();
  try {
    return await page.evaluate(
      async ([a64, b64]) => {
        const W = 432;
        const gray = async (b64: string) => {
          const img = new Image();
          img.src = `data:image/png;base64,${b64}`;
          await img.decode();
          const H = Math.round((img.height / img.width) * W);
          const c = new OffscreenCanvas(W, H);
          const ctx = c.getContext("2d")!;
          ctx.drawImage(img, 0, 0, W, H);
          const d = ctx.getImageData(0, 0, W, H).data;
          const g = new Float64Array(W * H);
          for (let i = 0; i < g.length; i++) g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
          return { g, H };
        };
        const x = await gray(a64);
        const y = await gray(b64);
        const H = Math.min(x.H, y.H);
        const C1 = (0.01 * 255) ** 2;
        const C2 = (0.03 * 255) ** 2;
        let sum = 0;
        let n = 0;
        for (let by = 0; by + 8 <= H; by += 8) {
          for (let bx = 0; bx + 8 <= W; bx += 8) {
            let mx = 0, my = 0;
            for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
              const k = (by + j) * W + bx + i;
              mx += x.g[k];
              my += y.g[k];
            }
            mx /= 64;
            my /= 64;
            let vx = 0, vy = 0, cov = 0;
            for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
              const k = (by + j) * W + bx + i;
              vx += (x.g[k] - mx) ** 2;
              vy += (y.g[k] - my) ** 2;
              cov += (x.g[k] - mx) * (y.g[k] - my);
            }
            vx /= 63;
            vy /= 63;
            cov /= 63;
            sum += ((2 * mx * my + C1) * (2 * cov + C2)) / ((mx * mx + my * my + C1) * (vx + vy + C2));
            n++;
          }
        }
        return sum / n;
      },
      [a.toString("base64"), b.toString("base64")] as const,
    );
  } finally {
    await page.close();
  }
}

/** The view moved during a visit: real input reached the window, so the run doesn't count and is run again. */
class Disturbed extends Error {
  constructor() {
    super("disturbed: the view moved (mouse, trackpad or keyboard input reached the Chrome window)");
  }
}

/** One cold visit (fresh browser, empty cache). Returns timings and the arrival shot. */
async function visit(url: string, shot: string) {
  // A fresh Chrome per visit: a cold start in every sense, and a second heavy WebGL visit in one browser crashed it.
  const chrome = await chromium.launch({
    channel: "chrome",
    headless: values.headless,
    // A covered or background window must still draw at full speed.
    args: [
      `--window-size=${VIEWPORT.width},${VIEWPORT.height + 90}`,
      "--disable-background-timer-throttling",
      "--disable-renderer-backgrounding",
      "--disable-backgrounding-occluded-windows",
    ],
  });
  const context = await chrome.newContext({ viewport: VIEWPORT, deviceScaleFactor: 2 });
  // Keep benchmark visits out of the site's analytics.
  await context.route(/\/ingest\/|posthog\.com/, (r) => r.abort());
  const page = await context.newPage();
  try {
    await page.goto(url, { waitUntil: "commit" });
    await page.waitForFunction(() => performance.getEntriesByName("world:full", "mark").length > 0, null, {
      timeout: Number(values.timeout) * 1000,
      polling: 100,
    });
    const marks = await page.evaluate((names) => {
      const at = (n: string) => performance.getEntriesByName(`world:${n}`, "mark")[0]?.startTime ?? null;
      return Object.fromEntries(names.map((n) => [n, at(n)]));
    }, MARKS as unknown as string[]);
    // Frame rate over 3 s with the full world up (the canvas draws every animation frame).
    const fps = await page.evaluate(
      () =>
        new Promise<number>((resolve) => {
          let frames = 0;
          const t0 = performance.now();
          const tick = (t: number) => {
            frames++;
            if (t - t0 < 3000) requestAnimationFrame(tick);
            else resolve((frames * 1000) / (t - t0));
          };
          requestAnimationFrame(tick);
        }),
    );
    // Compare the world, not the cards: they bob and play video, so their pose depends on when they appeared and moves
    // with every timing change (a 6 s faster photo once failed this guardrail on the cards alone, Dec 13).
    await page.evaluate(() => window.dispatchEvent(new Event("world:hide-cards")));
    await page.waitForTimeout(500);
    const png = await page.screenshot({ path: shot });
    const moved = await page.evaluate(() => performance.getEntriesByName("world:moved", "mark").length > 0);
    if (moved) throw new Disturbed();
    const run: Omit<Run, "similarity"> = {
      photoMs: marks.photo,
      firstSplatMs: marks["first-splat"] as number,
      readyMs: marks.ready as number,
      fullMs: marks.full as number,
      fps,
    };
    return { run, png };
  } finally {
    await chrome.close();
  }
}

let server: ChildProcess | null = null;
let proxy: Awaited<ReturnType<typeof startProxy>> | null = null;
let browser: Browser | null = null;

// A sleeping or dimmed display stops Chrome drawing, so marks never fire (Stage 0, Dec 13): keep it awake while we run.
const awake = process.platform === "darwin" ? spawn("caffeinate", ["-d", "-i", "-w", String(process.pid)], { stdio: "ignore" }) : null;

try {
  const hash = await benchHash();
  const lines = await readLines();
  // Each mode is judged from its latest baseline on: a re-baseline (a fixed benchmark) starts a new series.
  const sinceBaseline = (m: "local" | "network") => {
    const i = lines.findLastIndex((l) => l.baseline && l.mode === m);
    return i < 0 ? [] : lines.slice(i);
  };
  const base = sinceBaseline(mode)[0];
  if (!values.baseline && !base) throw new Error(`no ${mode} baseline in ${values.out}: run with --baseline first`);

  let url = values.url;
  if (mode === "local" || url === "local") {
    const port = values.port;
    server = spawn("pnpm", ["exec", "next", "start", "-p", port, "-H", "127.0.0.1"], {
      cwd: ROOT,
      stdio: "ignore",
      detached: true, // its own process group, so the whole server stops with it
    });
    await waitForHttp(`http://127.0.0.1:${port}/`, 60);
    if (mode === "local") {
      proxy = await startProxy({ port: Number(values["proxy-port"]), upstream: `http://127.0.0.1:${port}` });
      url = `http://127.0.0.1:${values["proxy-port"]}/?assets=local`;
    } else {
      url = `http://127.0.0.1:${port}/`;
    }
  }

  // Similarity is plain 2D canvas maths: a headless browser is fine for it.
  browser = await chromium.launch({ channel: "chrome", headless: true });

  const dir = path.join(values.shots, `${new Date().toISOString().replace(/[:.]/g, "-")}-${mode}-${label}`);
  await mkdir(dir, { recursive: true });

  // The local baseline's first visit becomes the reference screenshot every later run is compared with.
  if (values.baseline && mode === "local") {
    await visit(url, reference).catch(() => visit(url, reference)); // one retry, also for a disturbed visit
    console.error(`reference screenshot: ${reference}`);
  }
  const ref = await readFile(reference).catch(() => null);
  if (!ref) throw new Error(`no reference screenshot at ${reference}: run a local --baseline first`);

  const runs: Run[] = [];
  let failures = 0;
  let disturbed = 0;
  for (let i = 0; i < runCount; i++) {
    try {
      const { run, png } = await visit(url, path.join(dir, `run-${i + 1}.png`));
      runs.push({ ...run, similarity: await similarity(browser, ref, png) });
      console.error(`run ${i + 1}: ${JSON.stringify(runs.at(-1))}`);
    } catch (e) {
      if (e instanceof Disturbed && disturbed < 3) {
        disturbed++;
        console.error(`run ${i + 1} ${e.message}; running it again`);
        i--;
        continue;
      }
      failures++;
      console.error(`run ${i + 1} failed: ${(e as Error).message.split("\n")[0]}`);
      if (failures > 1) throw new Error("two runs failed; not scoring this candidate");
    }
  }

  const summary = summarize(runs);
  const line: Line = {
    ts: new Date().toISOString(),
    label,
    mode,
    baseline: values.baseline,
    sha: git("rev-parse", "--short", "HEAD"),
    dirty: git("status", "--porcelain").length > 0,
    benchHash: hash,
    url,
    runs,
    summary,
  };

  let code = 0;
  const localBase = mode === "local" && values.baseline ? line : sinceBaseline("local")[0];
  const similarityMin = localBase
    ? localBase.summary.median.similarity - localBase.summary.noise.similarity
    : 0;

  if (!values.baseline && base && base.benchHash !== hash) {
    line.verdict = "invalid";
    line.reasons = [`benchmark files changed since the baseline (${base.benchHash} → ${hash})`];
    code = 2;
  } else if (mode === "local") {
    const local = sinceBaseline("local").filter((l) => l.mode === "local" && !l.baseline && l.verdict !== "invalid");
    const kept = [base, ...local.filter((l) => l.verdict === "keep")].filter(Boolean) as Line[];
    const best = values.baseline ? null : kept.at(-1)!.summary;
    const v = decide(best, summary, similarityMin);
    line.verdict = v.verdict;
    line.reasons = v.reasons;
    line.similarityMin = similarityMin;
    const verdicts = [...local.map((l) => l.verdict as Verdict["verdict"]), ...(values.baseline ? [] : [v.verdict])];
    line.stop = shouldStop(verdicts, v.verdict === "keep" ? summary : best!, similarityMin);
    code = v.verdict === "keep" ? 0 : 1;
  } else {
    const net = sinceBaseline("network").filter((l) => l.mode === "network" && (l.baseline || l.confirmed));
    line.confirmed = values.baseline ? true : confirmed(net.at(-1)?.summary ?? null, summary);
    line.reasons = [meetsNetworkTarget(summary) ? "full world under 10 s on this network" : "full world not yet under 10 s on this network"];
    code = line.confirmed ? 0 : 1;
  }

  if (!values["no-log"]) {
    await mkdir(path.dirname(values.out), { recursive: true });
    await appendFile(values.out, `${JSON.stringify(line)}\n`);
  }
  await copyFile(path.join(dir, "run-1.png"), path.join(dir, "arrival.png")).catch(() => {});
  console.log(JSON.stringify({ label, mode, verdict: line.verdict, confirmed: line.confirmed, stop: line.stop, reasons: line.reasons, median: summary.median, noise: summary.noise, shots: dir }));
  process.exitCode = code;
} catch (e) {
  console.error((e as Error).message);
  process.exitCode = 2;
} finally {
  awake?.kill();
  await browser?.close();
  proxy?.close();
  if (server?.pid) {
    try {
      process.kill(-server.pid);
    } catch {}
  }
}
