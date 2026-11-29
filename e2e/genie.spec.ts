import { expect, test, type Page } from "playwright/test";
import { mockSession } from "./genie-fake";

const RESTING = "Live rides are resting. Here's the meadow.";
/** Nothing a visitor sees may name the model or show a raw error. */
const RAW = /genie|internal|error|status \d|webrtc|blocked|safety|exception/i;

const sent = (page: Page) => page.evaluate(() => (window as unknown as { __sent: unknown[] }).__sent);

async function grantMotion(page: Page, answer: "granted" | "denied") {
  await page.addInitScript((answer) => {
    const w = window as unknown as { __motionAsked: number };
    w.__motionAsked = 0;
    Object.defineProperty(DeviceOrientationEvent, "requestPermission", {
      configurable: true,
      value: async () => {
        w.__motionAsked += 1;
        return answer;
      },
    });
  }, answer);
}

test.describe("A-5 phone, 390×844", () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test("motion granted: Start asks once, tilt steers, no on-screen arrows", async ({ page }) => {
    await grantMotion(page, "granted");
    await mockSession(page);
    await page.goto("/spikes/genie");
    await page.getByRole("button", { name: "Take the handlebars" }).tap();

    await expect(page.locator("main")).toHaveAttribute("data-phase", "live");
    await expect(page.locator("main")).toHaveAttribute("data-control", "tilt");
    expect(await page.evaluate(() => (window as unknown as { __motionAsked: number }).__motionAsked)).toBe(1);
    await expect(page.getByTestId("arrow-pad")).toHaveCount(0);
    await expect(page.getByTestId("countdown")).toHaveText(/\d+ seconds left/);

    const tilt = (beta: number, gamma: number) =>
      page.evaluate(
        ([beta, gamma]) =>
          window.dispatchEvent(new DeviceOrientationEvent("deviceorientation", { beta, gamma, alpha: 0 })),
        [beta, gamma],
      );
    await tilt(45, 0); // neutral
    await tilt(25, 0); // top tipped away: ride forward
    await tilt(25, 20); // lean right: turn right
    await tilt(45, 0); // back to neutral: release both
    const actions = (await sent(page)).filter((e) => typeof e === "object" && (e as { event_type?: string }).event_type === "user_action");
    expect(actions).toEqual([
      { event_type: "user_action", action: "key_down", input: "key_w" },
      { event_type: "user_action", action: "key_down", input: "arrow_right" },
      { event_type: "user_action", action: "key_up", input: "key_w" },
      { event_type: "user_action", action: "key_up", input: "arrow_right" },
    ]);
    await page.screenshot({ path: "test-results/a5-granted.png" });
  });

  test("motion denied: on-screen arrows appear and send key events while held", async ({ page }) => {
    await grantMotion(page, "denied");
    await mockSession(page);
    await page.goto("/spikes/genie");
    await page.getByRole("button", { name: "Take the handlebars" }).tap();

    await expect(page.locator("main")).toHaveAttribute("data-control", "arrows");
    await expect(page.getByTestId("arrow-pad")).toBeVisible();
    const forward = page.getByRole("button", { name: "Forward" });
    const box = (await forward.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.up();
    await expect
      .poll(async () => (await sent(page)).filter((e) => (e as { input?: string }).input === "key_w"))
      .toEqual([
        { event_type: "user_action", action: "key_down", input: "key_w" },
        { event_type: "user_action", action: "key_up", input: "key_w" },
      ]);
    expect(await page.locator("body").innerText()).not.toMatch(RAW);
    await page.screenshot({ path: "test-results/a5-denied.png" });
  });
});

