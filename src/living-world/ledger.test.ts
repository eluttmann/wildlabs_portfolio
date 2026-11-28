import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { decideRide, genieCostUsd, VISITOR_CAPS } from "./cost.ts";
import {
  closeRide,
  createFileLedgerStore,
  emptyLedger,
  openRide,
  pacificKeys,
  rollOver,
  spendSoFar,
} from "./ledger.ts";

test("months and days are keyed in Pacific time, to match Google's reset", () => {
  // 07:30 UTC on Dec 1 is still 23:30 on Nov 30 in California.
  assert.deepEqual(pacificKeys(new Date("2026-12-01T07:30:00Z")), { month: "2026-11", day: "2026-11-30" });
  assert.deepEqual(pacificKeys(new Date("2026-12-01T08:30:00Z")), { month: "2026-12", day: "2026-12-01" });
});

test("a new day resets the day's seconds; a new month resets both", () => {
  const nov27 = new Date("2026-11-27T20:00:00Z");
  const file = closeRide(openRide(emptyLedger(nov27), "r1", 30, nov27), "r1", 30, nov27).file;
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

test("closing bills the streamed seconds, never more than were granted, and only once", () => {
  const now = new Date("2026-11-27T20:00:00Z");
  const open = openRide(emptyLedger(now), "r1", 20, now);
  const short = closeRide(open, "r1", 12.4, now);
  assert.equal(short.recordedSeconds, 12.4);
  assert.equal(short.file.daySeconds, 12.4);
  assert.deepEqual(short.file.open, {});

  const again = closeRide(short.file, "r1", 20, now);
  assert.equal(again.recordedSeconds, null);
  assert.equal(again.file.daySeconds, 12.4);

  const over = closeRide(open, "r1", 999, now);
  assert.equal(over.recordedSeconds, 20);
  const negative = closeRide(open, "r1", -5, now);
  assert.equal(negative.recordedSeconds, 0);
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
