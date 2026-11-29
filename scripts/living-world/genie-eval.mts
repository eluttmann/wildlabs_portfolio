// Genie eval ride: one scripted 20-second ride through /spikes/genie, frames saved for the grader.
//
//   node scripts/living-world/with-env.mjs node scripts/living-world/genie-eval.mts \
//     [--seed <16:9 JPEG under 48 KB>] [--prompt <world prompt>] [--ride-prompt <mid-ride prompt>] [--run-id <id>] [--dry-run] [--port 3218]
//
// Starts `next dev` on its own port (stopped at the end), opens /spikes/genie?eval=1 in headless Chromium, presses
// Start, and from the first frame plays EVAL_RIDE exactly, screenshotting the video at EVAL_CAPTURES_MS into
// ~/build/wildlabs-assets/living-world/runs/genie/<run-id>/frame-1..5.png, then writes meta.json. Spends from the
// eval ledger (EVAL_CAPS, $10 in total) and exits 2 without starting when that budget is spent. --dry-run mocks
// Genie in the page (no Google call, no spend) to check the harness end to end. `usd` in meta.json is what the
// server billed by its own clock (at most the ride's deadline: 15 s first-frame allowance + granted + 5 s), not the
// page's streamed seconds.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import path from "node:path";
import { parseArgs } from "node:util";
import { chromium, type Page } from "playwright";
import { installFakeGenie } from "../../e2e/genie-fake.ts";
import { decideRide, EVAL_CAPS, genieCostUsd } from "../../src/living-world/cost.ts";
import { EVAL_CAPTURES_MS, EVAL_RIDE, EVAL_WORLD_PROMPT } from "../../src/living-world/eval-ride.ts";
import { evalTimeline } from "../../src/living-world/eval-timeline.ts";
import {
  billedSecondsFor,
  capsWithGrace,
  createFileLedgerStore,
  EVAL_LEDGER_PATH,
  RIDE_OVERHEAD_SECONDS,
  spendSoFar,
} from "../../src/living-world/ledger.ts";
import { checkSeed } from "../../src/living-world/seed.ts";
import { startDevServer } from "./dev-server.mts";

const { values } = parseArgs({
  options: {
    seed: { type: "string" },
    prompt: { type: "string", default: EVAL_WORLD_PROMPT },
    // Replaces the text of EVAL_RIDE's mid-ride prompt step only; timing and every other step stay fixed.
    "ride-prompt": { type: "string" },
    "run-id": { type: "string", default: new Date().toISOString().replace(/[:.]/g, "-") },
    "dry-run": { type: "boolean", default: false },
    port: { type: "string", default: "3218" },
  },
});

const RUN_DIR = path.join(homedir(), "build", "wildlabs-assets", "living-world", "runs", "genie", values["run-id"]);
const BASE = `http://localhost:${values.port}`;
const dryRun = values["dry-run"];

interface Meta {
  runId: string;
  engine: "genie";
  dryRun: boolean;
  startedAt: string;
  seed: string | null;
  prompt: string;
  ridePrompt: string | null;
  grantedSeconds: number | null;
  firstFrameMs: number | null;
  streamedSeconds: number | null;
  usd: number;
  blocked: boolean;
  error: string | null;
  frames: string[];
  /** Responsiveness from the browser's WebRTC stats, sampled at each frame capture (null in a dry run). */
  rtc: unknown[];
  /** Dry run only: the events the page sent to the fake session, to check the ride played exactly. */
  sent?: unknown[];
}

const meta: Meta = {
  runId: values["run-id"],
  engine: "genie",
  dryRun,
  startedAt: new Date().toISOString(),
  seed: values.seed ? path.resolve(values.seed) : null,
  prompt: values.prompt,
  ridePrompt: values["ride-prompt"] ?? null,
  grantedSeconds: null,
  firstFrameMs: null,
  streamedSeconds: null,
  usd: 0,
  blocked: false,
  error: null,
  frames: [],
  rtc: [],
};

