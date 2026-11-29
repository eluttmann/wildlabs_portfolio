import { test } from "node:test";
import assert from "node:assert/strict";
import { EVAL_CAPS, genieCostUsd, VISITOR_CAPS } from "./cost.ts";
import { EVAL_WORLD_PROMPT } from "./eval-ride.ts";
import { FIRST_FRAME_TIMEOUT_MS } from "./ride-client.ts";
import {
  emptyLedger,
  openRide,
  RIDE_OVERHEAD_SECONDS,
  settleExpired,
  spendSoFar,
  type LedgerFile,
  type LedgerStore,
} from "./ledger.ts";
import {
  createRideRegistry,
  handleComplete,
  handleSession,
  resumeWatchdogs,
  WATCHDOG_GRACE_MS,
  type GenieServer,
  type SessionDeps,
} from "./genie-session.ts";

const NOW = new Date("2026-11-27T20:00:00Z");
const API_KEY = "test-key-that-must-never-leak";

function memoryStore(initial: LedgerFile = emptyLedger(NOW)): LedgerStore & { file: LedgerFile } {
  const store = {
    file: initial,
    read: async () => store.file,
    async update<T>(change: (file: LedgerFile) => { file: LedgerFile; result: T }) {
      const { file, result } = change(store.file);
      store.file = file;
      return result;
    },
  };
  return store;
}

function fakeGenie(fail?: "create" | "token", onCreate?: () => void) {
  const calls: string[] = [];
  const genie: GenieServer = {
    async createInteraction() {
      calls.push("create");
      onCreate?.();
      if (fail === "create") throw new Error(`INTERNAL genie-4 failed for key ${API_KEY}`);
      return "interactions/abc";
    },
    async mintToken(id, expireTime) {
      calls.push(`token:${id}:${expireTime.toISOString()}`);
      if (fail === "token") throw new Error(`token failed for ${API_KEY}`);
      return "auth_tokens/single-use";
    },
    async endInteraction(id) {
      calls.push(`end:${id}`);
    },
  };
  return { genie, calls };
}

function fakeTimers() {
  const pending: { fn: () => void; ms: number }[] = [];
  return {
    pending,
    schedule: (fn: () => void, ms: number) => void pending.push({ fn, ms }),
    async runAll() {
      for (const t of pending.splice(0)) t.fn();
      await new Promise((r) => setTimeout(r, 0));
    },
  };
}

function deps(overrides: Partial<SessionDeps> = {}) {
  const { genie, calls } = fakeGenie();
  const timers = fakeTimers();
  const clock = { now: NOW, advance(seconds: number) { clock.now = new Date(clock.now.getTime() + seconds * 1000); } };
  const visitor = memoryStore();
  const evals = memoryStore();
  const d: SessionDeps = {
    env: { NODE_ENV: "development" },
    genie: () => genie,
    stores: { visitor, eval: evals },
    rides: createRideRegistry(),
    now: () => clock.now,
    schedule: timers.schedule,
    defaultSeed: async () => undefined,
    ...overrides,
  };
  return { d, calls, timers, visitor, evals, clock };
}

const post = (path: string, body: unknown, host = "localhost:3000") =>
  new Request(`http://${host}${path}`, { method: "POST", body: JSON.stringify(body) });

test("A-1: Start mints a single-session token and the response never contains the API key", async () => {
  const { d, calls, visitor } = deps();
  const res = await handleSession(post("/api/genie/session", {}), d);
  assert.equal(res.status, 200);
  const text = await res.text();
  assert.ok(!text.includes(API_KEY));
  const body = JSON.parse(text);
  assert.equal(body.token, "auth_tokens/single-use");
  assert.equal(body.interactionId, "interactions/abc");
  assert.equal(body.grantedSeconds, VISITOR_CAPS.rideSeconds);
  assert.equal(body.worldPrompt, EVAL_WORLD_PROMPT);
  assert.deepEqual(Object.keys(body).sort(), ["grantedSeconds", "interactionId", "token", "worldPrompt"]);
  // The token stops working at the ride's one deadline: the watchdog's time, which is also the most the ledger bills.
  const expires = new Date(calls[1].split(":").slice(2).join(":"));
  assert.equal(expires.getTime(), NOW.getTime() + FIRST_FRAME_TIMEOUT_MS + VISITOR_CAPS.rideSeconds * 1000 + WATCHDOG_GRACE_MS);
  assert.deepEqual(Object.keys(visitor.file.open), ["interactions/abc"]);
});

