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
import { recordRide, type Ledger } from "./cost.ts";

const LEDGER_DIR = join(homedir(), "build", "wildlabs-assets", "living-world");
export const VISITOR_LEDGER_PATH = join(LEDGER_DIR, "genie-ledger.json");
export const EVAL_LEDGER_PATH = join(LEDGER_DIR, "genie-eval-ledger.json");

export interface OpenRide {
  grantedSeconds: number;
  startedAt: string;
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
  /** Rides granted and not yet closed, by interaction id. Their granted seconds count as spent until they close. */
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

/** Spend for `decideRide`: closed rides at their streamed seconds, open rides at their granted seconds. */
export function spendSoFar(file: LedgerFile): Ledger {
  return Object.values(file.open).reduce(
    (ledger, ride) => recordRide(ledger, ride.grantedSeconds),
    { monthUsd: file.monthUsd, daySeconds: file.daySeconds } as Ledger,
  );
}

export function openRide(file: LedgerFile, id: string, grantedSeconds: number, now: Date): LedgerFile {
  return { ...file, open: { ...file.open, [id]: { grantedSeconds, startedAt: now.toISOString() } } };
}

/**
 * Close a ride and bill its streamed seconds, clamped to what was granted. Idempotent: the client's complete, its
 * pagehide beacon and the server watchdog may all arrive, and only the first one bills (`recordedSeconds` null after).
 */
export function closeRide(
  file: LedgerFile,
  id: string,
  streamedSeconds: number,
  now: Date,
): { file: LedgerFile; recordedSeconds: number | null } {
  const ride = file.open[id];
  if (!ride) return { file, recordedSeconds: null };
  const seconds = Math.min(ride.grantedSeconds, Math.max(0, Number.isFinite(streamedSeconds) ? streamedSeconds : 0));
  const rest = { ...file.open };
  delete rest[id];
  const billed = recordRide({ monthUsd: file.monthUsd, daySeconds: file.daySeconds }, seconds);
  return {
    file: {
      ...file,
      ...billed,
      open: rest,
      rides: [
        ...file.rides,
        { id, grantedSeconds: ride.grantedSeconds, streamedSeconds: seconds, closedAt: now.toISOString() },
      ],
    },
    recordedSeconds: seconds,
  };
}

export interface LedgerStore {
  read(): Promise<LedgerFile>;
  /** Read, change and write the ledger as one step; updates in this process run one at a time. */
  update<T>(change: (file: LedgerFile) => { file: LedgerFile; result: T }): Promise<T>;
}

export function createFileLedgerStore(path: string, now: () => Date = () => new Date()): LedgerStore {
  let queue: Promise<unknown> = Promise.resolve();

  async function load(): Promise<LedgerFile> {
    try {
      return rollOver(JSON.parse(await readFile(path, "utf8")) as LedgerFile, now());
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