function fail(message: string, code: number): never {
  console.error(`genie-eval: ${message}`);
  process.exit(code);
}

// 1. Budget and seed, before anything starts.
const evalLedger = createFileLedgerStore(process.env.GENIE_EVAL_LEDGER_PATH || EVAL_LEDGER_PATH);
const decision = decideRide(spendSoFar(await evalLedger.read()), capsWithGrace(EVAL_CAPS));
if (!decision.ok) fail(`eval budget spent (${decision.reason}); not starting`, 2);
meta.grantedSeconds = decision.seconds;

let seedBase64: string | undefined;
if (values.seed) {
  const bytes = await readFile(values.seed);
  const check = checkSeed(bytes);
  if (!check.ok) fail(`seed rejected: ${check.reason} (needs a 16:9 JPEG under 48 KB)`, 1);
  seedBase64 = bytes.toString("base64");
}
if (!dryRun && !process.env.GEMINI_API_KEY) fail("no Genie credentials; run through node scripts/living-world/with-env.mjs", 1);

await mkdir(RUN_DIR, { recursive: true });

// 2. A dev server of our own, so eval caps apply (NODE_ENV development, localhost). Its log stays in the run folder.
const server = await startDevServer(Number(values.port), path.join(RUN_DIR, "server.log")).catch((e: Error) =>
  fail(e.message, 1),
);

const browser = await chromium.launch({
  headless: true,
  args: ["--autoplay-policy=no-user-gesture-required"],
});
const sleep = (ms: number) => new Promise((r) => setTimeout(r, Math.max(0, ms)));

type DriverState = { phase: string; outcome: string | null; firstFrameMs: number | null; streamedSeconds: number | null; recordedSeconds: number | null };
let interactionId: string | null = null;
const state = (page: Page) =>
  page.evaluate(() => (window as unknown as { __genieDriver?: { state(): DriverState } }).__genieDriver?.state() ?? null);

