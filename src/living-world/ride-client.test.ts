import { test } from "node:test";
import assert from "node:assert/strict";
import { completeBody, startRide, type RideEnd, type RideSession } from "./ride-client.ts";

function fakeSession(failComplete = false) {
  const sent: unknown[] = [];
  let completes = 0;
  const session: RideSession = {
    send: (event) => void sent.push(event),
    complete: async () => {
      completes += 1;
      if (failComplete) throw new Error("connection already closed");
    },
  };
  return { session, sent, completes: () => completes };
}

function fakeClock() {
  let t = 1_000;
  const timers: { at: number; fn: () => void; cancelled: boolean }[] = [];
  return {
    now: () => t,
    schedule(fn: () => void, ms: number) {
      const timer = { at: t + ms, fn, cancelled: false };
      timers.push(timer);
      return () => void (timer.cancelled = true);
    },
    advance(ms: number) {
      t += ms;
      for (const timer of timers) {
        if (!timer.cancelled && timer.at <= t) {
          timer.cancelled = true;
          timer.fn();
        }
      }
    },
  };
}

test("A-3: the ride calls complete() exactly at its granted seconds", () => {
  const { session, completes } = fakeSession();
  const clock = fakeClock();
  const ends: RideEnd[] = [];
  const ride = startRide({ session, grantedSeconds: 20, now: clock.now, schedule: clock.schedule, onEnd: (e) => ends.push(e) });
  clock.advance(19_999);
  assert.equal(completes(), 0);
  assert.equal(ride.secondsLeft(), 1);
  clock.advance(1);
  assert.equal(completes(), 1);
  assert.deepEqual(ends, [{ reason: "time", streamedSeconds: 20 }]);
  assert.equal(ride.secondsLeft(), 0);
});

test("A-3: ending early (pagehide) completes once, reports streamed seconds, and cancels the timer", () => {
  const { session, completes } = fakeSession();
  const clock = fakeClock();
  const ends: RideEnd[] = [];
  const ride = startRide({ session, grantedSeconds: 30, now: clock.now, schedule: clock.schedule, onEnd: (e) => ends.push(e) });
  clock.advance(7_250);
  assert.deepEqual(ride.end("pagehide"), { reason: "pagehide", streamedSeconds: 7.3 });
  assert.equal(ride.end("visitor"), null);
  clock.advance(60_000);
  assert.equal(completes(), 1);
  assert.equal(ends.length, 1);
});

test("negative: after the ride ends no more keys or prompts are sent, and a failing complete() is swallowed", () => {
  const { session, sent } = fakeSession(true);
  const clock = fakeClock();
  const ride = startRide({ session, grantedSeconds: 10, now: clock.now, schedule: clock.schedule, onEnd: () => {} });
  ride.key({ action: "key_down", input: "key_w" });
  ride.prompt("Light rain");
  assert.doesNotThrow(() => ride.end("error"));
  ride.key({ action: "key_up", input: "key_w" });
  ride.prompt("Snow");
  assert.deepEqual(sent, [
    { event_type: "user_action", action: "key_down", input: "key_w" },
    "Light rain",
  ]);
});

test("negative: blank prompts are not sent", () => {
  const { session, sent } = fakeSession();
  const clock = fakeClock();
  const ride = startRide({ session, grantedSeconds: 10, now: clock.now, schedule: clock.schedule, onEnd: () => {} });
  ride.prompt("   ");
  assert.deepEqual(sent, []);
});

test("the completion beacon carries only the interaction id and the streamed seconds", () => {
  assert.deepEqual(JSON.parse(completeBody("interactions/abc", 12.3)), {
    interactionId: "interactions/abc",
    streamedSeconds: 12.3,
  });
});
