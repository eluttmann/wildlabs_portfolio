/**
 * The Genie spend ledger: what this month and today have cost, plus the rides still open. A JSON file outside git
 * (`~/build/wildlabs-assets/living-world/`), keyed by month and day in Pacific time to match Google's billing reset.
 *
 * PRODUCTION NEEDS A REAL STORE BEFORE LAUNCH. A local file only works for one long-lived process (local dev and the
 * eval loop); serverless instances don't share a disk. Swap `createFileLedgerStore` for a shared store with atomic
 * updates (Upstash Redis or Postgres) before the button is shown to visitors.
 */
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { genieCostUsd, recordRide, type Ledger, type SpendCaps } from "./cost.ts";

const LEDGER_DIR = join(homedir(), "build", "wildlabs-assets", "living-world");
export const VISITOR_LEDGER_PATH = join(LEDGER_DIR, "genie-ledger.json");
export const EVAL_LEDGER_PATH = join(LEDGER_DIR, "genie-eval-ledger.json");

/**
 * Billing runs on the server's clock: a ride is billed from the moment it was granted to the moment it closed (the
 * client's complete, its pagehide beacon or the watchdog), capped at its granted seconds plus this grace. The client's
 * own duration is never trusted; a client can only end a ride early. This is our own conservative estimate kept in
 * parallel with Google's billing, so the site stops itself before Google's lagging cap does.
 */
export const BILLING_GRACE_SECONDS = 5;

export interface OpenRide {
  grantedSeconds: number;
  /** When the ride was granted, by the server's clock. Billing starts here. */
  startedAt: string;
}

/**
 * Caps for granting a ride: a ride can bill its grant plus the grace, so the money cap keeps the grace in hand. The
 * day's seconds don't; they pace rides, and the month cap is what stops spending.
 */
export function capsWithGrace(caps: SpendCaps): SpendCaps {
  return { ...caps, monthUsd: caps.monthUsd - genieCostUsd(BILLING_GRACE_SECONDS) };
}

/** The most an open ride can bill: its granted seconds plus the grace. */
export function maxBillableSeconds(ride: OpenRide): number {
  return ride.grantedSeconds + BILLING_GRACE_SECONDS;
}

/** Server-clock seconds from the grant to `now`, to one decimal, between 0 and the ride's maximum. */
export function billableSeconds(ride: OpenRide, now: Date): number {
  const elapsed = (now.getTime() - Date.parse(ride.startedAt)) / 1000;
  const seconds = Number.isFinite(elapsed) ? Math.round(elapsed * 10) / 10 : maxBillableSeconds(ride);
  return Math.min(maxBillableSeconds(ride), Math.max(0, seconds));
}

export interface RideRecord {
  id: string;
  grantedSeconds: number;
  streamedSeconds: number;
  closedAt: string;
}

export interface LedgerFile {
  /** Pacific-time month, e.g. "2026-11". */
  month: string;
  /** Pacific-time day, e.g. "2026-11-27". */
  day: string;
  monthUsd: number;
  daySeconds: number;
  /** Rides granted and not yet closed, by interaction id. They count at their maximum bill until they close. */
  open: Record<string, OpenRide>;
  rides: RideRecord[];
}

export function pacificKeys(now: Date): { month: string; day: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Los_Angeles",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  const month = `${get("year")}-${get("month")}`;
  return { month, day: `${month}-${get("day")}` };
}

export function emptyLedger(now: Date): LedgerFile {
  return { ...pacificKeys(now), monthUsd: 0, daySeconds: 0, open: {}, rides: [] };
}

/** The ledger as of `now`: a new day clears the day's seconds, a new month clears the spend and the ride log. */
export function rollOver(file: LedgerFile, now: Date): LedgerFile {
  const keys = pacificKeys(now);
  if (keys.month !== file.month) return { ...emptyLedger(now), open: file.open };
  if (keys.day !== file.day) return { ...file, day: keys.day, daySeconds: 0 };
  return file;
}

