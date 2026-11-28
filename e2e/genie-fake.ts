/**
 * A fake Genie for e2e and the eval's dry run: the session route is mocked and `window.__genieTestConnect` returns a
 * live connection that paints a moving canvas into the video and records every event the page sends. No spend.
 */
import type { Page } from "playwright/test";

export interface FakeOptions {
  /** Throw from connect, with a raw-looking message the page must never show. */
  failConnect?: boolean;
  /** Emit a server error event this long after the first prompt. */
  errorAfterPrompt?: { message: string };
  grantedSeconds?: number;
  /** Connect fine but never deliver a frame. */
  noVideo?: boolean;
}

export async function mockSession(page: Page, opts: FakeOptions & { sessionStatus?: number } = {}) {
  const completes: unknown[] = [];
  await page.route("**/api/genie/session", (route) =>
    opts.sessionStatus
      ? route.fulfill({ status: opts.sessionStatus, json: { status: "resting" } })
      : route.fulfill({
          json: {
            token: "auth_tokens/fake",
            interactionId: "interactions/fake",
            grantedSeconds: opts.grantedSeconds ?? 20,
            worldPrompt: "test world",
          },
        }),
  );
  await page.route("**/api/genie/complete", async (route) => {
    completes.push(JSON.parse(route.request().postData() ?? "null"));
    await route.fulfill({ json: { recordedSeconds: 1 } });
  });
  await page.addInitScript(installFakeGenie, opts);
  return { completes };
}

/** Runs in the page. Kept self-contained: Playwright serialises it. */
export function installFakeGenie(opts: FakeOptions) {
  const w = window as unknown as {
    __sent: unknown[];
    __completed: number;
    __genieTestConnect: unknown;
  };
  w.__sent = [];
  w.__completed = 0;
  w.__genieTestConnect = async ({ video }: { video: HTMLVideoElement }) => {
    if (opts.failConnect) throw new Error("INTERNAL: genie-4 WebRTC negotiation failed (status 500)");
    const canvas = document.createElement("canvas");
    canvas.width = 640;
    canvas.height = 360;
    const ctx = canvas.getContext("2d")!;
    let frame = 0;
    const paint = () => {
      frame += 1;
      ctx.fillStyle = `hsl(${(frame * 3) % 360} 40% 50%)`;
      ctx.fillRect(0, 0, 640, 360);
      ctx.fillStyle = "white";
      ctx.fillRect((frame * 4) % 640, 160, 40, 40);
    };
    paint();
    const timer = setInterval(paint, 1000 / 24);
    if (!opts.noVideo) {
      video.srcObject = canvas.captureStream(24);
      void video.play().catch(() => undefined);
    }

    let push: ((event: Record<string, unknown> | null) => void) | null = null;
    const queue: (Record<string, unknown> | null)[] = [];
    const emit = (event: Record<string, unknown> | null) => (push ? push(event) : queue.push(event));
    return {
      send(event: unknown) {
        w.__sent.push(event);
        if (typeof event === "string" && opts.errorAfterPrompt) {
          setTimeout(() => emit({ event_type: "error", error: { message: opts.errorAfterPrompt!.message } }), 200);
        }
        return Promise.resolve();
      },
      async complete() {
        w.__completed += 1;
        clearInterval(timer);
        emit({ event_type: "interaction.completed" });
      },
      async *receive() {
        while (true) {
          const event = queue.length
            ? queue.shift()!
            : await new Promise<Record<string, unknown> | null>((resolve) => (push = resolve));
          push = null;
          if (!event) return;
          yield event;
          if (event.event_type === "interaction.completed") return;
        }
      },
    };
  };
}
