import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { decideRide, genieCostUsd, VISITOR_CAPS } from "./cost.ts";
import {
  BILLING_GRACE_SECONDS,
  closeRide,
  createFileLedgerStore,
  emptyLedger,
  openRide,
  pacificKeys,
  rollOver,
  settleExpired,
  spendSoFar,
} from "./ledger.ts";

const at = (start: Date, seconds: number) => new Date(start.getTime() + seconds * 1000);

test("months and days are keyed in Pacific time, to match Google's reset", () => {
  // 07:30 UTC on Dec 1 is still 23:30 on Nov 30 in California.
  assert.deepEqual(pacificKeys(new Date("2026-12-01T07:30:00Z")), { month: "2026-11", day: "2026-11-30" });
  assert.deepEqual(pacificKeys(new Date("2026-12-01T08:30:00Z")), { month: "2026-12", day: "2026-12-01" });
});

test("a new day resets the day's seconds; a new month resets both", () => {
  const nov27 = new Date("2026-11-27T20:00:00Z");
  const file = closeRide(openRide(emptyLedger(nov27), "r1", 30, nov27), "r1", at(nov27, 30)).file;
  assert.equal(file.daySeconds, 30);

  const nov28 = rollOver(file, new Date("2026-11-28T20:00:00Z"));
  assert.equal(nov28.daySeconds, 0);
  assert.ok(Math.abs(nov28.monthUsd - genieCostUsd(30)) < 1e-9);

  const dec = rollOver(file, new Date("2026-12-02T20:00:00Z"));
  assert.equal(dec.daySeconds, 0);
  assert.equal(dec.monthUsd, 0);
});

test("an open ride counts as spent until it closes, so two Starts can't both take the last ride", () => {
  const now = new Date("2026-11-27T20:00:00Z");
  const file = openRide(emptyLedger(now), "r1", 30, now);
  assert.deepEqual(decideRide(spendSoFar(file), VISITOR_CAPS), { ok: false, reason: "day" });
});

test("an open ride counts at the most it can bill (granted plus grace), not at its granted seconds", () => {
  const now = new Date("2026-11-27T20:00:00Z");
  const file = openRide(emptyLedger(now), "r1", 20, now);
  assert.equal(spendSoFar(file).daySeconds, 20 + BILLING_GRACE_SECONDS);
});

test("closing bills the server's clock from the grant, capped at granted plus grace, and only once", () => {
  const now = new Date("2026-11-27T20:00:00Z");
  const open = openRide(emptyLedger(now), "r1", 20, now);
  const short = closeRide(open, "r1", at(now, 12.4));
  assert.equal(short.recordedSeconds, 12.4);
  assert.equal(short.file.daySeconds, 12.4);
  assert.deepEqual(short.file.open, {});

  const again = closeRide(short.file, "r1", at(now, 20));
  assert.equal(again.recordedSeconds, null);
  assert.equal(again.file.daySeconds, 12.4);

  const late = closeRide(open, "r1", at(now, 999));
  assert.equal(late.recordedSeconds, 20 + BILLING_GRACE_SECONDS);
  // A clock that went backwards bills nothing rather than a negative.
  const early = closeRide(open, "r1", at(now, -5));
  assert.equal(early.recordedSeconds, 0);
});

test("a reservation past its granted seconds plus grace settles at that cap and stops counting as open", () => {
  const t0 = new Date("2026-11-27T20:00:00Z");
  const file = openRide(openRide(emptyLedger(t0), "crashed", 20, t0), "live", 20, at(t0, 20));

  // Not yet expired: nothing changes.
  assert.equal(settleExpired(file, at(t0, 20 + BILLING_GRACE_SECONDS)), file);

  const settled = settleExpired(file, at(t0, 26));
  assert.deepEqual(Object.keys(settled.open), ["live"]);
  assert.equal(settled.daySeconds, 20 + BILLING_GRACE_SECONDS);
  assert.ok(Math.abs(settled.monthUsd - genieCostUsd(20 + BILLING_GRACE_SECONDS)) < 1e-9);
  assert.deepEqual(
    settled.rides.map((r) => [r.id, r.streamedSeconds]),
    [["crashed", 20 + BILLING_GRACE_SECONDS]],
  );
  // Settling again, or a late complete for the settled ride, bills nothing more.
  assert.equal(settleExpired(settled, at(t0, 26)).daySeconds, settled.daySeconds);
  assert.equal(closeRide(settled, "crashed", at(t0, 30)).recordedSeconds, null);
});

test("a crashed server can't lock the pot: the file store settles stale reservations on the next read", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ledger-"));
  try {
    const path = join(dir, "ledger.json");
    const t0 = new Date("2026-11-27T20:00:00Z");
    let clock = t0;
    const store = createFileLedgerStore(path, () => clock);
    // A ride is granted, then the process dies before complete or the watchdog.
    await store.update((file) => ({ file: openRide(file, "pending:lost", VISITOR_CAPS.rideSeconds, clock), result: null }));
    assert.deepEqual(decideRide(spendSoFar(await store.read()), VISITOR_CAPS), { ok: false, reason: "day" });

    // A fresh store (a restarted server), a minute later and on the next day: the pot is open again.
    clock = new Date("2026-11-28T20:00:00Z");
    const restarted = createFileLedgerStore(path, () => clock);
    const file = await restarted.read();
    assert.deepEqual(file.open, {});
    assert.deepEqual(decideRide(spendSoFar(file), VISITOR_CAPS), { ok: true, seconds: VISITOR_CAPS.rideSeconds });
    // The lost ride was billed (to the month) at most granted plus grace.
    assert.ok(Math.abs(file.monthUsd - genieCostUsd(VISITOR_CAPS.rideSeconds + BILLING_GRACE_SECONDS)) < 1e-9);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("the file store creates its folder, survives a missing file and serialises updates", async () => {
  const dir = await mkdtemp(join(tmpdir(), "ledger-"));
  try {
    const path = join(dir, "nested", "ledger.json");
    const now = () => new Date("2026-11-27T20:00:00Z");
    const store = createFileLedgerStore(path, now);
    assert.deepEqual(spendSoFar(await store.read()), { monthUsd: 0, daySeconds: 0 });

    await Promise.all(
      ["a", "b", "c"].map((id) => store.update((file) => ({ file: openRide(file, id, 10, now()), result: id }))),
    );
    const saved = JSON.parse(await readFile(path, "utf8"));
    assert.deepEqual(Object.keys(saved.open).sort(), ["a", "b", "c"]);
    assert.equal(saved.month, "2026-11");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