/** Spend for `decideRide`: closed rides at their billed seconds, open rides at the most they can bill. */
export function spendSoFar(file: LedgerFile): Ledger {
  return Object.values(file.open).reduce(
    (ledger, ride) => recordRide(ledger, maxBillableSeconds(ride)),
    { monthUsd: file.monthUsd, daySeconds: file.daySeconds } as Ledger,
  );
}

export function openRide(file: LedgerFile, id: string, grantedSeconds: number, now: Date): LedgerFile {
  return { ...file, open: { ...file.open, [id]: { grantedSeconds, startedAt: now.toISOString() } } };
}

/**
 * Close a ride and bill its server-clock seconds (`billableSeconds`). Idempotent: the client's complete, its pagehide
 * beacon and the server watchdog may all arrive, and only the first one bills (`recordedSeconds` null after).
 */
export function closeRide(file: LedgerFile, id: string, now: Date): { file: LedgerFile; recordedSeconds: number | null } {
  const ride = file.open[id];
  if (!ride) return { file, recordedSeconds: null };
  const seconds = billableSeconds(ride, now);
  return { file: bill(file, id, ride, seconds, now), recordedSeconds: seconds };
}

/**
 * Settle every open ride whose granted seconds plus grace have passed: bill it at that cap and drop it from `open`.
 * A crashed server (no complete, no watchdog) would otherwise hold its reservation forever and lock the pot. Each ride
 * is billed to the day and month it ran in, so settling yesterday's ride today doesn't use today's seconds.
 */
export function settleExpired(file: LedgerFile, now: Date): LedgerFile {
  let next = file;
  for (const [id, ride] of Object.entries(file.open)) {
    // An unreadable start time settles at once: better a capped bill than a reservation that never clears.
    const endsAtMs = Date.parse(ride.startedAt) + maxBillableSeconds(ride) * 1000;
    if (now.getTime() <= endsAtMs) continue;
    const ranIn = Number.isFinite(endsAtMs) ? pacificKeys(new Date(endsAtMs)) : pacificKeys(now);
    next = bill(next, id, ride, maxBillableSeconds(ride), now, {
      day: ranIn.day === file.day,
      month: ranIn.month === file.month,
    });
  }
  return next;
}

function bill(
  file: LedgerFile,
  id: string,
  ride: OpenRide,
  seconds: number,
  now: Date,
  counts: { day: boolean; month: boolean } = { day: true, month: true },
): LedgerFile {
  const open = { ...file.open };
  delete open[id];
  const billed = recordRide({ monthUsd: file.monthUsd, daySeconds: file.daySeconds }, seconds);
  return {
    ...file,
    monthUsd: counts.month ? billed.monthUsd : file.monthUsd,
    daySeconds: counts.day ? billed.daySeconds : file.daySeconds,
    open,
    rides: [...file.rides, { id, grantedSeconds: ride.grantedSeconds, streamedSeconds: seconds, closedAt: now.toISOString() }],
  };
}

export interface LedgerStore {
  read(): Promise<LedgerFile>;
  /** Read (with stale reservations settled), change and write the ledger as one step; one update at a time. */
  update<T>(change: (file: LedgerFile) => { file: LedgerFile; result: T }): Promise<T>;
}

export function createFileLedgerStore(path: string, now: () => Date = () => new Date()): LedgerStore {
  let queue: Promise<unknown> = Promise.resolve();

  async function load(): Promise<LedgerFile> {
    try {
      return settleExpired(rollOver(JSON.parse(await readFile(path, "utf8")) as LedgerFile, now()), now());
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return emptyLedger(now());
      throw error;
    }
  }

  async function save(file: LedgerFile): Promise<void> {
    await mkdir(dirname(path), { recursive: true });
    const tmp = `${path}.${process.pid}.tmp`;
    await writeFile(tmp, `${JSON.stringify(file, null, 2)}\n`);
    await rename(tmp, path);
  }

  return {
    read: () => load(),
    update<T>(change: (file: LedgerFile) => { file: LedgerFile; result: T }): Promise<T> {
      const run = queue.then(async () => {
        const { file, result } = change(await load());
        await save(file);
        return result;
      });
      queue = run.catch(() => undefined);
      return run;
    },
  };
}