test("A-2 negative: at the cap, no token is minted and the reply is a calm 'resting'", async () => {
  const { d, calls } = deps();
  const full = memoryStore({ ...emptyLedger(NOW), monthUsd: 89.5 });
  d.stores.visitor = full;
  const res = await handleSession(post("/api/genie/session", {}), d);
  assert.equal(res.status, 429);
  assert.deepEqual(await res.json(), { status: "resting" });
  assert.deepEqual(calls, []);
});

test("A-2 negative: a used-up day also rests, with money left in the month", async () => {
  const { d, calls } = deps();
  d.stores.visitor = memoryStore({ ...emptyLedger(NOW), daySeconds: VISITOR_CAPS.daySeconds });
  const res = await handleSession(post("/api/genie/session", {}), d);
  assert.equal(res.status, 429);
  assert.deepEqual(calls, []);
});

test("negative: on production the route is a 404 and touches nothing", async () => {
  const { d, calls } = deps({ env: { VERCEL_ENV: "production", NODE_ENV: "production" } });
  assert.equal((await handleSession(post("/api/genie/session", {}), d)).status, 404);
  assert.equal((await handleComplete(post("/api/genie/complete", {}), d)).status, 404);
  assert.deepEqual(calls, []);
});

test("negative: a Genie failure rests calmly, never echoes the error, and frees the reservation", async () => {
  for (const fail of ["create", "token"] as const) {
    const { genie } = fakeGenie(fail);
    const { d, visitor } = deps({ genie: () => genie });
    const res = await handleSession(post("/api/genie/session", {}), d);
    assert.equal(res.status, 503);
    const text = await res.text();
    assert.deepEqual(JSON.parse(text), { status: "resting" });
    assert.ok(!/genie|INTERNAL|key/i.test(text));
    assert.deepEqual(visitor.file.open, {});
  }
});

test("eval caps only for a local eval in development; otherwise the visitor ledger", async () => {
  const local = deps();
  const res = await handleSession(post("/api/genie/session", { eval: true }), local.d);
  assert.equal((await res.json()).grantedSeconds, EVAL_CAPS.rideSeconds);
  assert.deepEqual(Object.keys(local.evals.file.open), ["interactions/abc"]);
  assert.deepEqual(local.visitor.file.open, {});

  const remote = deps();
  await handleSession(post("/api/genie/session", { eval: true }, "preview.example.com"), remote.d);
  assert.deepEqual(Object.keys(remote.visitor.file.open), ["interactions/abc"]);

  const built = deps({ env: { NODE_ENV: "production" } });
  await handleSession(post("/api/genie/session", { eval: true }), built.d);
  assert.deepEqual(Object.keys(built.visitor.file.open), ["interactions/abc"]);
});

test("negative: the eval budget spent refuses the eval without calling Genie", async () => {
  const { d, calls } = deps();
  d.stores.eval = memoryStore({ ...emptyLedger(NOW), monthUsd: EVAL_CAPS.monthUsd - genieCostUsd(10) });
  const res = await handleSession(post("/api/genie/session", { eval: true }), d);
  assert.equal(res.status, 429);
  assert.deepEqual(calls, []);
});

test("negative: a ride whose deadline would take the month past its cap is refused", async () => {
  // 39 s left: enough for the 20-second grant, not for the 40 s it can bill by its deadline.
  const { d, calls } = deps();
  d.stores.eval = memoryStore({ ...emptyLedger(NOW), monthUsd: EVAL_CAPS.monthUsd - genieCostUsd(39) });
  const res = await handleSession(post("/api/genie/session", { eval: true }), d);
  assert.equal(res.status, 429);
  assert.deepEqual(calls, []);

  const room = deps();
  room.d.stores.eval = memoryStore({ ...emptyLedger(NOW), monthUsd: EVAL_CAPS.monthUsd - genieCostUsd(41) });
  assert.equal((await handleSession(post("/api/genie/session", { eval: true }), room.d)).status, 200);
});

test("an eval may bring its own prompt and seed; a visitor may not", async () => {
  const seed = "/9j/AAAA"; // not a real JPEG
  const bad = deps();
  const res = await handleSession(post("/api/genie/session", { eval: true, seed }), bad.d);
  assert.equal(res.status, 400);
  assert.deepEqual(bad.calls, []);

  const visitor = deps();
  const ok = await handleSession(post("/api/genie/session", { prompt: "a castle", seed }), visitor.d);
  const body = await ok.json();
  assert.equal(body.worldPrompt, EVAL_WORLD_PROMPT);
  assert.equal(body.referenceImage, undefined);

  const evalPrompt = deps();
  const custom = await handleSession(post("/api/genie/session", { eval: true, prompt: "Meadow at dawn" }), evalPrompt.d);
  assert.equal((await custom.json()).worldPrompt, "Meadow at dawn");
});