test.describe("A-6 failures rest calmly", () => {
  test("the session route refuses: the still and the resting line, nothing raw", async ({ page }) => {
    await mockSession(page, { sessionStatus: 503 });
    await page.goto("/spikes/genie");
    await page.getByRole("button", { name: "Take the handlebars" }).click();
    await expect(page.getByRole("status")).toHaveText(RESTING);
    await expect(page.getByAltText("El Capitan Meadow in Yosemite Valley")).toBeVisible();
    expect(await page.locator("body").innerText()).not.toMatch(RAW);
  });

  test("the live connection throws: resting, and the raw message never shows", async ({ page }) => {
    const { completes } = await mockSession(page, { failConnect: true });
    await page.goto("/spikes/genie");
    await page.getByRole("button", { name: "Take the handlebars" }).click();
    await expect(page.getByRole("status")).toHaveText(RESTING);
    expect(await page.locator("body").innerText()).not.toMatch(RAW);
    expect(await page.content()).not.toContain("INTERNAL");
    // The server is still told the ride ended, so the reservation is released.
    await expect.poll(() => completes.length).toBe(1);
  });

  test("a blocked prompt mid-ride: completes, rests, shows nothing raw", async ({ page }) => {
    const { completes } = await mockSession(page, { errorAfterPrompt: { message: "Prompt blocked by genie-4 safety filter" } });
    await page.goto("/spikes/genie");
    await page.getByRole("button", { name: "Take the handlebars" }).click();
    await expect(page.locator("main")).toHaveAttribute("data-phase", "live");
    await page.getByLabel("Change the light or the weather").fill("Make it snow");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByRole("status")).toHaveText(RESTING);
    await expect(page.locator("main")).toHaveAttribute("data-outcome", "blocked");
    expect(await page.evaluate(() => (window as unknown as { __completed: number }).__completed)).toBe(1);
    await expect.poll(() => completes.length).toBe(1);
    expect(await page.locator("body").innerText()).not.toMatch(RAW);
    await page.screenshot({ path: "test-results/a6-blocked.png" });
  });
});

test.describe("A-6 no first frame", () => {
  test("setup never produces a frame: the ride rests after the first-frame timeout and releases its reservation", async ({ page }) => {
    const { completes } = await mockSession(page, { noVideo: true });
    await page.goto("/spikes/genie");
    await page.getByRole("button", { name: "Take the handlebars" }).click();
    await expect(page.locator("main")).toHaveAttribute("data-phase", "starting");
    await expect(page.getByRole("status")).toHaveText(RESTING, { timeout: 25_000 });
    expect(await page.evaluate(() => (window as unknown as { __completed: number }).__completed)).toBe(1);
    await expect.poll(() => completes).toEqual([{ interactionId: "interactions/fake", streamedSeconds: 0 }]);
    expect(await page.locator("body").innerText()).not.toMatch(RAW);
  });
});

test.describe("desktop", () => {
  test("A-4 in the page: W held with OS repeat sends one key_down and one key_up; typing a prompt doesn't steer", async ({ page }) => {
    await mockSession(page);
    await page.goto("/spikes/genie");
    await page.getByRole("button", { name: "Take the handlebars" }).click();
    await expect(page.locator("main")).toHaveAttribute("data-control", "keys");
    await expect(page.getByTestId("countdown")).toContainText("W A S D");
    await page.keyboard.down("w");
    await page.keyboard.down("w"); // repeat
    await page.keyboard.down("w");
    await page.keyboard.up("w");
    await page.getByLabel("Change the light or the weather").fill("wasd");
    const keys = (await sent(page)).filter((e) => (e as { event_type?: string }).event_type === "user_action");
    expect(keys).toEqual([
      { event_type: "user_action", action: "key_down", input: "key_w" },
      { event_type: "user_action", action: "key_up", input: "key_w" },
    ]);
  });

  test("A-3 in the page: the ride ends itself at the granted seconds and reports to the server", async ({ page }) => {
    const { completes } = await mockSession(page, { grantedSeconds: 2 });
    await page.goto("/spikes/genie");
    await page.getByRole("button", { name: "Take the handlebars" }).click();
    await expect(page.locator("main")).toHaveAttribute("data-phase", "ended", { timeout: 5_000 });
    expect(await page.evaluate(() => (window as unknown as { __completed: number }).__completed)).toBe(1);
    await expect.poll(() => completes).toEqual([{ interactionId: "interactions/fake", streamedSeconds: 2 }]);
  });
});
