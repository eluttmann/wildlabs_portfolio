/**
 * Server side of a Genie ride, written against small interfaces so it can be tested without spending: the route
 * handlers in `src/app/api/genie/*` bind the real Google client, the ledger files and timers.
 *
 * Start: check the ledger with `decideRide`, reserve the granted seconds, create the interaction, mint a single-use
 * token that expires soon after the ride, and schedule a watchdog. End: the client's complete (or pagehide beacon)
 * can only end a ride early: the server ends the interaction and bills its own clock from the grant, never a
 * client-reported duration. The watchdog ends the interaction whatever the client did and bills the server's clock,
 * capped at granted + 5 s. A reservation left open by a crashed server settles at that cap on the next ledger read.
 * The API key and Google's errors never leave this module.
 */
import { decideRide, EVAL_CAPS, VISITOR_CAPS } from "./cost.ts";
import { EVAL_WORLD_PROMPT } from "./eval-ride.ts";
import {
  BILLING_GRACE_SECONDS,
  capsWithGrace,
  closeRide,
  openRide,
  settleExpired,
  spendSoFar,
  type LedgerFile,
  type LedgerStore,
} from "./ledger.ts";
import { FIRST_FRAME_TIMEOUT_MS } from "./ride-client.ts";
import { checkSeed } from "./seed.ts";

export interface GenieServer {
  /** Creates a Genie 4 interaction and returns its id. */
  createInteraction(): Promise<string>;
  /** A single-use client token for that interaction; messages are rejected after `expireTime`. */
  mintToken(interactionId: string, expireTime: Date): Promise<string>;
  /** Stops generation (and billing) for the interaction. Safe to call on one that has already finished. */
  endInteraction(interactionId: string): Promise<void>;
}

export interface Seed {
  mimeType: "image/jpeg";
  /** Base64 JPEG, 16:9, under 48 KB. */
  data: string;
}

type Pot = "visitor" | "eval";

export interface RideRegistry {
  pots: Map<string, Pot>;
}

export function createRideRegistry(): RideRegistry {
  return { pots: new Map() };
}

export interface SessionDeps {
  env: { VERCEL_ENV?: string; NODE_ENV?: string };
  genie: () => GenieServer;
  stores: Record<Pot, LedgerStore>;
  rides: RideRegistry;
  now: () => Date;
  schedule: (fn: () => void, ms: number) => void;
  defaultSeed: () => Promise<Seed | undefined>;
}

/** The watchdog ends the interaction this long after the granted seconds (and billing is capped at the same grace). */
export const WATCHDOG_GRACE_MS = BILLING_GRACE_SECONDS * 1000;
/** The token outlives the ride by this much: time to connect and for setup (5 to 9 s) before the clock starts. */
const TOKEN_SLACK_SECONDS = 45;

export interface SessionResponse {
  token: string;
  interactionId: string;
  grantedSeconds: number;
  worldPrompt: string;
  referenceImage?: Seed;
}

const notFound = () => new Response(null, { status: 404 });
const resting = (status: number) => Response.json({ status: "resting" }, { status });

function isLocal(request: Request): boolean {
  const host = new URL(request.url).hostname;
  return host === "localhost" || host === "127.0.0.1" || host === "[::1]";
}

async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const value: unknown = JSON.parse((await request.text()) || "{}");
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function release(file: LedgerFile, id: string): LedgerFile {
  const open = { ...file.open };
  delete open[id];
  return { ...file, open };
}