test("A-3: complete bills the server's clock once and ends the interaction; the watchdog ends it again", async () => {
  const { d, calls, timers, visitor, clock } = deps();
  await handleSession(post("/api/genie/session", {}), d);
  assert.equal(timers.pending.length, 1);
  // The ride's one deadline from the grant: first-frame allowance, granted seconds, then 5 s of grace.
  assert.equal(timers.pending[0].ms, FIRST_FRAME_TIMEOUT_MS + VISITOR_CAPS.rideSeconds * 1000 + WATCHDOG_GRACE_MS);

  clock.advance(12);
  const done = await handleComplete(post("/api/genie/complete", { interactionId: "interactions/abc", streamedSeconds: 12 }), d);
  assert.deepEqual(await done.json(), { recordedSeconds: 12 });
  assert.ok(calls.includes("end:interactions/abc"), "a client's complete stops Google's billing too");
  clock.advance(18);
  const again = await handleComplete(post("/api/genie/complete", { interactionId: "interactions/abc", streamedSeconds: 30 }), d);
  assert.deepEqual(await again.json(), { recordedSeconds: null });
  assert.equal(visitor.file.daySeconds, 12);

  await timers.runAll();
  assert.equal(visitor.file.daySeconds, 12);
});

test("billing is the server's clock: a client reporting 0 seconds is still billed by server time", async () => {
  const { d, visitor, clock } = deps();
  await handleSession(post("/api/genie/session", {}), d);
  clock.advance(18);
  const res = await handleComplete(post("/api/genie/complete", { interactionId: "interactions/abc", streamedSeconds: 0 }), d);
  assert.deepEqual(await res.json(), { recordedSeconds: 18 });
  assert.equal(visitor.file.daySeconds, 18);
  assert.ok(Math.abs(visitor.file.monthUsd - genieCostUsd(18)) < 1e-9);
});

test("negative: a client can only end a ride early, never bill more or less than the server's clock", async () => {
  const { d, visitor, clock } = deps();
  await handleSession(post("/api/genie/session", {}), d);
  clock.advance(5);
  const over = await handleComplete(post("/api/genie/complete", { interactionId: "interactions/abc", streamedSeconds: 999 }), d);
  assert.deepEqual(await over.json(), { recordedSeconds: 5 });

  // A complete with no duration at all is still a valid early end.
  const other = deps();
  await handleSession(post("/api/genie/session", {}), other.d);
  other.clock.advance(7);
  const bare = await handleComplete(post("/api/genie/complete", { interactionId: "interactions/abc" }), other.d);
  assert.deepEqual(await bare.json(), { recordedSeconds: 7 });
  assert.equal(visitor.file.daySeconds, 5);
});

test("A-3: if the tab closes and nothing reports, the watchdog ends the interaction and bills up to its own time", async () => {
  const { d, calls, timers, visitor, clock } = deps();
  await handleSession(post("/api/genie/session", {}), d);
  clock.advance(timers.pending[0].ms / 1000);
  await timers.runAll();
  assert.ok(calls.includes("end:interactions/abc"));
  assert.equal(visitor.file.daySeconds, VISITOR_CAPS.rideSeconds + RIDE_OVERHEAD_SECONDS);
  assert.deepEqual(visitor.file.open, {});
});

test("a ride no client completes is billed up to the watchdog's time and isn't settled before the watchdog fires", async () => {
  const { d, calls, timers, evals, clock } = deps();
  await handleSession(post("/api/genie/session", { eval: true }), d);
  const watchdogSeconds = timers.pending[0].ms / 1000;
  // One second before the watchdog: the ride may still be streaming, so a ledger read keeps it open at its cap.
  clock.advance(watchdogSeconds - 1);
  const read = settleExpired(evals.file, clock.now);
  assert.ok("interactions/abc" in read.open, "not settled while the watchdog is still pending");
  assert.equal(spendSoFar(read).daySeconds, watchdogSeconds);
  assert.ok(!calls.includes("end:interactions/abc"));
  // The watchdog fires: the bill is the full time from the grant to now, which is its deadline.
  clock.advance(1);
  await timers.pending.shift()?.fn();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(evals.file.rides[0].id, "interactions/abc");
  assert.equal(evals.file.rides[0].streamedSeconds, watchdogSeconds);
  assert.equal(watchdogSeconds, EVAL_CAPS.rideSeconds + RIDE_OVERHEAD_SECONDS);
});

