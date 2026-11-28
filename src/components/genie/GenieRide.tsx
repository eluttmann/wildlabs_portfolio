"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { createKeyboardMapper, type KeyEvent } from "@/living-world/keyboard";
import { completeBody, startRide, type Ride, type RideEnd } from "@/living-world/ride-client";
import { keysForTilt, keyTransitions, type GenieKey, type Tilt } from "@/living-world/tilt";
import { connectGenie, type LiveConnection } from "./connect";

type Phase = "idle" | "starting" | "live" | "ended" | "resting";
/** How the visitor steers: keyboard on desktop, tilt on a phone that allowed motion, on-screen arrows otherwise. */
type Control = "keys" | "tilt" | "arrows";
/** Why a ride stopped early. Kept out of the copy; exposed for tests and the eval only. */
type Outcome = "ok" | "resting" | "error" | "blocked";

interface SessionReply {
  token: string;
  interactionId: string;
  grantedSeconds: number;
  worldPrompt: string;
  referenceImage?: { mimeType: string; data: string };
}

interface EvalInput {
  prompt?: string;
  seed?: string;
}

export interface EvalState {
  phase: Phase;
  outcome: Outcome | null;
  firstFrameMs: number | null;
  streamedSeconds: number | null;
  recordedSeconds: number | null;
}

declare global {
  interface Window {
    /** Set by scripts/living-world/genie-eval.mts before the page loads, read only with ?eval=1. */
    __genieEval?: EvalInput;
    /** The eval's handle on a live ride (only with ?eval=1). */
    __genieDriver?: {
      key(event: KeyEvent): void;
      prompt(text: string): void;
      end(): void;
      state(): EvalState;
    };
  }
}

const RESTING_LINE = "Live rides are resting. Here's the meadow.";

async function askForMotion(): Promise<"granted" | "denied" | "unavailable"> {
  if (typeof window === "undefined" || !("DeviceOrientationEvent" in window)) return "unavailable";
  const request = (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> })
    .requestPermission;
  if (typeof request !== "function") return "granted";
  try {
    return (await request.call(DeviceOrientationEvent)) === "granted" ? "granted" : "denied";
  } catch {
    return "denied";
  }
}

function isBlocked(event: Record<string, unknown>): boolean {
  return /block|safety|policy|prohibit/i.test(JSON.stringify(event.error ?? event));
}

