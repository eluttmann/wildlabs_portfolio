/**
 * Server side of a Genie ride, written against small interfaces so it can be tested without spending: the route
 * handlers in `src/app/api/genie/*` bind the real Google client, the ledger files and timers.
 *
 * Start: check the ledger with `decideRide`, reserve the granted seconds, create the interaction, mint a single-use
 * token and schedule a watchdog. Every ride has one deadline from its grant (`rideDeadlineMs`: first-frame allowance,
 * granted seconds, grace): the token expires at it, the watchdog cancels the interaction at it, and the ledger bills
 * an open ride up to it. End: the client's complete (or pagehide beacon) can only end a ride early: the server ends
 * the interaction and bills its own clock from the grant, never a client-reported duration. A ride left open by a
 * crashed server settles at its deadline on the next ledger read and its interaction is cancelled then; a restarted
 * server also puts the watchdogs back (`resumeWatchdogs`). The API key and Google's errors never leave this module.
 */
import { decideRide, EVAL_CAPS, VISITOR_CAPS } from "./cost.ts";
import { EVAL_WORLD_PROMPT } from "./eval-ride.ts";
import {
  BILLING_GRACE_SECONDS,
  capsWithGrace,
  closeRide,
  expiredRideIds,
  openRide,
  rideDeadlineMs,
  settleExpired,
  spendSoFar,
  type LedgerFile,
  type LedgerStore,
} from "./ledger.ts";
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

/** The grace in the ride's deadline after the first-frame allowance and the granted seconds. */
export const WATCHDOG_GRACE_MS = BILLING_GRACE_SECONDS * 1000;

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

  // Reserve the ride before calling Google, so two Starts can't both take the last one. Billing starts at this grant.
  const reservation = `pending:${crypto.randomUUID()}`;
  const store = deps.stores[pot];
  const grantedAt = deps.now();
  const { decision, settled } = await store.update((stale) => {
    const settled = expiredRideIds(stale, grantedAt);
    const file = settleExpired(stale, grantedAt);
    const d = decideRide(spendSoFar(file), caps);
    return { file: d.ok ? openRide(file, reservation, d.seconds, grantedAt) : file, result: { decision: d, settled } };
  });
  endSettled(settled, deps);
  if (!decision.ok) return resting(429);
  const grantedSeconds = decision.seconds;
  const deadlineMs = rideDeadlineMs({ grantedSeconds, startedAt: grantedAt.toISOString() });

  let genie: GenieServer | undefined;
  let interactionId: string | undefined;
  try {
    genie = deps.genie();
    interactionId = await genie.createInteraction();
    // The token dies at the deadline, so a client can't keep a ride going past what the ledger bills.
    const token = await genie.mintToken(interactionId, new Date(deadlineMs));
    const id = interactionId;
    // The interaction takes over the reservation's grant time: the calls to Google are billed too.
    await store.update((file) => ({
      file: openRide(release(file, reservation), id, grantedSeconds, grantedAt),
      result: null,
    }));
    deps.rides.pots.set(id, pot);
    deps.schedule(() => void watchdog(id, pot, deps), Math.max(0, deadlineMs - deps.now().getTime()));
    const response: SessionResponse = { token, interactionId: id, grantedSeconds, worldPrompt };
    if (referenceImage) response.referenceImage = referenceImage;
    return Response.json(response);
  } catch {
    await store.update((file) => ({ file: release(file, reservation), result: null }));
    if (genie && interactionId) await genie.endInteraction(interactionId).catch(() => undefined);
    return resting(503);
  }
}

/** Cancel the interactions of rides the ledger settled (their watchdog died with a server). Reservations have none. */
export function endSettled(ids: string[], deps: Pick<SessionDeps, "genie">): void {
  for (const id of ids) {
    if (id.startsWith("pending:")) continue;
    void Promise.resolve()
      .then(() => deps.genie().endInteraction(id))
      .catch(() => undefined);
  }
}

/**
 * After a restart: give every open ride left by the previous process its watchdog back, at its own deadline (at once
 * if that has passed). Reservations are skipped: they have no interaction and settle at their deadline.
 */
export async function resumeWatchdogs(deps: SessionDeps): Promise<void> {
  for (const pot of ["visitor", "eval"] as const) {
    const file = await deps.stores[pot].read().catch(() => null);
    if (!file) continue;
    for (const [id, ride] of Object.entries(file.open)) {
      if (id.startsWith("pending:") || deps.rides.pots.has(id)) continue;
      deps.rides.pots.set(id, pot);
      const deadlineMs = rideDeadlineMs(ride);
      const delay = Number.isFinite(deadlineMs) ? Math.max(0, deadlineMs - deps.now().getTime()) : 0;
      deps.schedule(() => void watchdog(id, pot, deps), delay);
    }
  }
}

async function watchdog(id: string, pot: Pot, deps: SessionDeps): Promise<void> {
  await Promise.resolve()
    .then(() => deps.genie().endInteraction(id))
    .catch(() => undefined);
  // If the client never reported, bill the server's clock up to the deadline: the stream may have run on.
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