test("billing starts at the grant: slow Google calls are billed, and the watchdog and token keep the grant's deadline", async () => {
  const clockRef: { advance?: (s: number) => void } = {};
  const { genie, calls } = fakeGenie(undefined, () => clockRef.advance?.(3));
  const { d, timers, visitor, clock } = deps({ genie: () => genie });
  clockRef.advance = clock.advance;
  await handleSession(post("/api/genie/session", {}), d);
  assert.equal(visitor.file.open["interactions/abc"].startedAt, NOW.toISOString());
  const deadlineMs = NOW.getTime() + (VISITOR_CAPS.rideSeconds + RIDE_OVERHEAD_SECONDS) * 1000;
  assert.equal(timers.pending[0].ms, deadlineMs - clock.now.getTime());
  assert.equal(new Date(calls[1].split(":").slice(2).join(":")).getTime(), deadlineMs);
  clock.advance(10);
  const res = await handleComplete(post("/api/genie/complete", { interactionId: "interactions/abc" }), d);
  assert.deepEqual(await res.json(), { recordedSeconds: 13 });
});

test("a crashed server's ride is cancelled when it settles; a pending reservation has nothing to cancel", async () => {
  const { d, calls, visitor } = deps();
  const old = new Date(NOW.getTime() - 3600 * 1000);
  visitor.file = openRide(openRide(emptyLedger(NOW), "interactions/orphan", 30, old), "pending:lost", 30, old);
  await handleSession(post("/api/genie/session", {}), d);
  assert.ok(calls.includes("end:interactions/orphan"));
  assert.ok(!calls.some((c) => c.startsWith("end:pending:")));
});

test("on startup, open rides left by a previous process get their watchdog back, at their own deadline", async () => {
  const { d, calls, timers, visitor, clock } = deps();
  const granted = new Date(NOW.getTime() - 10_000);
  visitor.file = openRide(openRide(emptyLedger(NOW), "interactions/inflight", 30, granted), "pending:p", 30, granted);
  await resumeWatchdogs(d);
  assert.deepEqual(timers.pending.map((t) => t.ms), [(30 + RIDE_OVERHEAD_SECONDS) * 1000 - 10_000]);
  clock.advance(timers.pending[0].ms / 1000);
  await timers.runAll();
  assert.ok(calls.includes("end:interactions/inflight"));
  assert.equal(visitor.file.rides[0].streamedSeconds, 30 + RIDE_OVERHEAD_SECONDS);
});

test("a stale reservation from a crashed server settles on the next Start instead of locking the pot", async () => {
  const { d, calls, visitor } = deps();
  // Opened yesterday (Pacific), never completed, and the watchdog died with the process.
  const yesterday = new Date(NOW.getTime() - 24 * 3600 * 1000);
  visitor.file = openRide(emptyLedger(NOW), "pending:lost", VISITOR_CAPS.rideSeconds, yesterday);
  const res = await handleSession(post("/api/genie/session", {}), d);
  assert.equal(res.status, 200);
  assert.ok(calls.includes("create"));
  assert.deepEqual(Object.keys(visitor.file.open), ["interactions/abc"]);
  // Billed to the month it ran in, not to today's seconds.
  assert.ok(Math.abs(visitor.file.monthUsd - genieCostUsd(VISITOR_CAPS.rideSeconds + RIDE_OVERHEAD_SECONDS)) < 1e-9);
  assert.equal(visitor.file.rides[0].id, "pending:lost");
});

test("complete finds an open ride in the ledger even after a restart lost the registry", async () => {
  const { d, visitor } = deps();
  visitor.file = openRide(emptyLedger(NOW), "interactions/old", 30, new Date(NOW.getTime() - 8_000));
  const res = await handleComplete(post("/api/genie/complete", { interactionId: "interactions/old", streamedSeconds: 30 }), d);
  assert.deepEqual(await res.json(), { recordedSeconds: 8 });
});

test("negative: complete with a bad body is a 400, not a crash", async () => {
  const { d } = deps();
  const res = await handleComplete(new Request("http://localhost/api/genie/complete", { method: "POST", body: "nope" }), d);
  assert.equal(res.status, 400);
});

test("negative: Genie not configured (no key) rests calmly and frees the reservation", async () => {
  const { d, visitor } = deps({
    genie: () => {
      throw new Error("Genie is not configured");
    },
  });
  const res = await handleSession(post("/api/genie/session", {}), d);
  assert.equal(res.status, 503);
  assert.deepEqual(await res.json(), { status: "resting" });
  assert.deepEqual(visitor.file.open, {});
});