export function GenieRide() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [control, setControl] = useState<Control>("keys");
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [firstFrame, setFirstFrame] = useState(false);
  const [draft, setDraft] = useState("");
  const [outcome, setOutcome] = useState<Outcome | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const rideRef = useRef<Ride | null>(null);
  const connectionRef = useRef<LiveConnection | null>(null);
  const interactionRef = useRef<string | null>(null);
  const evalRef = useRef<EvalState>({
    phase: "idle",
    outcome: null,
    firstFrameMs: null,
    streamedSeconds: null,
    recordedSeconds: null,
  });

  const update = useCallback((next: Partial<EvalState>) => {
    evalRef.current = { ...evalRef.current, ...next };
    if (next.phase) setPhase(next.phase);
    if (next.outcome !== undefined) setOutcome(next.outcome);
  }, []);

  const rest = useCallback(
    (why: Outcome) => {
      if (evalRef.current.phase === "ended") return;
      rideRef.current?.end("error");
      update({ phase: "resting", outcome: why });
    },
    [update],
  );

  const onEnd = useCallback(
    (end: RideEnd) => {
      update({ streamedSeconds: end.streamedSeconds });
      const id = interactionRef.current;
      if (!id) return;
      const body = completeBody(id, end.streamedSeconds);
      if (end.reason === "pagehide") {
        navigator.sendBeacon?.("/api/genie/complete", body);
        return;
      }
      void fetch("/api/genie/complete", { method: "POST", body, keepalive: true })
        .then((r) => (r.ok ? r.json() : null))
        .then((reply: { recordedSeconds: number | null } | null) => update({ recordedSeconds: reply?.recordedSeconds ?? null }))
        .catch(() => undefined);
      if (end.reason === "time" || end.reason === "visitor") update({ phase: "ended", outcome: "ok" });
    },
    [update],
  );

  const start = useCallback(async () => {
    if (phase === "starting" || phase === "live") return;
    const clickedAt = performance.now();
    update({ phase: "starting", outcome: null, firstFrameMs: null, streamedSeconds: null, recordedSeconds: null });
    setFirstFrame(false);

    // Ask for motion first, inside the tap: iOS only shows the prompt from a user gesture.
    const coarse = window.matchMedia("(pointer: coarse)").matches;
    if (coarse) setControl((await askForMotion()) === "granted" ? "tilt" : "arrows");
    else setControl("keys");

    const isEval = new URLSearchParams(window.location.search).get("eval") === "1";
    const evalInput = isEval ? (window.__genieEval ?? {}) : {};
    let reply: SessionReply;
    try {
      const res = await fetch("/api/genie/session", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(isEval ? { eval: true, ...evalInput } : {}),
      });
      if (!res.ok) return rest("resting");
      reply = (await res.json()) as SessionReply;
    } catch {
      return rest("resting");
    }
    interactionRef.current = reply.interactionId;

    const video = videoRef.current;
    if (!video) return rest("error");
    let connection: LiveConnection;
    try {
      connection = await connectGenie({ token: reply.token, interactionId: reply.interactionId, video });
      connectionRef.current = connection;
      await connection.send({
        event_type: "world_setup",
        world_prompt: { text: reply.worldPrompt },
        ...(reply.referenceImage
          ? { reference_image: { mime_type: reply.referenceImage.mimeType, data: reply.referenceImage.data } }
          : {}),
      });
    } catch {
      // Billing may have started: report what little streamed, then rest.
      rideRef.current = startRide({
        session: { send: () => undefined, complete: async () => undefined },
        grantedSeconds: reply.grantedSeconds,
        now: () => performance.now(),
        schedule: () => () => undefined,
        onEnd,
      });
      return rest("error");
    }

    const markFirstFrame = () => {
      if (evalRef.current.firstFrameMs !== null) return;
      update({ firstFrameMs: Math.round(performance.now() - clickedAt) });
      setFirstFrame(true);
    };
    // requestVideoFrameCallback fires on the first decoded frame; `playing` covers browsers without it.
    video.addEventListener("playing", markFirstFrame, { once: true });
    video.requestVideoFrameCallback?.(markFirstFrame);

    const ride = startRide({
      session: connection,
      grantedSeconds: reply.grantedSeconds,
      now: () => performance.now(),
      schedule: (fn, ms) => {
        const t = window.setTimeout(fn, ms);
        return () => window.clearTimeout(t);
      },
      onEnd,
    });
    rideRef.current = ride;
    setSecondsLeft(ride.secondsLeft());
    update({ phase: "live" });

    void (async () => {
      try {
        for await (const event of connection.receive()) {
          if (event.event_type === "error") return rest(isBlocked(event) ? "blocked" : "error");
          if (event.event_type === "interaction.completed" || event.event_type === "interaction.canceled") break;
        }
        // The stream ended on its own: end the clock if it hasn't already.
        if (rideRef.current === ride && ride.secondsLeft() > 0) ride.end("time");
      } catch {
        rest("error");
      }
    })();
  }, [phase, onEnd, rest, update]);

  // Countdown.
  useEffect(() => {
    if (phase !== "live") return;
    const t = window.setInterval(() => setSecondsLeft(rideRef.current?.secondsLeft() ?? 0), 250);
    return () => window.clearInterval(t);
  }, [phase]);

  // End the ride if the tab goes away; the beacon reports the streamed seconds.
  useEffect(() => {
    const onPageHide = () => rideRef.current?.end("pagehide");
    window.addEventListener("pagehide", onPageHide);
    return () => window.removeEventListener("pagehide", onPageHide);
  }, []);

  // Desktop keys.
  useEffect(() => {
    if (phase !== "live") return;
    const keys = createKeyboardMapper();
    const typing = (target: EventTarget | null) =>
      target instanceof HTMLElement && (target.tagName === "INPUT" || target.tagName === "TEXTAREA");
    const onDown = (e: KeyboardEvent) => {
      if (typing(e.target)) return;
      const event = keys.down(e.code, e.repeat);
      if (event || keys.held().size) e.preventDefault();
      if (event) rideRef.current?.key(event);
    };
    const onUp = (e: KeyboardEvent) => {
      const event = keys.up(e.code);
      if (event) rideRef.current?.key(event);
    };
    const onBlur = () => keys.releaseAll().forEach((event) => rideRef.current?.key(event));
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    window.addEventListener("blur", onBlur);
    return () => {
      onBlur();
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
      window.removeEventListener("blur", onBlur);
    };
  }, [phase]);

  // Phone tilt: the pose at the first reading is neutral. No readings within 1.5 s (some Android browsers) → arrows.
  useEffect(() => {
    if (phase !== "live" || control !== "tilt") return;
    let neutral: Tilt | null = null;
    let held: Set<GenieKey> = new Set();
    const fallback = window.setTimeout(() => {
      if (!neutral) setControl("arrows");
    }, 1_500);
    const onTilt = (e: DeviceOrientationEvent) => {
      if (e.beta === null || e.gamma === null) return;
      const tilt = { beta: e.beta, gamma: e.gamma };
      neutral ??= tilt;
      const next = keysForTilt(tilt, neutral, held);
      const { down, up } = keyTransitions(held, next);
      up.forEach((input) => rideRef.current?.key({ action: "key_up", input }));
      down.forEach((input) => rideRef.current?.key({ action: "key_down", input }));
      held = next;
    };
    window.addEventListener("deviceorientation", onTilt);
    return () => {
      window.clearTimeout(fallback);
      window.removeEventListener("deviceorientation", onTilt);
      held.forEach((input) => rideRef.current?.key({ action: "key_up", input }));
    };
  }, [phase, control]);

  // The eval's handle (only with ?eval=1).
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("eval") !== "1") return;
    window.__genieDriver = {
      key: (event) => rideRef.current?.key(event),
      prompt: (text) => rideRef.current?.prompt(text),
      end: () => rideRef.current?.end("visitor"),
      state: () => evalRef.current,
    };
    return () => {
      delete window.__genieDriver;
    };
  }, []);

  const sendPrompt = (e: FormEvent) => {
    e.preventDefault();
    rideRef.current?.prompt(draft);
    setDraft("");
  };

  const showStill = phase === "idle" || phase === "resting" || phase === "ended" || !firstFrame;

  return (
    <main
      className="fixed inset-0 overflow-hidden bg-ink font-sans text-paper"
      data-phase={phase}
      data-control={control}
      data-outcome={outcome ?? ""}
    >
      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        data-testid="ride-video"
        className="absolute inset-0 h-full w-full object-cover"
        hidden={phase !== "live" && phase !== "starting"}
      />
      {showStill && (
        <Image
          src="/renders/yosemite-hero.webp"
          alt="El Capitan Meadow in Yosemite Valley"
          fill
          priority
          sizes="100vw"
          className="object-cover"
        />
      )}

      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-4 px-6 pb-[max(24px,env(safe-area-inset-bottom))]">
        {phase === "idle" && (
          <Pill>
            <button type="button" onClick={start} className="px-6 py-3 text-caption">
              Take the handlebars
            </button>
          </Pill>
        )}
        {phase === "starting" && <Pill><p className="px-6 py-3 text-caption">Waking the meadow</p></Pill>}
        {phase === "resting" && (
          <Pill>
            <p role="status" className="px-6 py-3 text-caption">
              {RESTING_LINE}
            </p>
          </Pill>
        )}
        {phase === "ended" && (
          <Pill>
            <p role="status" className="px-6 py-3 text-caption">
              That&apos;s the ride. The meadow stays here.
            </p>
          </Pill>
        )}
        {phase === "live" && (
          <>
            {control === "arrows" && <ArrowPad onKey={(event) => rideRef.current?.key(event)} />}
            <form onSubmit={sendPrompt} className="flex w-full max-w-[480px] gap-2">
              <label htmlFor="ride-prompt" className="sr-only">
                Change the light or the weather
              </label>
              <input
                id="ride-prompt"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Change the light or the weather"
                maxLength={200}
                autoComplete="off"
                className="min-w-0 flex-1 rounded-full bg-ink/55 px-4 py-2 text-caption text-paper placeholder:text-ink-3 backdrop-blur-md outline-none focus:ring-1 focus:ring-paper/60"
              />
              <button type="submit" className="rounded-full bg-paper px-4 py-2 text-caption text-ink">
                Send
              </button>
            </form>
            <p className="text-caption-sm text-paper/80" data-testid="countdown" aria-live="off">
              {secondsLeft} {secondsLeft === 1 ? "second" : "seconds"} left
              {control === "keys" ? " · W A S D to ride, arrows to look" : ""}
              {control === "tilt" ? " · tilt to ride" : ""}
            </p>
          </>
        )}
      </div>
    </main>
  );
}

