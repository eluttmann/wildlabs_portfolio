/**
 * Real dependencies for the /api/genie routes. One set per server process (kept on globalThis so both route bundles
 * and dev hot reloads share the ride registry). The watchdog is a plain timer: fine for `next dev` and the eval loop,
 * not for serverless, where the process can freeze after the response; production needs a scheduled job instead.
 * A process that dies takes its timers with it, so a new one puts them back from the ledger (`resumeWatchdogs`), and
 * any ride the ledger settles past its deadline has its interaction cancelled (`endSettled`).
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { googleGenie } from "./genie-google.ts";
import { createRideRegistry, endSettled, resumeWatchdogs, type GenieServer, type SessionDeps } from "./genie-session.ts";
import { createFileLedgerStore, EVAL_LEDGER_PATH, VISITOR_LEDGER_PATH } from "./ledger.ts";

const KEY = Symbol.for("wildlabs.genie.deps");

export function genieRouteDeps(): SessionDeps {
  const g = globalThis as typeof globalThis & { [KEY]?: SessionDeps };
  if (g[KEY]) return g[KEY];
  let genie: GenieServer | undefined;
  const now = () => new Date();
  const onSettle = (ids: string[]) => endSettled(ids, deps);
  const deps: SessionDeps = {
    env: { VERCEL_ENV: process.env.VERCEL_ENV, NODE_ENV: process.env.NODE_ENV },
    genie: () => (genie ??= googleGenie()),
    stores: {
      visitor: createFileLedgerStore(process.env.GENIE_LEDGER_PATH || VISITOR_LEDGER_PATH, now, onSettle),
      eval: createFileLedgerStore(process.env.GENIE_EVAL_LEDGER_PATH || EVAL_LEDGER_PATH, now, onSettle),
    },
    rides: createRideRegistry(),
    now,
    schedule: (fn, ms) => void setTimeout(fn, ms).unref?.(),
    defaultSeed: async () => ({
      mimeType: "image/jpeg",
      data: (await readFile(join(process.cwd(), "public", "renders", "genie-seed.jpg"))).toString("base64"),
    }),
  };
  g[KEY] = deps;
  if (deps.env.VERCEL_ENV !== "production") void resumeWatchdogs(deps);
  return deps;
}