export async function handleSession(request: Request, deps: SessionDeps): Promise<Response> {
  if (deps.env.VERCEL_ENV === "production") return notFound();
  const body = await readJson(request);
  if (!body) return Response.json({ status: "bad_request" }, { status: 400 });

  // EVAL_CAPS only for the local eval script against `next dev`; anything else spends from the visitor pot.
  const pot: Pot = body.eval === true && deps.env.NODE_ENV === "development" && isLocal(request) ? "eval" : "visitor";
  const caps = capsWithGrace(pot === "eval" ? EVAL_CAPS : VISITOR_CAPS);

  let worldPrompt = EVAL_WORLD_PROMPT;
  let referenceImage: Seed | undefined;
  if (pot === "eval") {
    if (typeof body.prompt === "string" && body.prompt.trim()) worldPrompt = body.prompt.trim().slice(0, 2_000);
    if (typeof body.seed === "string") {
      if (!checkSeed(Buffer.from(body.seed, "base64")).ok) return Response.json({ status: "bad_seed" }, { status: 400 });
      referenceImage = { mimeType: "image/jpeg", data: body.seed };
    }
  }
  referenceImage ??= await deps.defaultSeed().catch(() => undefined);

  // Reserve the ride before calling Google, so two Starts can't both take the last one.
  const reservation = `pending:${crypto.randomUUID()}`;
  const store = deps.stores[pot];
  const decision = await store.update((stale) => {
    const file = settleExpired(stale, deps.now());
    const d = decideRide(spendSoFar(file), caps);
    return { file: d.ok ? openRide(file, reservation, d.seconds, deps.now()) : file, result: d };
  });
  if (!decision.ok) return resting(429);
  const grantedSeconds = decision.seconds;

  let genie: GenieServer | undefined;
  let interactionId: string | undefined;
  try {
    genie = deps.genie();
    interactionId = await genie.createInteraction();
    const expireTime = new Date(deps.now().getTime() + (grantedSeconds + TOKEN_SLACK_SECONDS) * 1000);
    const token = await genie.mintToken(interactionId, expireTime);
    const id = interactionId;
    await store.update((file) => ({
      file: openRide(release(file, reservation), id, grantedSeconds, deps.now()),
      result: null,
    }));
    deps.rides.pots.set(id, pot);
    // The client's clock starts at the first frame, at most FIRST_FRAME_TIMEOUT_MS after setup; the watchdog allows
    // for that, then the granted seconds, then 5 s of grace.
    deps.schedule(
      () => void watchdog(id, pot, deps),
      FIRST_FRAME_TIMEOUT_MS + grantedSeconds * 1000 + WATCHDOG_GRACE_MS,
    );
    const response: SessionResponse = { token, interactionId: id, grantedSeconds, worldPrompt };
    if (referenceImage) response.referenceImage = referenceImage;
    return Response.json(response);
  } catch {
    await store.update((file) => ({ file: release(file, reservation), result: null }));
    if (genie && interactionId) await genie.endInteraction(interactionId).catch(() => undefined);
    return resting(503);
  }
}

async function watchdog(id: string, pot: Pot, deps: SessionDeps): Promise<void> {
  await Promise.resolve()
    .then(() => deps.genie().endInteraction(id))
    .catch(() => undefined);
  // If the client never reported, bill the server's clock (capped at granted + grace): the stream may have run on.
  await deps.stores[pot]
    .update((file) => ({ file: closeRide(file, id, deps.now()).file, result: null }))
    .catch(() => undefined);
  deps.rides.pots.delete(id);
}

/**
 * The client ends its ride (complete() or a pagehide beacon). Its `streamedSeconds` is informational only: the ride is
 * billed by the server's clock, and the server ends the interaction too, so a client that says "done" and keeps
 * streaming can't run up Google's bill past what the ledger records.
 */
export async function handleComplete(request: Request, deps: SessionDeps): Promise<Response> {
  if (deps.env.VERCEL_ENV === "production") return notFound();
  const body = await readJson(request);
  const id = body?.interactionId;
  if (typeof id !== "string" || !id) return Response.json({ status: "bad_request" }, { status: 400 });
  const known = deps.rides.pots.get(id);
  const pots: Pot[] = known ? [known] : ["visitor", "eval"];
  for (const pot of pots) {
    const recordedSeconds = await deps.stores[pot].update((file) => {
      const closed = closeRide(file, id, deps.now());
      return { file: closed.file, result: closed.recordedSeconds };
    });
    if (recordedSeconds !== null) {
      await Promise.resolve()
        .then(() => deps.genie().endInteraction(id))
        .catch(() => undefined);
      return Response.json({ recordedSeconds });
    }
  }
  return Response.json({ recordedSeconds: null });
}