function Pill({ children }: { children: ReactNode }) {
  return <div className="rounded-full bg-ink/55 text-paper backdrop-blur-md">{children}</div>;
}

const ARROWS: { label: string; input: GenieKey; rotate: string; area: string }[] = [
  { label: "Forward", input: "key_w", rotate: "rotate-0", area: "col-start-2 row-start-1" },
  { label: "Turn left", input: "arrow_left", rotate: "-rotate-90", area: "col-start-1 row-start-2" },
  { label: "Turn right", input: "arrow_right", rotate: "rotate-90", area: "col-start-3 row-start-2" },
  { label: "Back", input: "key_s", rotate: "rotate-180", area: "col-start-2 row-start-2" },
];

/** On-screen steering when tilt isn't allowed or available. Hold to move, like a key. */
function ArrowPad({ onKey }: { onKey: (event: KeyEvent) => void }) {
  return (
    <div className="grid grid-cols-3 grid-rows-2 gap-2" data-testid="arrow-pad">
      {ARROWS.map(({ label, input, rotate, area }) => {
        const up = () => onKey({ action: "key_up", input });
        return (
          <button
            key={input}
            type="button"
            aria-label={label}
            className={`${area} flex size-14 touch-none select-none items-center justify-center rounded-full bg-ink/55 backdrop-blur-md active:bg-ink/80`}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture?.(e.pointerId);
              onKey({ action: "key_down", input });
            }}
            onPointerUp={up}
            onPointerCancel={up}
            onContextMenu={(e) => e.preventDefault()}
          >
            <svg viewBox="0 0 24 24" className={`size-6 ${rotate}`} aria-hidden="true">
              <path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </button>
        );
      })}
    </div>
  );
}