try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.addInitScript(
    (input) => void ((window as unknown as { __genieEval: unknown }).__genieEval = input),
    { prompt: values.prompt, ...(seedBase64 ? { seed: seedBase64 } : {}) },
  );
  if (dryRun) {
    await page.route("**/api/genie/session", (route) =>
      route.fulfill({
        json: {
          token: "dry-run",
          interactionId: "interactions/dry-run",
          grantedSeconds: decision.seconds,
          worldPrompt: values.prompt,
          ...(seedBase64 ? { referenceImage: { mimeType: "image/jpeg", data: seedBase64 } } : {}),
        },
      }),
    );
    await page.route("**/api/genie/complete", async (route) => {
      const body = JSON.parse(route.request().postData() ?? "{}") as { streamedSeconds?: number };
      await route.fulfill({ json: { recordedSeconds: body.streamedSeconds ?? null } });
    });
    await page.addInitScript(installFakeGenie, {});
  }

  // Keep the interaction id (only the id, never the token) to look the bill up in the ledger if /complete can't.
  page.on("response", (res) => {
    if (!res.url().endsWith("/api/genie/session") || !res.ok()) return;
    void res
      .json()
      .then((body: { interactionId?: unknown }) => {
        if (typeof body.interactionId === "string") interactionId = body.interactionId;
      })
      .catch(() => undefined);
  });
  await page.goto(`${BASE}/spikes/genie?eval=1`);
  await page.getByRole("button", { name: "Take the handlebars" }).click();

  // 3. Wait for the first frame (or a refusal).
  const handle = await page.waitForFunction(
    () => {
      const s = (window as unknown as { __genieDriver?: { state(): DriverState } }).__genieDriver?.state();
      return s && (s.firstFrameMs !== null || s.phase === "resting") ? s : null;
    },
    undefined,
    { timeout: 45_000, polling: "raf" },
  );
  const t0 = Date.now();
  const first = (await handle.jsonValue()) as DriverState;
  if (first.phase === "resting") throw new Error(first.outcome ?? "resting");
  meta.firstFrameMs = first.firstFrameMs;

  // 4. The scripted ride, on one clock from the first frame.
  const video = page.getByTestId("ride-video");
  const ridePrompt = values["ride-prompt"];
  const ride = ridePrompt ? EVAL_RIDE.map((step) => (step.kind === "prompt" ? { ...step, text: ridePrompt } : step)) : EVAL_RIDE;
  for (const item of evalTimeline(ride, EVAL_CAPTURES_MS)) {
    await sleep(t0 + item.atMs - Date.now());
    const now = await state(page);
    if (now?.phase === "resting") throw new Error(now.outcome ?? "resting");
    if (item.kind === "capture") {
      const file = path.join(RUN_DIR, `frame-${item.frame}.png`);
      // Grab the decoded video frame itself (native size, none of the page's controls over it).
      const png = await page.evaluate(() => {
        const v = document.querySelector<HTMLVideoElement>("[data-testid=ride-video]");
        if (!v || !v.videoWidth) return null;
        const canvas = document.createElement("canvas");
        canvas.width = v.videoWidth;
        canvas.height = v.videoHeight;
        canvas.getContext("2d")?.drawImage(v, 0, 0);
        return canvas.toDataURL("image/png").split(",")[1];
      });
      if (png) await writeFile(file, Buffer.from(png, "base64"));
      else await video.screenshot({ path: file });
      meta.frames.push(file);
      meta.rtc.push(
        await page
          .evaluate(() => (window as unknown as { __genieDriver?: { stats(): Promise<unknown> } }).__genieDriver?.stats() ?? null)
          .catch(() => null),
      );
    } else if (item.kind === "prompt") {
      await page.evaluate((text) => (window as unknown as { __genieDriver: { prompt(t: string): void } }).__genieDriver.prompt(text), item.text);
    } else if (item.kind === "end") {
      await page.evaluate(() => (window as unknown as { __genieDriver: { end(): void } }).__genieDriver.end());
    } else {
      await page.evaluate(
        (e) => (window as unknown as { __genieDriver: { key(e: unknown): void } }).__genieDriver.key(e),
        { action: item.kind, input: item.key },
      );
    }
  }

  // 5. What the server billed.
  const deadline = Date.now() + 10_000;
  let end = await state(page);
  while (end && end.recordedSeconds === null && Date.now() < deadline) {
    await sleep(200);
    end = await state(page);
  }
  meta.streamedSeconds = end?.recordedSeconds ?? null;
  if (dryRun) meta.sent = await page.evaluate(() => (window as unknown as { __sent: unknown[] }).__sent);
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  meta.blocked = message === "blocked";
  // Keep the meta free of raw provider text: a category, not the message.
  meta.error = ["blocked", "error", "resting"].includes(message) ? message : "harness";
  if (meta.error === "harness") console.error(`genie-eval: harness failure: ${message.split("\n")[0].slice(0, 200)}`);
} finally {
  await browser.close();
  server.stop();
}

// No bill from /complete (the watchdog or a settle closed the ride first): read what the eval ledger billed for this
// interaction. Failing that, assume the ride's cap; never the page's own count, which can be less than was billed.
if (!dryRun && meta.streamedSeconds === null && interactionId) {
  meta.streamedSeconds = billedSecondsFor(await evalLedger.read(), interactionId);
}
const unreported = interactionId ? (meta.grantedSeconds ?? 0) + RIDE_OVERHEAD_SECONDS : 0;
meta.usd = dryRun ? 0 : genieCostUsd(meta.streamedSeconds ?? unreported);
await writeFile(path.join(RUN_DIR, "meta.json"), `${JSON.stringify(meta, null, 2)}\n`);
console.log(
  `genie-eval ${meta.runId}: ${meta.error ? `stopped (${meta.error})` : "ok"}, first frame ${meta.firstFrameMs ?? "none"} ms, ` +
    `${meta.streamedSeconds ?? 0} s streamed, $${meta.usd.toFixed(2)}, ${meta.frames.length} frames → ${RUN_DIR}`,
);
process.exit(meta.error ? 1 : 0);
